import asyncio
import json
import re
import urllib.parse
import httpx
from app.core.config import settings
from app.pipeline.filter import is_already_uzbek

# Butun bob bo'yicha doimiy saqlanadigan ismlar va atamalar glossariysi
GLOBAL_GLOSSARY: dict[str, str] = {
    "Master": "Ustoz",
    "Lord": "Janob",
    "Father": "Ota",
    "Mother": "Ona",
    "Brother": "Aka",
    "Sister": "Opa",
    "Sung Jin-woo": "Sung Jin-woo",
    "Levi": "Levi",
    "Calypso": "Calypso",
    "Echion": "Echion",
    "Seoul": "Seul",
}

def sanitize_translation(text: str) -> str:
    """
    Tarjima matnini tozalash (hech qanday prefiks, izoh, qo'shtirnoq qoldirmaslik).
    """
    if not text:
        return ""
    t = text.strip()
    t = re.sub(r'^(Tarjima|Translation|O\'zbekcha|Uzbek|Перевод):\s*', '', t, flags=re.IGNORECASE)
    if (t.startswith('"') and t.endswith('"')) or (t.startswith("'") and t.endswith("'")):
        t = t[1:-1].strip()
    if (t.startswith('«') and t.endswith('»')) or (t.startswith('“') and t.endswith('”')):
        t = t[1:-1].strip()
    t = re.sub(r'\[(?:Izoh|Eslatma|Note|Tushuntirish):.*?\]', '', t, flags=re.IGNORECASE)
    t = re.sub(r'\((?:Izoh|Eslatma|Note|Tushuntirish):.*?\)', '', t, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", t).strip()

def normalize_source_for_mt(text: str) -> str:
    """
    Mashina tarjimasi (Google Translate) uchun ALL-CAPS komiks matnini tabiiy gap ko'rinishiga keltirish.
    Masalan: "IT'S NOT LIKE WORRYING ABOUT IT WILL SOLVE ANYTHING."
         -> "It's not like worrying about it will solve anything."
    """
    clean = re.sub(r"\s+", " ", text).strip()
    if not clean:
        return ""

    letters = re.findall(r"[A-Za-z]", clean)
    if letters and sum(1 for c in letters if c.isupper()) / len(letters) > 0.75:
        lowered = clean.lower()
        # 'i', "i'm", "i'll", "i've", "i'd" ni katta qilish
        lowered = re.sub(r"\bi(?=['’]|\b)", "I", lowered)
        # Gap boshlarini katta qilish
        lowered = re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), lowered)
        # Atoqli otlarni tiklash
        for name in ["Calypso", "Echion", "Seoul", "Levi", "Sung Jin-woo", "Mom", "Dad"]:
            lowered = re.sub(r"\b" + re.escape(name.lower()) + r"\b", name, lowered)
        return lowered
    return clean

async def _call_llm_batch(prompt: str) -> str:
    """
    Mavjud AI API (Claude, OpenAI yoki Gemini) orqali tarjima so'rovini yuborish.
    """
    has_claude = bool(settings.ANTHROPIC_API_KEY and settings.ANTHROPIC_API_KEY != "your_anthropic_api_key_here")
    has_openai = bool(settings.OPENAI_API_KEY and settings.OPENAI_API_KEY != "your_openai_api_key_here")
    has_gemini = bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your_gemini_api_key_here")

    async with httpx.AsyncClient(timeout=45.0) as client:
        if has_claude:
            res = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": settings.ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json"
                },
                json={
                    "model": "claude-3-5-sonnet-20241022",
                    "max_tokens": 4000,
                    "messages": [{"role": "user", "content": prompt}]
                }
            )
            if res.status_code == 200:
                return res.json().get("content", [{}])[0].get("text", "")

        if has_openai:
            res = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                    "Content-Type": "application/json"
                },
                json={
                    "model": "gpt-4o-mini",
                    "max_tokens": 4000,
                    "messages": [{"role": "user", "content": prompt}]
                }
            )
            if res.status_code == 200:
                return res.json().get("choices", [{}])[0].get("message", {}).get("content", "")

        if has_gemini:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
            res = await client.post(
                url,
                json={"contents": [{"parts": [{"text": prompt}]}]}
            )
            if res.status_code == 200:
                parts = res.json().get("candidates", [{}])[0].get("content", {}).get("parts", [])
                return parts[0].get("text", "") if parts else ""

    return ""

async def translate_batch_llm(
    batch_items: list[dict], 
    sliding_context: list[str], 
    glossary: dict[str, str],
    retry_count: int = 0
) -> dict[int, str]:
    """
    40-60 blokli batchni AI API (Claude / OpenAI / Gemini) orqali sliding window konteksti bilan tarjima qilish.
    """
    context_str = "\n".join([f"- {c}" for c in sliding_context[-5:]]) if sliding_context else "(Boshlanishi)"
    glossary_str = json.dumps(glossary, ensure_ascii=False)

    prompt = (
        "Sen professional manga tarjimonisan. Matnlarni har qanday manba tildan (yapon, koreys, xitoy, ingliz, rus va h.k.) "
        "tabiiy, jonli o'zbek tiliga (lotin alifbosida) professional darajada tarjima qil. "
        "Faqat JSON massiv qaytar: [{\"id\": 1, \"text\": \"...\"}]. Hech qanday izoh yozma. "
        "Tarjima asl uzunlikdan 20% dan ko'p uzun bo'lmasin, pufakchaga mos ixcham so'zlarni tanla. "
        "Shaxs ismlari va unvonlar butun fayl bo'yicha bir xil bo'lsin (glossariy ilova qilingan). "
        "OCR xatolarini kontekstdan tuzat. Ma'nosiz axlat matn bo'lsa, text: null qaytar.\n\n"
        f"Oldingi 5 ta gap konteksti:\n{context_str}\n\n"
        f"Glossariy qoidalari:\n{glossary_str}\n\n"
        f"Tarjima qilinadigan dialoglar:\n{json.dumps(batch_items, ensure_ascii=False, indent=2)}"
    )

    try:
        content = await _call_llm_batch(prompt)
        match = re.search(r"\[[\s\S]*\]", content)
        if match:
            results = json.loads(match.group(0))
            res_map = {}
            leaked_items = []

            for item in results:
                item_id = item.get("id")
                translated = sanitize_translation(item.get("text") or "")
                orig_item = next((b for b in batch_items if b["id"] == item_id), None)

                # Agar tarjima asl til bilan bir xil bo'lib qolgan bo'lsa (leak)
                if orig_item and translated and len(translated) > 4 and translated.lower() == orig_item["original"].lower():
                    if not is_already_uzbek(translated):
                        leaked_items.append(orig_item)
                        continue

                res_map[item_id] = translated

            if leaked_items and retry_count < 2:
                retry_map = await translate_batch_llm(leaked_items, sliding_context, glossary, retry_count + 1)
                res_map.update(retry_map)

            return res_map
    except Exception:
        pass

    return {}

async def _translate_single_free(client: httpx.AsyncClient, orig: str) -> str:
    """
    Google Translate (ikki xil tezkor endpoint) orqali bepul va aniq o'zbekchaga tarjima.
    """
    norm = normalize_source_for_mt(orig)
    if not norm:
        return orig

    encoded = urllib.parse.quote(norm)
    endpoints = [
        f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=uz&dt=t&q={encoded}",
        f"https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=uz&q={encoded}",
    ]

    for url in endpoints:
        for attempt in range(2):
            try:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    trans = ""
                    if isinstance(data, list) and data:
                        if isinstance(data[0], list):
                            # translate.googleapis.com: [[[tr, orig, ...], ...], ...]
                            if data[0] and isinstance(data[0][0], list):
                                trans = "".join(part[0] for part in data[0] if isinstance(part, list) and part and part[0])
                            # clients5.google.com: [[tr, src_lang]]
                            elif data[0] and isinstance(data[0][0], str):
                                trans = data[0][0]
                        elif isinstance(data[0], str):
                            trans = data[0]
                    trans = sanitize_translation(trans)
                    if trans:
                        return trans
            except Exception:
                await asyncio.sleep(0.15 * (attempt + 1))

    return orig

async def translate_chapter_context(
    all_pages_dialogues: list[list[dict]], 
    custom_glossary: dict[str, str] = None
) -> list[list[str]]:
    """
    Butun bob dialoglarini batchlarda kontekst bilan tarjima qiladi:
    1. Agar Claude / OpenAI / Gemini API kalitlari bo'lsa -> AI Batch tarjima.
    2. Aks holda -> Parallel Google Translate (ALL-CAPS normallashtirish va glossariy bilan).
    """
    glossary = dict(GLOBAL_GLOSSARY)
    if custom_glossary:
        glossary.update(custom_glossary)

    items_to_translate = []
    mapping = []
    idx_counter = 0

    for p_idx, page in enumerate(all_pages_dialogues):
        for d_idx, d in enumerate(page):
            text = d.get("text", "").strip()
            if text:
                items_to_translate.append({"id": idx_counter, "original": text, "page": p_idx + 1})
                mapping.append((p_idx, d_idx))
                idx_counter += 1

    if not items_to_translate:
        return [[d.get("text", "") for d in p] for p in all_pages_dialogues]

    final_translations: dict[int, str] = {}
    BATCH_SIZE = 50
    sliding_context = []

    has_any_llm = any([
        settings.ANTHROPIC_API_KEY and settings.ANTHROPIC_API_KEY != "your_anthropic_api_key_here",
        settings.OPENAI_API_KEY and settings.OPENAI_API_KEY != "your_openai_api_key_here",
        settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your_gemini_api_key_here",
    ])

    for b_start in range(0, len(items_to_translate), BATCH_SIZE):
        batch = items_to_translate[b_start : b_start + BATCH_SIZE]

        if has_any_llm:
            batch_result = await translate_batch_llm(batch, sliding_context, glossary)
            final_translations.update(batch_result)

        # Yetishmayotganlarni tezkor batch + parallel Google Translate bilan to'ldirish
        untranslated = [item for item in batch if item["id"] not in final_translations or not final_translations[item["id"]]]
        if untranslated:
            sem = asyncio.Semaphore(10)
            async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
                # 12 tadan guruhlab bitta so'rovda tarjima qilish (10x tezroq)
                CHUNK = 12
                for c_start in range(0, len(untranslated), CHUNK):
                    sub = untranslated[c_start : c_start + CHUNK]
                    norms = [normalize_source_for_mt(it["original"]) for it in sub]
                    joined = "\n§§§\n".join(norms)
                    batch_ok = False
                    if len(sub) > 1 and len(joined) < 3500:
                        try:
                            encoded = urllib.parse.quote(joined)
                            url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=uz&dt=t&q={encoded}"
                            resp = await client.get(url)
                            if resp.status_code == 200:
                                data = resp.json()
                                full_tr = "".join(p[0] for p in data[0] if isinstance(p, list) and p and p[0])
                                parts = [sanitize_translation(x) for x in re.split(r"\s*§§§\s*", full_tr)]
                                if len(parts) == len(sub) and all(parts):
                                    for it, tr in zip(sub, parts):
                                        final_translations[it["id"]] = tr
                                    batch_ok = True
                        except Exception:
                            batch_ok = False

                    if not batch_ok:
                        async def run_one(item: dict):
                            async with sem:
                                tr = await _translate_single_free(client, item["original"])
                                final_translations[item["id"]] = tr

                        await asyncio.gather(*(run_one(it) for it in sub))

        for item in batch:
            res_text = final_translations.get(item["id"])
            if res_text:
                sliding_context.append(res_text)

    output_pages = [["" for _ in p] for p in all_pages_dialogues]
    for item_id, (p_idx, d_idx) in enumerate(mapping):
        output_pages[p_idx][d_idx] = final_translations.get(item_id, "")

    return output_pages
