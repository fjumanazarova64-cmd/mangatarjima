import cv2
import numpy as np
from PIL import Image

def detect_speech_bubbles(image_path: str) -> list[dict]:
    """
    Rasm ichidagi dialog pufakchalarini aniqlash va
    manga o'qish tartibi (o'ngdan chapga, yuqoridan pastga) bo'yicha saralash.
    """
    img = cv2.imread(image_path)
    if img is None:
        return []
    
    h, w = img.shape[:2]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # 1. Pufakcha ichki oq fonini aniqlash (yorug'lik > 205)
    _, thresh = cv2.threshold(gray, 205, 255, cv2.THRESH_BINARY)
    
    # Morfologik tozalash (kichik teshiklarni yopish)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel, iterations=2)
    
    # Konturlarni topish
    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    bubbles = []
    min_area = (w * h) * 0.0015  # Juda kichik dog'larni tashlab yuborish
    max_area = (w * h) * 0.40    # Butun sahifani qoplagan fonni tashlash
    
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if min_area < area < max_area:
            bx, by, bw, bh = cv2.boundingRect(cnt)
            # Aspect ratio tekshiruvi (uzun tor chiziqlarni chetlatish)
            aspect = bw / float(bh)
            if 0.2 < aspect < 5.0 and bw > 40 and bh > 30:
                # Pufakcha ichida qora matn piksellari bormi?
                bubble_roi = gray[by:by+bh, bx:bx+bw]
                dark_pixels = np.sum(bubble_roi < 110)
                if dark_pixels > 25:  # Matn borligi ehtimoli yuqori
                    bubbles.append({
                        "x": int(bx),
                        "y": int(by),
                        "width": int(bw),
                        "height": int(bh),
                        "center_x": int(bx + bw / 2),
                        "center_y": int(by + bh / 2)
                    })

    # 2. Manga O'qish Tartibi (O'ngdan chapga, yuqoridan pastga)
    # Sahifani vertikal zonalarga (bandlarga) bo'lamiz
    band_height = max(80, int(h / 10))
    bubbles.sort(key=lambda b: (b["y"] // band_height, -b["center_x"]))
    
    # Har bir pufakchaga tartib raqami beramiz
    for idx, b in enumerate(bubbles):
        b["order"] = idx + 1
        
    return bubbles
