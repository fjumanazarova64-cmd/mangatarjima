import os
import uuid
import asyncio
import json
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.pipeline.manager import process_manga_pdf_stream, JOB_STREAMS

app = FastAPI(title=settings.PROJECT_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": settings.PROJECT_NAME}

@app.post("/api/upload")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Foydalanuvchi PDF tashlagan zahoti qabul qilib,
    avtomatik qayta ishlash oqimini boshlaydi.
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Faqat PDF formatdagi fayllar qabul qilinadi!")
        
    pdf_bytes = await file.read()
    file_size_mb = len(pdf_bytes) / (1024 * 1024)
    if file_size_mb > settings.MAX_FILE_SIZE_MB:
        raise HTTPException(
            status_code=400, 
            detail=f"Fayl hajmi juda katta ({file_size_mb:.1f} MB). Maksimal: {settings.MAX_FILE_SIZE_MB} MB"
        )

    job_id = f"job_{uuid.uuid4().hex[:12]}"
    
    asyncio.create_task(process_manga_pdf_stream(job_id, pdf_bytes, file.filename))
    
    return {
        "job_id": job_id,
        "filename": file.filename,
        "stream_url": f"/api/stream/{job_id}"
    }

@app.get("/api/stream/{job_id}")
async def stream_job_progress(job_id: str):
    """
    Real-time SSE progress oqimi: "Sahifa 5 / 32"
    """
    for _ in range(50):
        if job_id in JOB_STREAMS:
            break
        await asyncio.sleep(0.1)

    if job_id not in JOB_STREAMS:
        raise HTTPException(status_code=404, detail="Jarayon topilmadi")

    queue = JOB_STREAMS[job_id]

    async def event_generator():
        try:
            while True:
                data = await queue.get()
                if data is None:
                    break
                yield f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
        finally:
            if job_id in JOB_STREAMS:
                del JOB_STREAMS[job_id]

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

@app.get("/api/download/{job_id}")
async def download_translated_pdf(job_id: str):
    """
    Tayyor bo'lgan o'zbekcha PDFni yuklab berish
    """
    base_dir = os.path.join(os.getcwd(), "storage", job_id)
    if not os.path.exists(base_dir):
        raise HTTPException(status_code=404, detail="Fayl topilmadi")

    pdf_files = [f for f in os.listdir(base_dir) if f.endswith(".pdf")]
    if not pdf_files:
        raise HTTPException(status_code=404, detail="Tayyor PDF fayli topilmadi")

    pdf_path = os.path.join(base_dir, pdf_files[0])
    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename=pdf_files[0]
    )

# Production / Render: Frontend static fayllarini (React build) birga xizmat qilish
_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_FRONTEND_CANDIDATES = [
    os.path.join(_BASE_DIR, "static"),
    os.path.abspath(os.path.join(_BASE_DIR, "..", "client", "dist")),
]
FRONTEND_DIR = next((d for d in _FRONTEND_CANDIDATES if os.path.isfile(os.path.join(d, "index.html"))), None)

if FRONTEND_DIR:
    assets_dir = os.path.join(FRONTEND_DIR, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    backgrounds_dir = os.path.join(FRONTEND_DIR, "backgrounds")
    if os.path.isdir(backgrounds_dir):
        app.mount("/backgrounds", StaticFiles(directory=backgrounds_dir), name="backgrounds")

    @app.get("/")
    def serve_root():
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path == "api":
            raise HTTPException(status_code=404, detail="API endpoint topilmadi")
        candidate = os.path.join(FRONTEND_DIR, full_path)
        if os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))
else:
    @app.get("/")
    def root_status():
        return {"status": "ok", "service": settings.PROJECT_NAME}

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port)
