import Tesseract from 'tesseract.js';
import sharp from 'sharp';

let tesseractWorker: Tesseract.Worker | null = null;
let isInitializing = false;

async function getWorker(lang: string = 'eng'): Promise<Tesseract.Worker> {
  if (tesseractWorker) return tesseractWorker;

  if (isInitializing) {
    while (isInitializing) {
      await new Promise((r) => setTimeout(r, 50));
    }
    if (tesseractWorker) return tesseractWorker;
  }

  isInitializing = true;
  try {
    const worker = await Tesseract.createWorker(lang);
    await worker.setParameters({
      tessedit_pageseg_mode: '11' as any,
    });
    tesseractWorker = worker;
  } finally {
    isInitializing = false;
  }

  return tesseractWorker!;
}

export interface DetectedBlock {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  cleanBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

/**
 * Manga pufakchalarini topish va matn qatorlarini bitta blokga birlashtirish
 */
export async function detectTextWithTesseract(imageBuffer: Buffer): Promise<DetectedBlock[]> {
  try {
    const worker = await getWorker('eng');

    const meta = await sharp(imageBuffer).metadata();
    const origW = meta.width || 800;
    const origH = meta.height || 1200;

    // 1. Pufakcha hududlarini topish (12x12 grid zichligi orqali)
    const cell = 12;
    const cols = Math.floor(origW / cell);
    const rows = Math.floor(origH / cell);
    const { data, info } = await sharp(imageBuffer).raw().toBuffer({ resolveWithObject: true });

    const isLight = new Uint8Array(origW * origH);
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // Oq / yorug' manga pufakcha foni
      if (r > 195 && g > 195 && b > 195) {
        isLight[Math.floor(i / info.channels)] = 1;
      }
    }

    const density = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let count = 0;
        for (let y = r * cell; y < (r + 1) * cell; y++) {
          for (let x = c * cell; x < (c + 1) * cell; x++) {
            if (isLight[y * origW + x]) count++;
          }
        }
        density[r * cols + c] = count / (cell * cell);
      }
    }

    const visited = new Uint8Array(cols * rows);
    const candidateBubbles: Array<{ x: number; y: number; width: number; height: number }> = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (visited[r * cols + c] || density[r * cols + c] < 0.6) continue;

        let minC = c, maxC = c, minR = r, maxR = r;
        let cellCount = 0;
        const queue: Array<[number, number]> = [[c, r]];
        visited[r * cols + c] = 1;

        while (queue.length > 0) {
          const [currC, currR] = queue.pop()!;
          cellCount++;
          if (currC < minC) minC = currC;
          if (currC > maxC) maxC = currC;
          if (currR < minR) minR = currR;
          if (currR > maxR) maxR = currR;

          const neighbors: Array<[number, number]> = [
            [currC + 1, currR], [currC - 1, currR],
            [currC, currR + 1], [currC, currR - 1]
          ];

          for (const [nc, nr] of neighbors) {
            if (nc >= 0 && nc < cols && nr >= 0 && nr < rows) {
              const nidx = nr * cols + nc;
              if (!visited[nidx] && density[nidx] >= 0.45) {
                visited[nidx] = 1;
                queue.push([nc, nr]);
              }
            }
          }
        }

        const bw = (maxC - minC + 1) * cell;
        const bh = (maxR - minR + 1) * cell;
        if (cellCount >= 18 && bw >= 45 && bh >= 30 && bw < origW * 0.95 && bh < origH * 0.75) {
          candidateBubbles.push({
            x: Math.max(0, minC * cell - 6),
            y: Math.max(0, minR * cell - 6),
            width: Math.min(origW, bw + 12),
            height: Math.min(origH, bh + 12),
          });
        }
      }
    }

    // 2. OCR qidiruv
    const targetW = Math.min(1300, origW);
    const scale = origW / targetW;

    const prepBuffer = await sharp(imageBuffer)
      .resize({ width: targetW, withoutEnlargement: true })
      .grayscale()
      .normalize()
      .toBuffer();

    const result = await worker.recognize(prepBuffer);

    const validLines = (result.data.lines || [])
      .map((l) => ({
        text: l.text.trim().replace(/[\r\n]+/g, ' '),
        bbox: {
          x0: l.bbox.x0 * scale,
          y0: l.bbox.y0 * scale,
          x1: l.bbox.x1 * scale,
          y1: l.bbox.y1 * scale,
          w: (l.bbox.x1 - l.bbox.x0) * scale,
          h: (l.bbox.y1 - l.bbox.y0) * scale,
        },
      }))
      .filter((l) => {
        const clean = l.text.replace(/[^a-zA-Z0-9]/g, '');
        return clean.length >= 2 && l.bbox.w > 12 && l.bbox.h > 8;
      });

    if (validLines.length === 0) {
      return [];
    }

    // 3. Matn qatorlarini dialog pufakchasiga birlashtirish
    const clusters: Array<Array<typeof validLines[0]>> = [];

    for (const line of validLines) {
      let matchedCluster = false;
      for (const cluster of clusters) {
        const cMinX = Math.min(...cluster.map((l) => l.bbox.x0));
        const cMaxX = Math.max(...cluster.map((l) => l.bbox.x1));
        const cMinY = Math.min(...cluster.map((l) => l.bbox.y0));
        const cMaxY = Math.max(...cluster.map((l) => l.bbox.y1));

        const cMidX = (cMinX + cMaxX) / 2;
        const lineMidX = (line.bbox.x0 + line.bbox.x1) / 2;

        const vertDist = Math.min(
          Math.abs(line.bbox.y0 - cMaxY),
          Math.abs(cMinY - line.bbox.y1)
        );
        const horizDist = Math.abs(lineMidX - cMidX);

        // Manga pufakchalarida qatorlar vertikal tizilgan (< 50px) va o'rtalangan (< 120px) bo'ladi
        if (vertDist < 55 && horizDist < 130) {
          cluster.push(line);
          matchedCluster = true;
          break;
        }
      }
      if (!matchedCluster) {
        clusters.push([line]);
      }
    }

    // 4. Klasterlarni shakllantirish va umumiy pufakchalarni birlashtirish
    const rawBlocks = clusters.map((c) => {
      c.sort((a, b) => a.bbox.y0 - b.bbox.y0);
      const minX = Math.min(...c.map((l) => l.bbox.x0));
      const maxX = Math.max(...c.map((l) => l.bbox.x1));
      const minY = Math.min(...c.map((l) => l.bbox.y0));
      const maxY = Math.max(...c.map((l) => l.bbox.y1));
      const fullText = c.map((l) => l.text).join(' ');

      const textW = maxX - minX;
      const textH = maxY - minY;

      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;

      const parentBubble = candidateBubbles.find(
        (b) =>
          midX >= b.x &&
          midX <= b.x + b.width &&
          midY >= b.y &&
          midY <= b.y + b.height
      );

      let finalX: number, finalY: number, finalW: number, finalH: number;
      if (parentBubble) {
        finalX = parentBubble.x + 8;
        finalY = parentBubble.y + 8;
        finalW = parentBubble.width - 16;
        finalH = parentBubble.height - 16;
      } else {
        const padX = Math.max(16, textW * 0.2);
        const padY = Math.max(12, textH * 0.25);
        finalX = Math.max(0, minX - padX);
        finalY = Math.max(0, minY - padY);
        finalW = Math.min(origW - finalX, textW + padX * 2);
        finalH = Math.min(origH - finalY, textH + padY * 2);
      }

      return {
        text: fullText,
        x: Math.round(finalX),
        y: Math.round(finalY),
        width: Math.round(finalW),
        height: Math.round(finalH),
        cleanBox: {
          x: Math.max(0, Math.round(minX - 12)),
          y: Math.max(0, Math.round(minY - 10)),
          width: Math.min(origW - minX, Math.round(textW + 24)),
          height: Math.min(origH - minY, Math.round(textH + 20)),
        },
      };
    });

    // 5. Bir xil pufakcha ichiga tushgan takroriy bloklarni birlashtirish
    const finalBlocks: DetectedBlock[] = [];
    for (const blk of rawBlocks) {
      if (blk.text.trim().length < 2) continue;

      const existing = finalBlocks.find(
        (b) =>
          Math.abs(b.x - blk.x) < 40 &&
          Math.abs(b.y - blk.y) < 40 &&
          Math.abs(b.width - blk.width) < 50
      );

      if (existing) {
        existing.text = `${existing.text} ${blk.text}`.trim();
        if (blk.cleanBox && existing.cleanBox) {
          const minX = Math.min(existing.cleanBox.x, blk.cleanBox.x);
          const minY = Math.min(existing.cleanBox.y, blk.cleanBox.y);
          const maxX = Math.max(
            existing.cleanBox.x + existing.cleanBox.width,
            blk.cleanBox.x + blk.cleanBox.width
          );
          const maxY = Math.max(
            existing.cleanBox.y + existing.cleanBox.height,
            blk.cleanBox.y + blk.cleanBox.height
          );
          existing.cleanBox = {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY,
          };
        }
      } else {
        finalBlocks.push(blk);
      }
    }

    return finalBlocks;
  } catch (err) {
    console.warn('Tesseract OCR xatosi:', err);
    return [];
  }
}
