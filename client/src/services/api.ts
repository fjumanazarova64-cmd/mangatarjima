import { MangaPage, MangaProject, TextBlock } from '../types/index.ts';

const API_BASE = '/api';

export async function uploadMangaFiles(files: File[]): Promise<MangaPage[]> {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  const res = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || 'Fayllarni yuklashda xatolik yuz berdi');
  }

  const data = await res.json();
  return data.pages;
}

export async function processPage(
  imagePath: string,
  options: {
    style?: string;
    sourceLang?: string;
    targetLang?: string;
    glossary?: Record<string, string>;
  }
): Promise<{ blocks: TextBlock[]; cleanImageUrl: string }> {
  const res = await fetch(`${API_BASE}/process/page`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imagePath, ...options }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Sahifani qayta ishlashda xatolik yuz berdi');
  }

  return res.json();
}

export async function retranslateText(
  originalText: string,
  targetLang: string,
  style: string
): Promise<string> {
  const res = await fetch(`${API_BASE}/process/retranslate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ originalText, targetLang, style }),
  });

  if (!res.ok) {
    throw new Error('Qayta tarjima xatosi');
  }

  const data = await res.json();
  return data.translatedText;
}

export interface StreamProgressData {
  current: number;
  total: number;
  percent: number;
  stage: string;
  status_text: string;
  download_url?: string;
  error?: string;
}

/**
 * PDF faylni Python FastAPI serveriga yuborib,
 * SSE orqali real-time "Sahifa 5 / 32" oqimini qabul qilish
 */
export async function uploadPdfStream(
  file: File,
  onProgress: (data: StreamProgressData) => void
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || err.error || 'PDF yuklashda xatolik yuz berdi');
  }

  const { job_id } = await res.json();

  return new Promise((resolve, reject) => {
    const es = new EventSource(`/api/stream/${job_id}`);

    es.onmessage = (event) => {
      try {
        const data: StreamProgressData = JSON.parse(event.data);
        if (data.error) {
          es.close();
          reject(new Error(data.error));
          return;
        }

        onProgress(data);

        if (data.download_url) {
          es.close();
          resolve(data.download_url);
        }
      } catch (e) {
        console.error('SSE tahlil xatosi:', e);
      }
    };

    es.onerror = () => {
      es.close();
      reject(new Error("Server bilan aloqa uzildi yoki vaqt tugadi"));
    };
  });
}
