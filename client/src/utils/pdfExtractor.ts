import * as pdfjsLib from 'pdfjs-dist';

// pdfjs worker sozlamasi
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ExtractedPdfPage {
  file: File;
  pageNumber: number;
  width: number;
  height: number;
}

/**
 * PDF faylni qabul qilib, tezkor va yuqori sifatda har bir sahifasini rasmga aylantiradi
 * Scale: 1.5 (Tezlik va aniqlik balansi: 2.5x tezroq ishlaydi)
 */
export async function extractPagesFromPdf(
  pdfFile: File,
  onProgress?: (current: number, total: number) => void
): Promise<File[]> {
  const arrayBuffer = await pdfFile.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ 
    data: arrayBuffer,
    disableFontFace: false,
    useSystemFonts: true,
  }).promise;
  
  const numPages = pdf.numPages;
  const resultFiles: File[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    // Optimal tezkor va tiniq 1.5x scale
    const viewport = page.getViewport({ scale: 1.5 });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: false });
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    if (context) {
      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: context,
        viewport,
        canvas: canvas as any,
      } as any).promise;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.90)
      );

      if (blob) {
        const pageFileName = `${pdfFile.name.replace(/\.pdf$/i, '')}_p${String(i).padStart(3, '0')}.jpg`;
        const file = new File([blob], pageFileName, { type: 'image/jpeg' });
        resultFiles.push(file);
      }
    }

    if (onProgress) {
      onProgress(i, numPages);
    }
  }

  return resultFiles;
}
