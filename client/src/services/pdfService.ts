import { PDFDocument } from 'pdf-lib';
import { MangaPage } from '../types/index.ts';

/**
 * Matn bloklarini rasm ustiga chizib, tayyor to'liq sahifa tasvirini hosil qilish
 */
async function renderPageWithTranslationsToDataUrl(page: MangaPage): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || page.width || 800;
      canvas.height = img.naturalHeight || page.height || 1200;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        resolve(page.cleanImageUrl || page.originalImageUrl);
        return;
      }

      // 1. Asosiy tozalangan rasmni chizamiz
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // 2. Har bir tarjima blokini pufakcha ichiga mukammal joylashtiramiz
      for (const block of page.blocks) {
        if (!block.translatedText) continue;

        const scaleX = canvas.width / (page.width || canvas.width);
        const scaleY = canvas.height / (page.height || canvas.height);

        const bx = block.x * scaleX;
        const by = block.y * scaleY;
        const bw = block.width * scaleX;
        const bh = block.height * scaleY;

        ctx.save();

        // Faqat agar foydalanuvchi maxsus fon tanlagan bo'lsa chiziladi
        if (block.backgroundColor && block.backgroundColor !== 'transparent' && block.backgroundColor !== 'rgba(0,0,0,0)') {
          ctx.fillStyle = block.backgroundColor;
          const radius = Math.min(16, bw / 4, bh / 4);
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, radius);
          ctx.fill();
        }

        const fontStyle = block.italic ? 'italic' : 'normal';
        const fontWeight = block.bold ? 'bold' : 'normal';
        const fontFamily = block.fontFamily?.includes('Comic') ? 'Comic Neue, sans-serif' : 'sans-serif';

        // Auto-fit comic matn sig'dirish algoritmi
        const maxW = Math.max(20, bw * 0.86);
        const maxH = Math.max(20, bh * 0.84);
        let fontSize = Math.min(22, Math.max(12, Math.round(bh / 3.4))) * scaleX;
        let lines: string[] = [];
        let lineHeight = fontSize * 1.25;

        // Matn pufakcha balandligi va kengligiga 100% sig'guncha font o'lchamini moslash
        while (fontSize >= 9) {
          ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
          lineHeight = fontSize * 1.25;
          lines = [];
          const words = block.translatedText.split(/\s+/);
          let currentLine = '';

          for (const word of words) {
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxW && currentLine) {
              lines.push(currentLine);
              currentLine = word;
            } else {
              currentLine = testLine;
            }
          }
          if (currentLine) lines.push(currentLine);

          const totalH = lines.length * lineHeight;
          if (totalH <= maxH && lines.every((l) => ctx.measureText(l).width <= maxW + 4)) {
            break;
          }
          fontSize -= 1;
        }

        ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const totalTextHeight = lines.length * lineHeight;
        let startY = by + (bh - totalTextHeight) / 2 + lineHeight / 2;
        const centerX = bx + bw / 2;

        for (const line of lines) {
          // Oq kontur (halo) — manga tasviri ustida harf 100% tiniq o'qilishi uchun
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineJoin = 'round';
          ctx.strokeText(line, centerX, startY);

          // Asosiy to'q rangdagi matn
          ctx.fillStyle = block.fontColor || '#111827';
          ctx.fillText(line, centerX, startY);

          startY += lineHeight;
        }

        ctx.restore();
      }

      resolve(canvas.toDataURL('image/jpeg', 0.95));
    };

    img.onerror = () => {
      resolve(page.cleanImageUrl || page.originalImageUrl);
    };

    img.src = page.cleanImageUrl || page.originalImageUrl;
  });
}

/**
 * Manga sahifalarini PDF faylga jamlash
 */
export async function generateMangaPdf(
  pages: MangaPage[],
  options: {
    quality?: 'low' | 'medium' | 'high';
  } = {}
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  for (const page of pages) {
    try {
      // Sahifani to'liq tarjima bloklari bilan birga render qilamiz
      const renderedDataUrl = await renderPageWithTranslationsToDataUrl(page);
      const imgBuffer = await fetch(renderedDataUrl).then((r) => r.arrayBuffer());

      let pdfImage;
      if (renderedDataUrl.startsWith('data:image/png')) {
        pdfImage = await pdfDoc.embedPng(imgBuffer);
      } else {
        pdfImage = await pdfDoc.embedJpg(imgBuffer);
      }

      const pdfPage = pdfDoc.addPage([pdfImage.width, pdfImage.height]);
      pdfPage.drawImage(pdfImage, {
        x: 0,
        y: 0,
        width: pdfImage.width,
        height: pdfImage.height,
      });
    } catch (e) {
      console.error(`Sahifa #${page.pageNumber} PDFga qo'shishda xatolik:`, e);
    }
  }

  return await pdfDoc.save();
}

/**
 * Brauzerda PDF faylni yuklab olish
 */
export function downloadPdfBlob(bytes: Uint8Array, filename: string = 'manga.pdf') {
  const blob = new Blob([bytes as any], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
