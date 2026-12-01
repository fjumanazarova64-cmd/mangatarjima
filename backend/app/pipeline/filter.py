import re
from app.core.config import settings

# Ruxsat berilgan maxsus qisqa ifodalar (emotsional pufakchalar)
ALLOWED_SHORT_PUNCTUATION = {"?", "!", "...", "?!", "!?", "!!", "??", "…", "—", "―"}

# Har qanday manba tili uchun harflar (Lotin, Kirill, Yapon, Koreys, Xitoy)
LETTER_REGEX = re.compile(r"[a-zA-Z\u0400-\u04ff\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7afʻʼ'`]", re.UNICODE)
ALPHANUM_REGEX = re.compile(r"[a-zA-Z0-9\u0400-\u04ff\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7afʻʼ'`]", re.UNICODE)

def is_blacklist_text(text: str) -> bool:
    """
    Matn reklama, watermark, scanlation krediti yoki havolaga tegishli ekanini tekshiradi.
    """
    if not text:
        return False
    clean = text.strip()
    return any(p.search(clean) for p in settings.BLACKLIST_PATTERNS)

def is_garbage_text(text: str, confidence: float = 1.0) -> bool:
    """
    Axlat, tasodifiy belgilar va OCR xatolarini tekshiradi:
    1. Ishonchlilik < 0.60 bo'lsa
    2. 2 belgidan qisqa bo'lsa (faqat '?', '!', '...' kabi ifodalar mustasno)
    3. Harflar ulushi past bo'lsa (shovqinli belgilar: 'va MD Sa', '7s 7 NW No « WJ')
    """
    if not text:
        return True
    
    clean = text.strip()
    
    # 1. Past ishonchlilik
    if confidence < settings.MIN_OCR_CONFIDENCE:
        return True
        
    # 2. Qisqa ifodalar tekshiruvi
    if len(clean) < 2:
        return clean not in ALLOWED_SHORT_PUNCTUATION
        
    if clean in ALLOWED_SHORT_PUNCTUATION:
        return False

    # 3. Harflar va raqamlar nisbati tekshiruvi
    total_chars = len(clean)
    letters = len(LETTER_REGEX.findall(clean))
    alphanums = len(ALPHANUM_REGEX.findall(clean))
    
    if alphanums == 0:
        return True
        
    letter_ratio = letters / float(total_chars)
    if letter_ratio < 0.35 and total_chars > 3:
        return True

    # 4. Tasodifiy bir harfli so'zlar zanjiri (masalan "v a M D S a", "7s 7 NW No")
    # Sharq tillarida (koreys, xitoy, yapon) so'zlar tabiiy ravishda 1-2 belgidan iborat bo'ladi
    is_cjk = bool(re.search(r"[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]", clean))
    if not is_cjk:
        words = clean.split()
        if len(words) >= 4:
            short_words = sum(1 for w in words if len(w) <= 2)
            if short_words / float(len(words)) >= 0.75:
                # Agar deyarli barcha so'zlar 1-2 harfli parchalardan iborat bo'lsa
                return True

        # 5. Qisqa va past ishonchlilikdagi shovqin ("ves J", "be =")
        if confidence < 0.72 and len(clean) <= 7 and len(words) >= 2 and any(len(w) == 1 for w in words):
            return True

    return False

def is_sfx_block(block: dict) -> bool:
    """
    Pufakchadan tashqaridagi stilizatsiyalangan yaponcha/koreyscha tovush (SFX) ekanini aniqlaydi.
    """
    if settings.TRANSLATE_SFX:
        return False
        
    # Pufakcha ichida bo'lmasa va o'lchami kichik yoki shakli noaniq bo'lsa
    is_bubble = block.get("is_bubble", True)
    text = block.get("text", "")
    
    # Faqat sharq tillari yozuvi (kana/hangul) va pufakchasiz bo'lsa
    has_cjk = bool(re.search(r"[\u3040-\u30ff\uac00-\ud7af]", text))
    if not is_bubble and has_cjk:
        return True
        
    return False

def is_already_uzbek(text: str) -> bool:
    """
    Matn allaqachon o'zbek tilida (lotin) yozilganligini aniqlash.
    Inglizcha "sent", "mention", "sense" kabi so'zlarga xato ishlamasligi uchun aniq so'z chegaralari (\b) ishlatiladi.
    """
    if not text:
        return False
    lower = text.lower()
    # Inglizcha aniq so'zlar uchrasa -> bu o'zbekcha emas
    if re.search(r"\b(the|and|you|your|with|from|that|this|what|who|was|were|have|sent|will)\b", lower):
        return False

    exact_uzbek_words = [
        "emas", "kerak", "uchun", "bilan", "barcha", "qanday", "nima",
        "shuning", "albatta", "himoya", "qilaman", "o'zi", "oʻzi",
        "bo'ldi", "bo'lgan", "bo'lishi", "mening", "sening", "sizning", "qilib"
    ]
    if any(re.search(r"\b" + re.escape(m) + r"\b", lower) for m in exact_uzbek_words):
        return True

    # Kamida 2 ta aniq o'zbekcha ildiz (men, sen, qil-, bo'l-, o'z-, g'-)
    stem_hits = 0
    for pat in [r"\bmen\b", r"\bsen\b", r"\bqil", r"\bbo['ʻ]l", r"\bo['ʻ]z", r"\bg['ʻ]"]:
        if re.search(pat, lower):
            stem_hits += 1
    return stem_hits >= 2

def filter_page_blocks(blocks: list[dict]) -> tuple[list[dict], list[dict], bool]:
    """
    Sahifadagi barcha matn bloklarini saralaydi.
    Qaytaradi:
      - valid_blocks: Tarjima qilinadigan va pufakchaga typeset qilinadigan dialoglar
      - remove_only_blocks: Faqat inpaint bilan o'chirilishi kerak bo'lgan reklamalar/watermarklar
      - is_ad_page: Butun sahifa reklama/kredit sahifasi deb topilsa (PDFdan tashlab yuborish uchun)
    """
    if not blocks:
        return [], [], False

    valid_blocks = []
    remove_only_blocks = []
    ad_chars_count = 0
    total_chars_count = sum(len(b.get("text", "")) for b in blocks) or 1

    for b in blocks:
        text = b.get("text", "").strip()
        conf = b.get("confidence", 1.0)

        # 1. Reklama / Watermark tekshiruvi
        if is_blacklist_text(text):
            ad_chars_count += len(text)
            remove_only_blocks.append(b)
            continue

        # 2. Axlat matn yoki past confidence
        if is_garbage_text(text, conf):
            continue

        # 3. SFX (tovush effektlari) tegilmaydi
        if is_sfx_block(b):
            continue

        # 4. Allaqachon o'zbek tilida bo'lsa
        if is_already_uzbek(text):
            continue

        valid_blocks.append(b)

    # Agar sahifadagi matnning 70% dan ortig'i reklama bo'lsa
    ad_ratio = ad_chars_count / float(total_chars_count)
    is_ad_page = settings.DROP_AD_PAGES and ad_ratio >= settings.AD_PAGE_THRESHOLD and len(remove_only_blocks) >= 2

    return valid_blocks, remove_only_blocks, is_ad_page
