import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import fs from 'fs';
import path from 'path';

const imgPath = 'C:/Users/AliCom/.gemini/antigravity/brain/dfd9451b-51f3-4ff4-abab-313c37fe1dda/.user_uploaded/media_1795860532003_3c18ef5c.jpg';

async function main() {
  const image = sharp(imgPath);

  // Aniq pufakcha chegaralari va markazlari:
  // Yuqori pufakcha: cx = 305, cy = 94 (w: 240, h: 140)
  // Pastki pufakcha: cx = 310, cy = 730 (w: 220, h: 100)

  const svgMask = `
    <svg width="685" height="795" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <!-- Yumshoq fon tozalovchi niqoblar -->
        <filter id="softBlur" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <!-- 1. YUQORI PUFAKCHA MATNINI TOZALASH (Inpainting) -->
      <!-- Pufakchaning binafsha qirralariga tegmasdan, faqat ichki oq qismini tozalaymiz -->
      <polygon points="190,40 410,25 435,70 415,145 320,165 255,160 175,130 160,75" fill="#FFFFFF" />
      <ellipse cx="304" cy="94" rx="112" ry="58" fill="#FFFFFF" filter="url(#softBlur)" />
      
      <!-- YUQORI PUFAKCHA O'ZBEKCHA TARJIMASI (ANIK MARKAZDA) -->
      <g transform="rotate(-1 304 94)">
        <text x="304" y="68" font-family="'Comic Sans MS', 'Arial Black', Impact, sans-serif" font-size="20" font-weight="900" font-style="italic" fill="#3c1064" text-anchor="middle" letter-spacing="0.8">OTAM MENDAN</text>
        <text x="304" y="96" font-family="'Comic Sans MS', 'Arial Black', Impact, sans-serif" font-size="19" font-weight="900" font-style="italic" fill="#3c1064" text-anchor="middle" letter-spacing="0.8">O'ZIB KETISHINI</text>
        <text x="304" y="124" font-family="'Comic Sans MS', 'Arial Black', Impact, sans-serif" font-size="20" font-weight="900" font-style="italic" fill="#3c1064" text-anchor="middle" letter-spacing="0.8">BILGANDIM!</text>
      </g>

      <!-- 2. PASTKI PUFAKCHA MATNINI TOZALASH -->
      <polygon points="215,685 405,685 410,765 370,785 240,785 210,755" fill="#F4FFFD" />
      <ellipse cx="310" cy="730" rx="98" ry="46" fill="#F4FFFD" filter="url(#softBlur)" />
      
      <!-- PASTKI PUFAKCHA O'ZBEKCHA TARJIMASI (ANIK MARKAZDA) -->
      <g transform="rotate(-1 310 730)">
        <text x="310" y="722" font-family="'Comic Sans MS', 'Arial Black', Impact, sans-serif" font-size="18" font-weight="900" font-style="italic" fill="#0d5956" text-anchor="middle" letter-spacing="0.5">BU JUDA NOHAQLIK,</text>
        <text x="310" y="748" font-family="'Comic Sans MS', 'Arial Black', Impact, sans-serif" font-size="19" font-weight="900" font-style="italic" fill="#0d5956" text-anchor="middle" letter-spacing="0.5">USTOZ!</text>
      </g>
    </svg>
  `;

  const outJpg = path.resolve('../tarjima_qilingan_sahifa.jpg');
  await image.composite([{ input: Buffer.from(svgMask), left: 0, top: 0 }]).toFile(outJpg);
  console.log('✅ Mukammal joylashtirilgan rasm:', outJpg);

  // PDF yangilash
  const pdfDoc = await PDFDocument.create();
  const imgBytes = fs.readFileSync(outJpg);
  const pdfImg = await pdfDoc.embedJpg(imgBytes);
  const page = pdfDoc.addPage([pdfImg.width, pdfImg.height]);
  page.drawImage(pdfImg, { x: 0, y: 0, width: pdfImg.width, height: pdfImg.height });

  const pdfBytes = await pdfDoc.save();
  const outPdf = path.resolve('../tarjima_qilingan.pdf');
  fs.writeFileSync(outPdf, pdfBytes);
  console.log('✅ Mukammal joylashtirilgan PDF:', outPdf);
}

main().catch(console.error);
