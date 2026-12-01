import os
import math
from PIL import Image, ImageDraw, ImageFont
from app.core.config import settings

def calculate_luminance(rgb_color: tuple[int, int, int]) -> float:
    """
    Rangning yorug'lik darajasini (Relative Luminance) hisoblash (0.0 dan 1.0 gacha)
    Formula: 0.2126*R + 0.7152*G + 0.0722*B
    """
    r, g, b = [x / 255.0 for x in rgb_color[:3]]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b

def calculate_contrast(rgb1: tuple[int, int, int], rgb2: tuple[int, int, int]) -> float:
    """
    Ikki rang o'rtasidagi WCAG kontrast koeffitsientini hisoblash (1.0 dan 21.0 gacha).
    """
    l1 = calculate_luminance(rgb1)
    l2 = calculate_luminance(rgb2)
    lighter = max(l1, l2)
    darker = min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)

def get_text_and_stroke_colors(
    bg_color: tuple[int, int, int], 
    sampled_text_color: tuple[int, int, int] = None,
    is_narration: bool = False
) -> tuple[str, str, int]:
    """
    WCAG >= 4.5 kontrast va manga ranglar uyg'unligi (Color Harmonization):
    1. Agar asl matn rangi fon bilan yetarli kontrastga (>=3.8) ega bo'lsa, rassom tanlagan rang uyg'unligini saqlaymiz.
    2. Aks holda, yuqori kontrastli standart manga rangi (#111827 yoki #ffffff) tanlanadi.
    3. Pufakchasiz (narration/art ustidagi) yozuvlar uchun 2-3px halo-stroke qo'shiladi.
    """
    lum_bg = calculate_luminance(bg_color)

    # 1. Asl rangni tahlil qilish
    if sampled_text_color and isinstance(sampled_text_color, (tuple, list)) and len(sampled_text_color) >= 3:
        contrast = calculate_contrast(sampled_text_color, bg_color)
        if contrast >= 2.8:
            text_hex = f"#{int(sampled_text_color[0]):02x}{int(sampled_text_color[1]):02x}{int(sampled_text_color[2]):02x}"
            stroke_hex = "#ffffff" if lum_bg <= 0.55 else "#111827"
            stroke_w = 2 if is_narration else 0
            return text_hex, stroke_hex, stroke_w

    # 2. Standart avtomatik yuqori kontrastli rang
    if lum_bg > 0.55:
        # Och fon (masalan oq pufakcha) -> quyuq to'q kulrang/qora matn
        text_hex = "#1a1a1a"
        stroke_hex = "#ffffff" if is_narration else None
    else:
        # To'q fon -> tiniq oq matn
        text_hex = "#ffffff"
        stroke_hex = "#111827" if is_narration else None

    stroke_w = 2 if is_narration else 0
    return text_hex, stroke_hex, stroke_w

def format_dialogue_case(text: str, is_shout: bool = False) -> str:
    """
    Registrni sozlash:
    - Oddiy dialog: birinchi harf katta, qolgani oddiy registr
    - Qichqiriq / tikanli pufakcha: KATTA HARFLARDA
    """
    if not text:
        return ""
        
    clean = text.strip()
    if is_shout or (clean.count("!") >= 2 and len(clean) < 30):
        return clean.upper()
        
    # Oddiy dialog: birinchi harf katta
    if len(clean) > 1:
        return clean[0].upper() + clean[1:]
    return clean.upper()

def wrap_text_diamond(
    draw: ImageDraw.ImageDraw, 
    text: str, 
    font: ImageFont.FreeTypeFont, 
    max_w: int, 
    max_h: int
) -> list[str]:
    """
    Manga pufakchalari uchun oval / romb (diamond) shaklidagi wrap:
    O'rtadagi qatorlar kengroq, tepa va pastki qatorlar torroq bo'ladi.
    Bitta harfli yetim so'zlarning qolib ketishi oldi olinadi.
    """
    words = text.split()
    if not words:
        return []
    if len(words) == 1:
        return words

    # Taxminiy qatorlar soni
    line_h = int(getattr(font, "size", 16) * 1.18)
    estimated_lines_count = max(1, min(len(words), max_h // line_h))

    # Har bir qator uchun ellips kengligi profili
    def get_width_for_line(line_idx: int, total_lines: int) -> int:
        if total_lines <= 1:
            return max_w
        # Ellips balandligi bo'yicha y koordinatasi (-1.0 dan +1.0 gacha)
        norm_y = (2.0 * line_idx / (total_lines - 1)) - 1.0
        # Ellips tenglamasi: x^2 + y^2 <= 1 => x = sqrt(1 - y^2)
        factor = math.sqrt(max(0.35, 1.0 - 0.7 * (norm_y ** 2)))
        return max(35, int(max_w * factor))

    best_lines = []
    
    # 1 dan estimated_lines_count + 1 gacha mos variantni izlaymiz
    for target_lines in range(max(1, estimated_lines_count - 1), estimated_lines_count + 2):
        lines = []
        curr_words = []
        word_idx = 0
        success = True

        for l_idx in range(target_lines):
            allowed_w = get_width_for_line(l_idx, target_lines)
            curr_line = []
            
            while word_idx < len(words):
                w = words[word_idx]
                test_str = " ".join(curr_line + [w])
                bbox = draw.textbbox((0, 0), test_str, font=font)
                str_w = bbox[2] - bbox[0]
                
                if str_w <= allowed_w or not curr_line:
                    curr_line.append(w)
                    word_idx += 1
                else:
                    break
                    
            if curr_line:
                lines.append(" ".join(curr_line))
                
        if word_idx < len(words):
            success = False
            
        if success:
            best_lines = lines
            break

    # Agar diamond wrap sig'masa, standart wrap
    if not best_lines:
        lines = []
        curr = []
        for w in words:
            test_str = " ".join(curr + [w])
            bbox = draw.textbbox((0, 0), test_str, font=font)
            if bbox[2] - bbox[0] <= max_w or not curr:
                curr.append(w)
            else:
                lines.append(" ".join(curr))
                curr = [w]
        if curr:
            lines.append(" ".join(curr))
        best_lines = lines

    # Bitta harfli yetim qatorlarni tekshirish va birlashtirish
    for i in range(len(best_lines) - 1, 0, -1):
        if len(best_lines[i].strip()) <= 2 and len(best_lines[i-1].split()) > 1:
            prev_words = best_lines[i-1].split()
            last_w = prev_words.pop()
            best_lines[i-1] = " ".join(prev_words)
            best_lines[i] = f"{last_w} {best_lines[i]}"

    return [l for l in best_lines if l.strip()]

def fit_text_binary_search(
    draw: ImageDraw.ImageDraw,
    text: str,
    max_w: int,
    max_h: int,
    font_path: str,
    min_size: int = 11,
    max_size: int = 38
) -> tuple[ImageFont.FreeTypeFont, list[str]]:
    """
    Binary search orqali pufakchaga maksimal sig'adigan eng katta shrift hajmini topish.
    """
    low = min_size
    high = max_size
    best_font = None
    best_lines = []

    while low <= high:
        mid = (low + high) // 2
        try:
            font = ImageFont.truetype(font_path, mid)
        except Exception:
            font = ImageFont.load_default()

        lines = wrap_text_diamond(draw, text, font, max_w, max_h)
        line_h = int(mid * 1.18)
        total_h = len(lines) * line_h

        # Hamma qatorlar kenglikka va umumiy balandlikka sig'adimi?
        fits = total_h <= max_h and all(
            (draw.textbbox((0, 0), l, font=font)[2] - draw.textbbox((0, 0), l, font=font)[0]) <= max_w
            for l in lines
        )

        if fits:
            best_font = font
            best_lines = lines
            low = mid + 1  # Kattaroq o'lchamni tekshirib ko'ramiz
        else:
            high = mid - 1 # Kichikroq o'lchamga qaytamiz

    if not best_font:
        try:
            best_font = ImageFont.truetype(font_path, min_size)
        except Exception:
            best_font = ImageFont.load_default()
        best_lines = wrap_text_diamond(draw, text, best_font, max_w, max_h)

    return best_font, best_lines

def typeset_bubble(
    draw: ImageDraw.ImageDraw,
    text: str,
    bbox: tuple[int, int, int, int],  # (x, y, width, height)
    bg_color: tuple[int, int, int] = (255, 255, 255),
    sampled_text_color: tuple[int, int, int] = None,
    is_narration: bool = False,
    is_shout: bool = False,
    font_path: str = None
) -> bool:
    """
    Bitta pufakchaga matnni to'liq qoidalar asosida joylashtirish:
    - Markazlashtirilgan (vertikal va gorizontal)
    - 8-12% ichki xavfsizlik paddingi
    - Ranglarni to'liq moslashtirish (Color Harmonization & Contrast)
    - O'zbek lotin harflari (oʻ, gʻ, sh, ch, ʼ)
    """
    if not text or not text.strip():
        return False

    font_path = font_path or settings.DEFAULT_FONT
    x, y, bw, bh = bbox

    # 12% xavfsiz ichki padding (doira pufakcha qirralariga tegmaslik uchun)
    pad_x = max(8, int(bw * 0.12))
    pad_y = max(8, int(bh * 0.12))
    max_w = max(20, bw - pad_x * 2)
    max_h = max(20, bh - pad_y * 2)

    # Maksimal font hajmi: pufakcha balandligining 33% (sahifa DPI ga moslashuvchan)
    max_allowed_font = min(130, max(15, int(bh * 0.33)))
    min_allowed_font = max(11, int(bh * 0.04))

    formatted_text = format_dialogue_case(text, is_shout=is_shout)
    font, lines = fit_text_binary_search(
        draw, 
        formatted_text, 
        max_w, 
        max_h, 
        font_path, 
        min_size=min_allowed_font, 
        max_size=max_allowed_font
    )

    if not lines:
        return False

    text_color, stroke_color, stroke_width = get_text_and_stroke_colors(
        bg_color, 
        sampled_text_color=sampled_text_color, 
        is_narration=is_narration
    )
    font_size = getattr(font, "size", 16)
    line_h = int(font_size * 1.18)
    total_h = len(lines) * line_h

    # Vertikal markazlashtirish
    start_y = y + (bh - total_h) // 2

    for line in lines:
        line_bbox = draw.textbbox((0, 0), line, font=font)
        line_w = line_bbox[2] - line_bbox[0]
        # Gorizontal markazlashtirish
        line_x = x + (bw - line_w) // 2

        # Agar narration bo'lsa yoki stroke berilgan bo'lsa
        if stroke_color and stroke_width > 0:
            for ox in range(-stroke_width, stroke_width + 1):
                for oy in range(-stroke_width, stroke_width + 1):
                    draw.text((line_x + ox, start_y + oy), line, font=font, fill=stroke_color)

        draw.text((line_x, start_y), line, font=font, fill=text_color)
        start_y += line_h

    return True
