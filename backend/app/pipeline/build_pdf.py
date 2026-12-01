import img2pdf
import os

def build_pdf_from_images(image_paths: list[str], output_pdf_path: str) -> str:
    """
    Tarjima qilingan barcha sahifa rasmlarini bitta yo'qotishsiz yuqori sifatli PDF kitobga yig'adi.
    """
    valid_images = [p for p in image_paths if os.path.exists(p)]
    if not valid_images:
        raise ValueError("Yig'ish uchun rasmlar topilmadi")
        
    os.makedirs(os.path.dirname(output_pdf_path), exist_ok=True)
    
    with open(output_pdf_path, "wb") as f:
        f.write(img2pdf.convert(valid_images))
        
    return output_pdf_path
