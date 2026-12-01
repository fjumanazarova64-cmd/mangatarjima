const path = require('path');
const fs = require('fs');

const tesseractPath = path.resolve(__dirname, '../../../server/node_modules/tesseract.js');
const sharpPath = path.resolve(__dirname, '../../../server/node_modules/sharp');
const serverDir = path.resolve(__dirname, '../../../server');

const Tesseract = require(tesseractPath);
const sharp = require(sharpPath);

async function run() {
  const imagePath = process.argv[2];
  const bboxesInput = process.argv[3];

  if (!imagePath || !fs.existsSync(imagePath)) {
    console.log(JSON.stringify({ error: "Image not found", texts: [] }));
    return;
  }

  let boxes = [];
  try {
    if (bboxesInput && fs.existsSync(bboxesInput)) {
      boxes = JSON.parse(fs.readFileSync(bboxesInput, 'utf8'));
    } else if (bboxesInput) {
      boxes = JSON.parse(bboxesInput);
    }
  } catch (e) {
    boxes = [];
  }

  if (!Array.isArray(boxes) || boxes.length === 0) {
    console.log(JSON.stringify({ texts: [] }));
    return;
  }

  let worker = null;
  try {
    worker = await Tesseract.createWorker('eng', 1, {
      langPath: serverDir,
      cacheMethod: 'readOnly'
    });

    const meta = await sharp(imagePath).metadata();
    const imgW = meta.width || 1000;
    const imgH = meta.height || 1400;

    const results = [];
    for (const b of boxes) {
      const left = Math.max(0, Math.min(Math.round(b.x), imgW - 1));
      const top = Math.max(0, Math.min(Math.round(b.y), imgH - 1));
      const width = Math.max(10, Math.min(Math.round(b.width), imgW - left));
      const height = Math.max(10, Math.min(Math.round(b.height), imgH - top));

      try {
        const cropBuffer = await sharp(imagePath)
          .extract({ left, top, width, height })
          .grayscale()
          .normalize()
          .toBuffer();

        const ret = await worker.recognize(cropBuffer);
        results.push(ret.data.text.trim());
      } catch (cropErr) {
        results.push("");
      }
    }

    console.log(JSON.stringify({ texts: results }));
  } catch (err) {
    console.log(JSON.stringify({ error: err.message, texts: boxes.map(() => "") }));
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}

run();
