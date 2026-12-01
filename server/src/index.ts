import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs/promises';
import { uploadRouter } from './routes/upload.js';
import { processRouter } from './routes/process.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Statik fayllar (yuklangan va tozalangan rasmlar)
const uploadsPath = path.resolve('uploads');
await fs.mkdir(uploadsPath, { recursive: true });
app.use('/uploads', express.static(uploadsPath));

// API routerlar
app.use('/api/upload', uploadRouter);
app.use('/api/process', processRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', name: 'MangaUz API', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 MangaUz Server http://localhost:${PORT} manzilida ishlamoqda`);
});
