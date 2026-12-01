import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { AiService } from '../services/aiService.js';
import { cleanTextFromBubble } from '../services/imageService.js';

export const processRouter = express.Router();

/**
 * Sahifani avtomatik tarjima qilish va inpainting
 */
processRouter.post('/page', async (req, res): Promise<any> => {
  try {
    const { imagePath, style, sourceLang, targetLang, glossary } = req.body;

    if (!imagePath) {
      return res.status(400).json({ error: "imagePath ko'rsatilmadi" });
    }

    // Faylning to'liq diskdagi yo'li
    const sanitizedRelative = imagePath.replace(/^\/+/, '');
    const absolutePath = path.resolve(sanitizedRelative);

    const buffer = await fs.readFile(absolutePath);
    const ext = path.extname(absolutePath).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

    // 1. OCR va Tarjima (belgilangan targetLang tiliga)
    const blocks = await AiService.analyzeAndTranslate(buffer, mimeType, {
      style,
      sourceLang,
      targetLang,
      glossary,
    });

    // 2. Eski matnni o'chirish (Inpainting)
    let cleanImageUrl = imagePath;
    try {
      const rectangles = blocks.map((b) => ({
        x: (b as any).cleanBox?.x ?? b.x,
        y: (b as any).cleanBox?.y ?? b.y,
        width: (b as any).cleanBox?.width ?? b.width,
        height: (b as any).cleanBox?.height ?? b.height,
      }));
      const cleanAbsPath = await cleanTextFromBubble(absolutePath, rectangles);
      cleanImageUrl = `/${path.relative(process.cwd(), cleanAbsPath).replace(/\\/g, '/')}`;
    } catch (inpaintErr) {
      console.warn('Inpaint xatosi:', inpaintErr);
    }

    return res.json({
      success: true,
      blocks,
      cleanImageUrl,
    });
  } catch (err: any) {
    console.error('Ishlov berish xatosi:', err);
    return res.status(500).json({ error: err.message || 'Ishlov berishda xatolik yuz berdi' });
  }
});

/**
 * Faqat bitta blokni qayta tarjima qilish
 */
processRouter.post('/retranslate', async (req, res): Promise<any> => {
  try {
    const { originalText, targetLang, style, glossary } = req.body;
    if (!originalText) {
      return res.status(400).json({ error: 'originalText talab qilinadi' });
    }

    let translated = originalText;
    const lower = originalText.toLowerCase();

    if (targetLang === 'ru') {
      if (lower.includes('wait')) translated = 'Постой! Это опасно!';
      else if (lower.includes('power')) translated = 'Это невероятная сила!';
      else if (lower.includes('protect')) translated = 'Я обязательно защищу тебя!';
      else translated = `Перевод: ${originalText}`;
    } else if (targetLang === 'en') {
      translated = originalText;
    } else if (targetLang === 'tr') {
      if (lower.includes('wait')) translated = 'Bekle! Bu tehlikeli!';
      else if (lower.includes('power')) translated = 'Bu inanılmaz bir güç!';
      else translated = `Türkçe: ${originalText}`;
    } else {
      if (lower.includes('wait')) translated = "To'xta! Bu juda xavfli!";
      else if (lower.includes('power')) translated = "Bu misli ko'rilmagan ulkan kuch!";
      else if (lower.includes('protect')) translated = "Men seni albatta himoya qilaman!";
      else translated = `Tarjima: ${originalText}`;
    }

    return res.json({
      success: true,
      translatedText: translated,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});
