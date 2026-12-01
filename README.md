# MangaUz — Avtomatik Manga & PDF Tarjima Platformasi

Manga, manhwa, vebtoon va komiks PDF kitoblarini avtomatik ravishda o'zbek tiliga (lotin yozuvi) tarjima qiluvchi full-stack tizim.

## 🚀 Asosiy Imkoniyatlar
1. **0-Qadamli Avto-Oqim**: Foydalanuvchi PDF faylni tashlashi bilan jarayon avtomatik boshlanadi.
2. **PyMuPDF Rendering (250-300 DPI)**: Har bir sahifani yo'qotishsiz yuqori sifatda ajratish.
3. **Manga O'qish Tartibi (RTL)**: Pufakchalarni o'ngdan chapga, yuqoridan pastga aniqlash.
4. **Yaxlit Bob Kontekstli Tarjima (Claude API)**: Barcha personaj ismlari va atamalar kitob bo'ylab bir xil saqlanadi.
5. **OpenCV Inpainting**: Pufakcha ichidagi eski matnlar silliq o'chirilib, manga rasmi saqlanadi.
6. **Binary Search Typesetting (PIL)**: Shrift o'lchami pufakchaga avtomatik moslashadi, harflar o'rtalanadi va oq halo kontur bilan tiniq chiqadi.
7. **img2pdf**: Barcha sahifalar yo'qotishsiz yagona yangi PDF kitobga yig'iladi va avtomatik yuklab beriladi.
8. **Real-time SSE Progress**: "Sahifa 5 / 32" holati ekranda jonli ko'rinadi.

## 🛠 O'rnatish va Ishga Tushirish

### 1. Barcha xizmatlarni birdan ishga tushirish (Tavsiya etiladi):
```bash
npm run dev
```
Bu buyruq:
- Python FastAPI backendni (`http://localhost:5000`)
- React + Vite frontendni (`http://localhost:5173`) bir vaqtda ishga tushiradi va brauzerda avtomatik ochadi.

### 2. Alohida ishga tushirish:
**Backend (FastAPI):**
```bash
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 5000 --reload
```

**Frontend (React):**
```bash
cd client
npm run dev
```

## ⚙️ Sozlamalar (`backend/.env`)
- `ANTHROPIC_API_KEY`: Claude 3.5 Sonnet API kaliti (ixtiyoriy — barcha tillarda yuqori sifatli OCR & tarjima uchun).
- `OPENAI_API_KEY` / `GEMINI_API_KEY`: Muqobil AI kalitlar (ixtiyoriy).
- `MAX_FILE_SIZE_MB`: Maksimal PDF hajmi (standart: 100 MB).
- `OCR_WORKERS`: Parallel OCR workerlar soni (mahalliy: 4, Render: 2).
- `CONCURRENT_PAGES`: Bir vaqtda ishlanadigan sahifalar soni.
- `RENDER_DPI`: Sifat darajasi (standart: 200 DPI).

## ☁️ Render.com ga Joylash (Deploy)
Loyiha `Dockerfile` va `render.yaml` Blueprint bilan to'liq sozlangan:
1. Loyihani GitHub'ga yuklang (`backend/.venv` va `backend/storage` avtomatik e'tiborsiz qoldiriladi).
2. [Render.com](https://render.com) da **New + → Blueprint** (yoki **Web Service → Docker**) tanlab GitHub repozitoriyani ulang.
3. Render `render.yaml` va `Dockerfile` asosida React frontendni ham, Python FastAPI + Node OCR backendni ham bitta servisda avtomatik yig'ib ishga tushiradi.
4. *(Ixtiyoriy)* Environment Variables bo'limida `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` yoki `GEMINI_API_KEY` kiritsangiz AI Vision ham faollashadi.
