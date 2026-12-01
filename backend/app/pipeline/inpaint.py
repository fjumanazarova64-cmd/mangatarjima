import cv2
import numpy as np

class BlockColors(tuple):
    """
    Blokning fon va matn ranglari.
    Tuple sifatida bg_rgb qiymatini qaytaradi (to'liq moslik uchun),
    shuningdek .bg va .text xususiyatlariga ega.
    """
    def __new__(cls, bg: tuple[int, int, int], text: tuple[int, int, int]):
        obj = super().__new__(cls, bg)
        obj.bg = bg
        obj.text = text
        return obj

def sample_bubble_median_color(img: np.ndarray, bbox: tuple[int, int, int, int]) -> tuple[int, int, int]:
    """
    Pufakcha ichidagi haqiqiy fon rangini (median) aniqlash.
    Matn bo'lmagan fon piksellaridan namuna oladi.
    """
    x, y, w, h = bbox
    img_h, img_w = img.shape[:2]
    
    rx = max(0, min(x, img_w - 1))
    ry = max(0, min(y, img_h - 1))
    rw = max(1, min(w, img_w - rx))
    rh = max(1, min(h, img_h - ry))
    
    roi = img[ry:ry+rh, rx:rx+rw]
    if roi.size == 0:
        return (255, 255, 255)

    # ROI qirralaridagi piksellar odatda matnsiz toza pufakcha fonidir
    top_edge = roi[0:max(1, rh//8), :]
    bottom_edge = roi[max(0, rh - rh//8):, :]
    left_edge = roi[:, 0:max(1, rw//8)]
    right_edge = roi[:, max(0, rw - rw//8):]

    edge_pixels = np.vstack([
        top_edge.reshape(-1, 3),
        bottom_edge.reshape(-1, 3),
        left_edge.reshape(-1, 3),
        right_edge.reshape(-1, 3)
    ])

    if len(edge_pixels) > 0:
        median_bgr = np.median(edge_pixels, axis=0)
        return (int(median_bgr[2]), int(median_bgr[1]), int(median_bgr[0]))

    return (255, 255, 255)

def clean_speech_bubbles(
    image_path: str, 
    blocks: list[dict], 
    output_path: str = None
) -> tuple[str, list[BlockColors]]:
    """
    NO-BOX INPAINTING VA RANGLARNI HARMONIZATSIYA QILISH:
    - Hech qanday oq to'rtburchak yoki sun'iy quti chizilmaydi!
    - Agar blokda 'line_boxes' bo'lsa, faqat haqiqiy matn chiziqlari ichidagi piksellar niqoblanadi
      (pufakcha chegarasi, yulduzcha chiziqlari va rasm 100% saqlanadi).
    - Pufakchaning o'z fon rangi (median) va asl matn rangi aniqlanadi.
    - OpenCV Telea orqali matn fon bilan silliq aralashtirib o'chiriladi.
    """
    if not blocks:
        return image_path, [BlockColors((255, 255, 255), (0, 0, 0)) for _ in blocks]

    img = cv2.imread(image_path)
    if img is None:
        return image_path, [BlockColors((255, 255, 255), (0, 0, 0)) for _ in blocks]

    img_h, img_w = img.shape[:2]
    out_path = output_path or image_path.replace(".png", "_cleaned.png")

    full_mask = np.zeros((img_h, img_w), dtype=np.uint8)
    sampled_block_colors: list[BlockColors] = []
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))

    for b in blocks:
        bx = max(0, int(b["x"]))
        by = max(0, int(b["y"]))
        bw = min(img_w - bx, int(b["width"]))
        bh = min(img_h - by, int(b["height"]))

        if bw <= 4 or bh <= 4:
            sampled_block_colors.append(BlockColors((255, 255, 255), (0, 0, 0)))
            continue

        # 1. Pufakchaning median fon rangini aniqlash (matn atrofidan)
        sample_box = (
            max(0, int(b.get("text_x", bx)) - 10),
            max(0, int(b.get("text_y", by)) - 10),
            min(img_w, int(b.get("text_width", bw)) + 20),
            min(img_h, int(b.get("text_height", bh)) + 20),
        )
        bg_rgb = sample_bubble_median_color(img, sample_box)
        bg_gray_lum = 0.299 * bg_rgb[0] + 0.587 * bg_rgb[1] + 0.114 * bg_rgb[2]

        # 2. Inpaint qilinadigan hudud (faqat matn joylashgan qat'iy text_bbox hududi)
        if "text_x" in b and "text_width" in b:
            pad_t = 6
            sub_boxes = [{
                "x": max(0, int(b["text_x"]) - pad_t),
                "y": max(0, int(b["text_y"]) - pad_t),
                "width": min(img_w, int(b["text_width"]) + pad_t * 2),
                "height": min(img_h, int(b["text_height"]) + pad_t * 2),
            }]
        else:
            sub_boxes = b.get("line_boxes") or [{"x": bx, "y": by, "width": bw, "height": bh}]
        collected_text_pixels = []

        for sb in sub_boxes:
            lx = max(0, int(sb["x"]))
            ly = max(0, int(sb["y"]))
            lw = min(img_w - lx, int(sb["width"]))
            lh = min(img_h - ly, int(sb["height"]))
            if lw <= 2 or lh <= 2:
                continue

            roi = img[ly:ly+lh, lx:lx+lw]
            roi_gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)

            if bg_gray_lum > 130:
                factor = 0.88 if bg_gray_lum > 215 else 0.82
                thresh_val = min(238, max(90, int(bg_gray_lum * factor)))
                _, text_mask = cv2.threshold(roi_gray, thresh_val, 255, cv2.THRESH_BINARY_INV)
            else:
                thresh_val = max(40, min(200, int(bg_gray_lum * 1.25 + 22)))
                _, text_mask = cv2.threshold(roi_gray, thresh_val, 255, cv2.THRESH_BINARY)

            t_pix = roi[text_mask > 0]
            if len(t_pix) > 0:
                collected_text_pixels.append(t_pix)

            # Harf qirralaridagi anti-aliasing soyalarni to'liq qamrash uchun 2 marta kengaytirish
            dilated_mask = cv2.dilate(text_mask, kernel, iterations=2)
            full_mask[ly:ly+lh, lx:lx+lw] = np.maximum(full_mask[ly:ly+lh, lx:lx+lw], dilated_mask)

        # 3. Asl matn rangini namuna qilib olish
        if collected_text_pixels:
            all_tpix = np.vstack(collected_text_pixels)
            text_bgr = np.median(all_tpix, axis=0)
            text_rgb = (int(text_bgr[2]), int(text_bgr[1]), int(text_bgr[0]))
        else:
            text_rgb = (26, 26, 26) if bg_gray_lum > 130 else (255, 255, 255)

        sampled_block_colors.append(BlockColors(bg_rgb, text_rgb))

    # 4. OpenCV Telea orqali matnni fon bilan silliq aralashtirib tozalash
    if np.any(full_mask > 0):
        feathered_mask = cv2.GaussianBlur(full_mask, (3, 3), 0)
        _, final_inpaint_mask = cv2.threshold(feathered_mask, 12, 255, cv2.THRESH_BINARY)
        cleaned = cv2.inpaint(img, final_inpaint_mask, inpaintRadius=4, flags=cv2.INPAINT_TELEA)
    else:
        cleaned = img

    cv2.imwrite(out_path, cleaned)
    return out_path, sampled_block_colors
