const path = require('path');
const fs = require('fs');

const tesseractPath = path.resolve(__dirname, '../../../server/node_modules/tesseract.js');
const serverDir = path.resolve(__dirname, '../../../server');
const Tesseract = require(tesseractPath);

async function run() {
  const imagePath = process.argv[2];
  if (!imagePath || !fs.existsSync(imagePath)) {
    console.log(JSON.stringify({ error: "Image not found", text: "" }));
    return;
  }

  try {
    const worker = await Tesseract.createWorker('eng', 1, {
      langPath: serverDir,
      cacheMethod: 'readOnly'
    });

    const ret = await worker.recognize(imagePath);
    await worker.terminate();
    console.log(JSON.stringify({ text: ret.data.text.trim() }));
  } catch (err) {
    console.log(JSON.stringify({ error: err.message, text: "" }));
  }
}

run();
