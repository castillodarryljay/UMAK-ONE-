export type CorExtractionMethod = 'pdf-text' | 'pdf-ocr' | 'image-ocr' | 'plain-text';

export interface CorExtractionResult {
  text: string;
  method: CorExtractionMethod;
  pagesRead: number;
}

interface TextItemLike {
  str?: string;
  transform?: number[];
}

function reconstructLinesFromPdfItems(items: TextItemLike[]): string {
  const positioned: Array<{ x: number; y: number; text: string }> = [];
  for (const item of items) {
    const text = (item.str ?? '').trim();
    if (!text) continue;
    const tx = item.transform;
    const x = Array.isArray(tx) && typeof tx[4] === 'number' ? tx[4] : 0;
    const y = Array.isArray(tx) && typeof tx[5] === 'number' ? tx[5] : 0;
    positioned.push({ x, y, text });
  }
  if (positioned.length === 0) return '';

  // Group into horizontal rows (top-to-bottom descending Y, left-to-right ascending X)
  positioned.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));

  const rows: Array<{ y: number; items: Array<{ x: number; text: string }> }> = [];
  for (const p of positioned) {
    const existingRow = rows.find((r) => Math.abs(r.y - p.y) <= 4.5);
    if (existingRow) {
      existingRow.items.push({ x: p.x, text: p.text });
    } else {
      rows.push({ y: p.y, items: [{ x: p.x, text: p.text }] });
    }
  }

  return rows
    .sort((a, b) => b.y - a.y)
    .map((row) =>
      row.items
        .sort((a, b) => a.x - b.x)
        .map((i) => i.text)
        .join('  ')
    )
    .join('\n');
}

async function runTesseractOcrOnSource(
  source: File | HTMLCanvasElement,
  onProgress?: (pct: number, label: string) => void,
  labelPrefix = 'Reading COR image...'
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text' && typeof msg.progress === 'number') {
        onProgress?.(Math.round(msg.progress * 100), labelPrefix);
      }
    },
  });
  try {
    const { data } = await worker.recognize(source);
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}

export async function extractTextFromCorFile(
  file: File,
  onProgress?: (pct: number, label: string) => void
): Promise<CorExtractionResult> {
  const nameLower = file.name.toLowerCase();
  const isTxt = file.type.startsWith('text/') || nameLower.endsWith('.txt') || nameLower.endsWith('.csv');
  if (isTxt) {
    onProgress?.(100, 'Reading text file...');
    const text = await file.text();
    return { text, method: 'plain-text', pagesRead: 1 };
  }

  const isPdf = file.type === 'application/pdf' || nameLower.endsWith('.pdf');
  if (isPdf) {
    onProgress?.(15, 'Opening PDF COR...');
    const pdfjsLib = await import('pdfjs-dist');
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const maxPages = Math.min(doc.numPages, 4);

    const textParts: string[] = [];
    for (let p = 1; p <= maxPages; p++) {
      onProgress?.(Math.round(20 + (p / maxPages) * 45), `Reading PDF page ${p} of ${maxPages}...`);
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const pageText = reconstructLinesFromPdfItems(content.items as TextItemLike[]);
      if (pageText.trim()) textParts.push(pageText);
    }

    const combinedText = textParts.join('\n').trim();
    if (combinedText.length >= 60) {
      onProgress?.(100, 'COR text extracted!');
      return { text: combinedText, method: 'pdf-text', pagesRead: maxPages };
    }

    // Scanned PDF fallback: render up to 2 pages to high-res canvas and run OCR
    const ocrParts: string[] = [];
    const ocrPages = Math.min(doc.numPages, 2);
    for (let p = 1; p <= ocrPages; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const text = await runTesseractOcrOnSource(
        canvas,
        (pct) => onProgress?.(Math.round(50 + ((p - 1 + pct / 100) / ocrPages) * 50), `Scanning PDF page ${p} (${pct}%)...`),
        `Scanning PDF page ${p}...`
      );
      if (text.trim()) ocrParts.push(text);
    }

    return { text: ocrParts.join('\n').trim(), method: 'pdf-ocr', pagesRead: ocrPages };
  }

  // Image COR photo / screenshot OCR
  onProgress?.(10, 'Preparing image for OCR...');
  const text = await runTesseractOcrOnSource(
    file,
    (pct, label) => onProgress?.(pct, `${label} ${pct}%`),
    'Scanning COR image...'
  );
  return { text, method: 'image-ocr', pagesRead: 1 };
}
