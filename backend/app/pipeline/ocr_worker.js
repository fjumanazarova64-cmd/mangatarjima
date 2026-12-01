const path = require('path');
const fs = require('fs');
const readline = require('readline');

function resolveModule(pkgName) {
  const candidates = [
    path.resolve(__dirname, '../../node_modules', pkgName),
    path.resolve(__dirname, '../../../server/node_modules', pkgName),
    pkgName,
  ];
  for (const cand of candidates) {
    if (cand === pkgName || fs.existsSync(cand)) {
      return require(cand);
    }
  }
  return require(pkgName);
}

const backendTessDir = path.resolve(__dirname, '../../tessdata');
const serverDir = path.resolve(__dirname, '../../../server');

const Tesseract = resolveModule('tesseract.js');
const sharp = resolveModule('sharp');

const workers = new Map();

function resolveTessDir(lang) {
  const localFile = path.join(backendTessDir, `${lang}.traineddata`);
  if (fs.existsSync(localFile)) {
    return { dir: backendTessDir, gzip: false, exists: true };
  }
  const serverFile = path.join(serverDir, `${lang}.traineddata`);
  if (fs.existsSync(serverFile)) {
    return { dir: serverDir, gzip: false, exists: true };
  }
  return { dir: backendTessDir, gzip: true, exists: false };
}

async function getWorker(lang = 'eng') {
  const safeLang = lang || 'eng';
  if (workers.has(safeLang)) {
    return workers.get(safeLang);
  }

  const info = resolveTessDir(safeLang);
  const opts = {
    langPath: info.dir,
    cachePath: info.dir,
    gzip: info.gzip,
    cacheMethod: info.exists ? 'readOnly' : 'write',
    logger: () => {},
  };

  let worker;
  try {
    worker = await Tesseract.createWorker(safeLang, 1, opts);
  } catch (err) {
    // Offline yoki boshqa til topilmasa eng ga qaytamiz
    if (safeLang !== 'eng') {
      return getWorker('eng');
    }
    throw err;
  }

  workers.set(safeLang, worker);
  return worker;
}

async function handleScanPage(req) {
  const { image_path, target_w = 1500, invert = false, lang = 'eng' } = req;
  if (!image_path || !fs.existsSync(image_path)) {
    return { ok: false, error: 'Image not found', lines: [] };
  }

  const worker = await getWorker(lang);
  await worker.setParameters({ tessedit_pageseg_mode: '11' });

  const meta = await sharp(image_path).metadata();
  const origW = meta.width || 1000;
  const origH = meta.height || 1400;

  const resizeW = Math.min(target_w, origW);
  const scale = origW / resizeW;

  let pipeline = sharp(image_path)
    .resize({ width: resizeW, withoutEnlargement: true })
    .grayscale()
    .normalize();

  if (invert) {
    pipeline = pipeline.negate();
  }

  const buf = await pipeline.toBuffer();
  const ret = await worker.recognize(buf, {}, { blocks: true });

  const lines = [];
  for (const b of (ret.data.blocks || [])) {
    // Tesseract blocks in PSM 11 correspond to text lines/paragraphs
    const paragraphs = b.paragraphs || [];
    if (paragraphs.length > 0) {
      for (const p of paragraphs) {
        for (const l of (p.lines || [])) {
          const txt = (l.text || '').trim().replace(/[\r\n]+/g, ' ');
          if (!txt) continue;
          const x0 = Math.round(l.bbox.x0 * scale);
          const y0 = Math.round(l.bbox.y0 * scale);
          const x1 = Math.round(l.bbox.x1 * scale);
          const y1 = Math.round(l.bbox.y1 * scale);
          lines.push({
            text: txt,
            confidence: Number(l.confidence || 0),
            x: x0,
            y: y0,
            width: Math.max(1, x1 - x0),
            height: Math.max(1, y1 - y0),
          });
        }
      }
    } else {
      const txt = (b.text || '').trim().replace(/[\r\n]+/g, ' ');
      if (!txt) continue;
      const x0 = Math.round(b.bbox.x0 * scale);
      const y0 = Math.round(b.bbox.y0 * scale);
      const x1 = Math.round(b.bbox.x1 * scale);
      const y1 = Math.round(b.bbox.y1 * scale);
      lines.push({
        text: txt,
        confidence: Number(b.confidence || 0),
        x: x0,
        y: y0,
        width: Math.max(1, x1 - x0),
        height: Math.max(1, y1 - y0),
      });
    }
  }

  return { ok: true, width: origW, height: origH, lines };
}

async function handleOcrCrops(req) {
  const { image_path, boxes = [], lang = 'eng' } = req;
  if (!image_path || !fs.existsSync(image_path)) {
    return { ok: false, error: 'Image not found', results: [] };
  }

  const worker = await getWorker(lang);
  await worker.setParameters({ tessedit_pageseg_mode: '6' });

  const meta = await sharp(image_path).metadata();
  const imgW = meta.width || 1000;
  const imgH = meta.height || 1400;

  const results = [];
  for (const b of boxes) {
    const left = Math.max(0, Math.min(Math.round(b.x), imgW - 1));
    const top = Math.max(0, Math.min(Math.round(b.y), imgH - 1));
    const width = Math.max(8, Math.min(Math.round(b.width), imgW - left));
    const height = Math.max(8, Math.min(Math.round(b.height), imgH - top));

    try {
      let pipe = sharp(image_path)
        .extract({ left, top, width, height })
        .grayscale()
        .normalize();

      if (b.invert) {
        pipe = pipe.negate();
      }

      // 14px oq hoshiya Tesseract aniqligini keskin oshiradi
      pipe = pipe.extend({
        top: 14,
        bottom: 14,
        left: 14,
        right: 14,
        background: { r: 255, g: 255, b: 255 }
      });

      const cropBuf = await pipe.toBuffer();
      const ret = await worker.recognize(cropBuf);
      results.push({
        text: (ret.data.text || '').trim(),
        confidence: Number(ret.data.confidence || 0),
      });
    } catch (e) {
      results.push({ text: '', confidence: 0 });
    }
  }

  return { ok: true, results };
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let req;
  try {
    req = JSON.parse(trimmed);
  } catch (e) {
    process.stdout.write(JSON.stringify({ id: null, ok: false, error: 'Invalid JSON' }) + '\n');
    return;
  }

  const reqId = req.id || null;
  try {
    let resp;
    if (req.cmd === 'scan_page') {
      resp = await handleScanPage(req);
    } else if (req.cmd === 'ocr_crops') {
      resp = await handleOcrCrops(req);
    } else if (req.cmd === 'ping') {
      resp = { ok: true, pong: true };
    } else {
      resp = { ok: false, error: `Unknown cmd: ${req.cmd}` };
    }
    process.stdout.write(JSON.stringify({ id: reqId, ...resp }) + '\n');
  } catch (err) {
    process.stdout.write(JSON.stringify({ id: reqId, ok: false, error: err.message }) + '\n');
  }
});

rl.on('close', async () => {
  for (const w of workers.values()) {
    try { await w.terminate(); } catch {}
  }
  process.exit(0);
});
