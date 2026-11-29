/**
 * Extracts the text of a PDF, so that the AI can read an LGED progress
 * report without any vendor specific "upload a PDF" endpoint.
 *
 * The tracker used to send the raw PDF to a vendor specific "upload a PDF"
 * endpoint. Now the PDF is opened here and its text is handed to whichever
 * model the office has configured.
 *
 * Note: a scanned PDF (an image of a page rather than real text) has almost
 * no extractable text. In that case the import reports a clear message
 * instead of silently importing nothing.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
void require;

export interface PdfTextResult {
  text: string;
  pageCount: number;
  /** True when the PDF looks like a scan rather than a digital document. */
  likelyScanned: boolean;
}

export async function extractPdfText(pdfBase64: string): Promise<PdfTextResult> {
  // pdfjs-dist ships an ESM build that works in Node without a worker.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

  const bytes = Buffer.from(pdfBase64, 'base64');
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    // Some LGED reports use odd fonts that make the standard fonts throw.
    useSystemFonts: false,
  }).promise;

  const pageCount = doc.numPages;
  const parts: string[] = [];

  for (let pageNo = 1; pageNo <= pageCount; pageNo++) {
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();

    // Rebuild the lines: pdfjs returns one item per text run.
    let lastY: number | null = null;
    let line: string[] = [];
    const lines: string[] = [];

    for (const item of content.items) {
      if (!('str' in item)) continue;
      const y = Math.round((item.transform?.[5] as number) ?? 0);
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        lines.push(line.join(' ').replace(/\s+/g, ' ').trim());
        line = [];
      }
      line.push(item.str);
      lastY = y;
    }
    if (line.length) {
      lines.push(line.join(' ').replace(/\s+/g, ' ').trim());
    }

    const pageText = lines.filter(Boolean).join('\n');
    if (pageText) parts.push(`--- page ${pageNo} ---\n${pageText}`);
  }

  await doc.cleanup();

  const text = parts.join('\n\n').trim();
  // Fewer than 30 characters per page means there is no real text layer.
  const likelyScanned = pageCount > 0 && text.length / pageCount < 30;

  return { text, pageCount, likelyScanned };
}
