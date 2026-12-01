import sharp from 'sharp';
import path from 'path';

/**
 * Pufakcha ichidagi eski matnni 100% tozalash (Inpainting)
 * Matn turgan to'rtburchakni toza oq fon bilan to'liq va tekis qoplaydi
 */
export async function cleanTextFromBubble(
  imagePath: string,
  rectangles: Array<{ x: number; y: number; width: number; height: number }>
): Promise<string> {
  const parsed = path.parse(imagePath);
  const outputPath = path.join(parsed.dir, `${parsed.name}_clean${parsed.ext}`);

  if (!rectangles || rectangles.length === 0) {
    return imagePath;
  }

  const image = sharp(imagePath);
  const metadata = await image.metadata();
  const imgWidth = metadata.width || 1000;
  const imgHeight = metadata.height || 1500;

  // Har bir matn bloki uchun to'liq tozalangan qatlam
  const compositeLayers: sharp.OverlayOptions[] = [];

  for (const rect of rectangles) {
    // Kengaytirilgan padding — chetdagi harflar qolib ketmasligi uchun
    const padX = Math.max(8, Math.round(rect.width * 0.08));
    const padY = Math.max(8, Math.round(rect.height * 0.08));

    const safeX = Math.max(0, Math.min(rect.x - padX, imgWidth - 5));
    const safeY = Math.max(0, Math.min(rect.y - padY, imgHeight - 5));
    const safeW = Math.max(10, Math.min(rect.width + padX * 2, imgWidth - safeX));
    const safeH = Math.max(10, Math.min(rect.height + padY * 2, imgHeight - safeY));

    // Manga pufakchasi shakliga mos silliq yumaloq oq fon
    const rx = Math.min(safeW / 2, safeH / 2, 20);
    const ry = Math.min(safeW / 2, safeH / 2, 20);

    const svgOverlay = Buffer.from(`
      <svg width="${safeW}" height="${safeH}">
        <rect width="${safeW}" height="${safeH}" rx="${rx}" ry="${ry}" fill="#FFFFFF" fill-opacity="1" />
      </svg>
    `);

    compositeLayers.push({
      input: svgOverlay,
      left: Math.round(safeX),
      top: Math.round(safeY),
    });
  }

  await image.composite(compositeLayers).toFile(outputPath);
  return outputPath;
}

/**
 * Rasmdan o'lchamlarni olish
 */
export async function getImageDimensions(imagePath: string): Promise<{ width: number; height: number }> {
  const metadata = await sharp(imagePath).metadata();
  return {
    width: metadata.width || 800,
    height: metadata.height || 1200,
  };
}
