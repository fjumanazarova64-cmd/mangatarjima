import fitz  # PyMuPDF
from PIL import Image
import os
from app.core.config import settings

def render_pdf_to_images(pdf_bytes: bytes, output_dir: str, dpi: int = None) -> list[str]:
    """
    PDF faylning har bir sahifasini optimal yuqori sifatda rasmga aylantiradi.
    Juda katta vebtun sahifalarida enini 1600px atrofida ushlab, sifat va tezlikni muvozanatlashtiradi.
    """
    dpi = dpi or settings.RENDER_DPI
    os.makedirs(output_dir, exist_ok=True)
    
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    image_paths = []
    
    base_zoom = dpi / 72.0
    
    for page_idx in range(len(doc)):
        page = doc.load_page(page_idx)
        rect = page.rect
        page_w_pt = max(1.0, rect.width)
        target_w = page_w_pt * base_zoom

        # Tezkor va sifatli optimal kenglik: 1050px .. 1350px
        zoom = base_zoom
        if target_w > 1350:
            zoom = 1350.0 / page_w_pt
        elif target_w < 1050:
            zoom = 1050.0 / page_w_pt

        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        out_path = os.path.join(output_dir, f"page_{page_idx + 1:04d}.jpg")
        pix.save(out_path, jpg_quality=92)
        image_paths.append(out_path)
        
    doc.close()
    return image_paths

def split_long_webtoon_image(image_path: str, chunk_height: int = 1500, overlap: int = 200) -> list[dict]:
    """
    Uzun vebtun tasvirini 1500px li bo'laklarga (200px ustma-ust tushish bilan) ajratish.
    """
    img = Image.open(image_path)
    w, h = img.size
    
    if h <= 2000:
        return [{"chunk_path": image_path, "y_offset": 0, "height": h}]

    chunks = []
    base_dir = os.path.dirname(image_path)
    base_name = os.path.splitext(os.path.basename(image_path))[0]

    y = 0
    idx = 0
    while y < h:
        chunk_h = min(chunk_height, h - y)
        box = (0, y, w, y + chunk_h)
        chunk_img = img.crop(box)
        chunk_out = os.path.join(base_dir, f"{base_name}_chunk_{idx:03d}.png")
        chunk_img.save(chunk_out)
        
        chunks.append({
            "chunk_path": chunk_out,
            "y_offset": y,
            "height": chunk_h
        })

        if y + chunk_h >= h:
            break
        y += (chunk_height - overlap)
        idx += 1

    return chunks
