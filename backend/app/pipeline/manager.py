import asyncio
import os
import shutil
from PIL import Image, ImageDraw

from app.core.config import settings
from app.pipeline.render import render_pdf_to_images
from app.pipeline.ocr import detect_and_ocr_page
from app.pipeline.filter import filter_page_blocks
from app.pipeline.translate import translate_chapter_context
from app.pipeline.inpaint import clean_speech_bubbles
from app.pipeline.typeset import typeset_bubble
from app.pipeline.qa import verify_page_qa
from app.pipeline.build_pdf import build_pdf_from_images

# Global SSE oqim navbati
JOB_STREAMS = {}

async def process_manga_pdf_stream(job_id: str, pdf_bytes: bytes, original_filename: str):
    """
    To'liq avtomatik high-end manga konveyeri:
    Render -> Text-First Detect & OCR (RTL) -> Filter (Axlat & Reklama) -> Batch Tarjima -> No-Box Inpaint -> Color-Harmonized Typeset -> QA -> PDF
    """
    queue = asyncio.Queue()
    JOB_STREAMS[job_id] = queue
    
    base_dir = os.path.join(os.getcwd(), "storage", job_id)
    raw_pages_dir = os.path.join(base_dir, "raw")
    processed_pages_dir = os.path.join(base_dir, "processed")
    output_pdf_path = os.path.join(base_dir, f"{os.path.splitext(original_filename)[0]}_uzbek.pdf")
    
    async def emit_progress(current: int, total: int, stage: str, download_url: str = None):
        percent = int((current / max(1, total)) * 100) if total > 0 else 0
        payload = {
            "job_id": job_id,
            "current": current,
            "total": total,
            "percent": percent,
            "stage": stage,
            "status_text": f"Sahifa {current} / {total}",
            "download_url": download_url
        }
        await queue.put(payload)

    try:
        await emit_progress(0, 0, "PDF sahifalari yuqori sifatda ajratilmoqda...")
        
        # 1. RENDER PDF TO IMAGES
        page_paths = await asyncio.to_thread(render_pdf_to_images, pdf_bytes, raw_pages_dir)
        total_pages = len(page_paths)
        
        await emit_progress(0, total_pages, f"Jami {total_pages} ta sahifa aniqlandi. Parallel tahlil boshlanmoqda...")
        
        # 2. PARALLEL TEXT-FIRST DETECT, OCR VA FILTRLASH (4x TEZROQ)
        pages_filtered_blocks = [None] * total_pages
        pages_remove_only_blocks = [None] * total_pages
        pages_dialogues = [None] * total_pages
        pages_to_keep_mask = [True] * total_pages

        ocr_sem = asyncio.Semaphore(settings.OCR_WORKERS)
        ocr_done_count = 0

        async def analyze_single_page(idx: int):
            nonlocal ocr_done_count
            async with ocr_sem:
                page_path = page_paths[idx]
                raw_blocks = await detect_and_ocr_page(page_path)
                valid_blocks, remove_only_blocks, is_ad_page = filter_page_blocks(raw_blocks)

                if is_ad_page:
                    pages_to_keep_mask[idx] = False
                    pages_filtered_blocks[idx] = []
                    pages_remove_only_blocks[idx] = []
                    pages_dialogues[idx] = []
                else:
                    pages_to_keep_mask[idx] = True
                    pages_filtered_blocks[idx] = valid_blocks
                    pages_remove_only_blocks[idx] = remove_only_blocks
                    pages_dialogues[idx] = [
                        {"order": b.get("order", i + 1), "text": b.get("text", "")}
                        for i, b in enumerate(valid_blocks)
                    ]

                ocr_done_count += 1
                await emit_progress(
                    ocr_done_count,
                    total_pages,
                    f"Sahifa {ocr_done_count} / {total_pages}: Matn va ranglar tahlil qilindi..."
                )

        await asyncio.gather(*(analyze_single_page(i) for i in range(total_pages)))

        # 3. GLOBAL BATCH CONTEXT TRANSLATION (AI / Google Translate fallback)
        await emit_progress(total_pages, total_pages, "O'zbek tiliga kontekst bilan tarjima qilinmoqda...")
        translated_pages = await translate_chapter_context(pages_dialogues)

        # 4. INPAINT (No-box line-mask) & TYPESET (Binary Search, Diamond Wrap, Color Harmonization)
        sem = asyncio.Semaphore(settings.CONCURRENT_PAGES)
        final_translated_images = [None] * total_pages
        os.makedirs(processed_pages_dir, exist_ok=True)
        
        async def process_single_page(idx: int):
            async with sem:
                if not pages_to_keep_mask[idx]:
                    return

                raw_path = page_paths[idx]
                valid_blocks = pages_filtered_blocks[idx]
                remove_only = pages_remove_only_blocks[idx]
                translations = translated_pages[idx]
                
                # Agar matnsiz sahifa bo'lsa (muqova, manzarali rasm), 100% o'ziday qoladi
                if not valid_blocks and not remove_only:
                    final_translated_images[idx] = raw_path
                    await emit_progress(idx + 1, total_pages, f"Sahifa {idx + 1} / {total_pages}: Matnsiz rasm (asl holida saqlandi)")
                    return

                cleaned_path = os.path.join(processed_pages_dir, f"clean_{idx+1:04d}.png")
                final_path = os.path.join(processed_pages_dir, f"final_{idx+1:04d}.jpg")
                
                try:
                    all_blocks_to_clean = valid_blocks + remove_only
                    
                    # 1. No-box line-mask inpainting (pufakcha va asl matn ranglari namuna olinadi)
                    cleaned_file, block_colors = await asyncio.to_thread(
                        clean_speech_bubbles, raw_path, all_blocks_to_clean, cleaned_path
                    )
                    
                    # 2. Typeset (faqat valid_blocks ustiga o'zbekcha tarjima chiziladi)
                    def run_typesetting():
                        pil_img = Image.open(cleaned_file).convert("RGB")
                        draw = ImageDraw.Draw(pil_img)
                        for b_idx, (b, trans_text) in enumerate(zip(valid_blocks, translations)):
                            if trans_text and trans_text.strip():
                                color_item = block_colors[b_idx] if b_idx < len(block_colors) else (255, 255, 255)
                                bg_c = getattr(color_item, "bg", color_item if isinstance(color_item, tuple) else (255, 255, 255))
                                text_c = getattr(color_item, "text", None)
                                orig_t = b.get("text", "")
                                is_shout = orig_t.count("!") >= 2 or (orig_t.isupper() and "!" in orig_t and len(orig_t) < 25)
                                typeset_bubble(
                                    draw=draw,
                                    text=trans_text,
                                    bbox=(b["x"], b["y"], b["width"], b["height"]),
                                    bg_color=bg_c,
                                    sampled_text_color=text_c,
                                    is_narration=not b.get("is_bubble", True),
                                    is_shout=is_shout
                                )
                        pil_img.save(final_path, format="JPEG", quality=94)
                        return final_path

                    await asyncio.to_thread(run_typesetting)

                    # 3. QA tekshiruvi
                    orig_texts = [b.get("text", "") for b in valid_blocks]
                    verify_page_qa(valid_blocks, translations, orig_texts)
                    
                    final_translated_images[idx] = final_path
                except Exception:
                    final_translated_images[idx] = raw_path

                await emit_progress(idx + 1, total_pages, f"Sahifa {idx + 1} / {total_pages}: Tarjima joylashtirildi")

        await asyncio.gather(*(process_single_page(i) for i in range(total_pages)))

        # 5. ASSEMBLE FINAL PDF (img2pdf)
        await emit_progress(total_pages, total_pages, "Yangi o'zbekcha PDF kitob yig'ilmoqda...")
        valid_final_images = [img for img in final_translated_images if img is not None]
        await asyncio.to_thread(build_pdf_from_images, valid_final_images, output_pdf_path)

        # Vaqtinchalik xom va qayta ishlangan rasmlarni tozalash (disk joyini tejash uchun)
        shutil.rmtree(raw_pages_dir, ignore_errors=True)
        shutil.rmtree(processed_pages_dir, ignore_errors=True)

        # COMPLETED!
        download_url = f"/api/download/{job_id}"
        await emit_progress(total_pages, total_pages, "Tayyor! O'zbekcha PDF yuklab olishga tayyor", download_url=download_url)
        await queue.put(None)

    except Exception as e:
        await queue.put({"error": str(e)})
        await queue.put(None)
