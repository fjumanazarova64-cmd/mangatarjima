import re

def verify_page_qa(
    bubbles: list[dict], 
    translations: list[str], 
    original_texts: list[str] = None
) -> dict:
    """
    Har bir sahifani avtomatik QA (Sifat Nazorati) dan o'tkazish:
    1. Hech bir bo'sh (matnsiz) quti qolmagani.
    2. Tarjima qilinmasdan manba tilida qolib ketgan jumlalar (leak).
    3. Pufakcha o'lchami va matn uzunligi nomutanosibligi.
    """
    issues = []
    
    for idx, (b, t) in enumerate(zip(bubbles, translations)):
        orig = original_texts[idx] if original_texts and idx < len(original_texts) else ""
        clean_t = t.strip() if t else ""
        
        # 1. Bo'sh matn tekshiruvi
        if not clean_t:
            issues.append({
                "block_idx": idx,
                "type": "empty_translation",
                "message": f"Blok #{idx + 1} uchun tarjima bo'sh"
            })
            continue

        # 2. Manba tili qoldig'i tekshiruvi (agar ingliz/koreyscha o'girilmasdan qolgan bo'lsa)
        if orig and len(orig) > 5 and clean_t.lower() == orig.lower():
            issues.append({
                "block_idx": idx,
                "type": "untranslated_source",
                "message": f"Blok #{idx + 1} tarjima qilinmay asl holida qolib ketgan"
            })

        # 3. Haddan tashqari uzun matn tekshiruvi (pufakcha maydoniga nisbatan)
        bw, bh = b.get("width", 100), b.get("height", 60)
        bubble_area = bw * bh
        estimated_char_area = len(clean_t) * 120  # Taxminiy 14px harf maydoni
        if estimated_char_area > bubble_area * 1.3:
            issues.append({
                "block_idx": idx,
                "type": "overflow_risk",
                "message": f"Blok #{idx + 1} matni pufakchadan chiqib ketish xavfi yuqori"
            })

    return {
        "passed": len(issues) == 0,
        "issue_count": len(issues),
        "issues": issues
    }
