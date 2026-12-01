import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import unzipper from 'unzipper';
import { createReadStream } from 'fs';
import { getImageDimensions } from '../services/imageService.js';
import { MangaPage } from '../types/index.js';

export const uploadRouter = express.Router();

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.resolve('uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB gacha
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.zip', '.cbz', '.pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Fayl turi ruxsat etilmagan: ${ext}. Faqat JPG, PNG, WEBP, ZIP, CBZ, PDF yuklash mumkin.`));
    }
  },
});

/**
 * Ko'p rasmlar, ZIP/CBZ yoki PDF yuklash
 */
uploadRouter.post('/', upload.array('files', 100), async (req, res): Promise<any> => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'Hech qanday fayl yuklanmadi' });
    }

    const pages: MangaPage[] = [];
    let pageCounter = 1;

    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();

      if (ext === '.zip' || ext === '.cbz') {
        // ZIP/CBZ arxivini ochish
        const extractDir = path.join(path.resolve('uploads'), `zip_${Date.now()}`);
        await fs.mkdir(extractDir, { recursive: true });

        await createReadStream(file.path)
          .pipe(unzipper.Extract({ path: extractDir }))
          .promise();

        const extractedFiles = await fs.readdir(extractDir);
        const imageFiles = extractedFiles
          .filter((f) => ['.jpg', '.jpeg', '.png', '.webp'].includes(path.extname(f).toLowerCase()))
          .sort();

        for (const imgName of imageFiles) {
          const imgPath = path.join(extractDir, imgName);
          const dims = await getImageDimensions(imgPath);
          const relativeUrl = `/uploads/zip_${path.basename(extractDir)}/${imgName}`;

          pages.push({
            id: `p_${Date.now()}_${pageCounter}`,
            pageNumber: pageCounter++,
            originalImageUrl: relativeUrl,
            previewUrl: relativeUrl,
            width: dims.width,
            height: dims.height,
            blocks: [],
            status: 'idle',
          });
        }
      } else {
        // Oddiy rasm yoki oldindan konvertatsiya qilingan PDF sahifasi
        const dims = await getImageDimensions(file.path);
        const relativeUrl = `/uploads/${file.filename}`;

        pages.push({
          id: `p_${Date.now()}_${pageCounter}`,
          pageNumber: pageCounter++,
          originalImageUrl: relativeUrl,
          previewUrl: relativeUrl,
          width: dims.width,
          height: dims.height,
          blocks: [],
          status: 'idle',
        });
      }
    }

    return res.json({
      success: true,
      count: pages.length,
      pages,
    });
  } catch (err: any) {
    console.error('Yuklash xatosi:', err);
    return res.status(500).json({ error: err.message || 'Fayllarni yuklashda xatolik yuz berdi' });
  }
});
