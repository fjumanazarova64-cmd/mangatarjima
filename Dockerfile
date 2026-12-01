# Stage 1: React + Vite frontendni yig'ish
FROM node:20-slim AS frontend-builder
WORKDIR /app/client

COPY client/package.json client/package-lock.json* ./
RUN npm ci

COPY client/ ./
RUN npm run build


# Stage 2: Python FastAPI + Node Tesseract OCR production server
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    RENDER=true

WORKDIR /app/backend

# Node.js 20 va OpenCV/PyMuPDF uchun minimal tizim paketlari
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    gnupg \
    libglib2.0-0 \
    libgomp1 \
    && mkdir -p /etc/apt/keyrings \
    && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
    && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" > /etc/apt/sources.list.d/nodesource.list \
    && apt-get update && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

# Python kutubxonalari
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Minimal Node OCR (tesseract.js + sharp) kutubxonalari
COPY backend/package.json ./
RUN npm install --omit=dev

# Backend kodi, shriftlar va tessdata
COPY backend/ ./

# Frontend buildni FastAPI static papkasiga nusxalash
COPY --from=frontend-builder /app/client/dist /app/backend/static

EXPOSE 10000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
