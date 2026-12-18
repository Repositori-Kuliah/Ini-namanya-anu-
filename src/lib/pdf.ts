import type { ReceiptLine } from './escpos/layout';
import type { MonoBitmap } from './escpos/types';

const MM_TO_PT = 72 / 25.4;
const FONT_SIZE = 7.4;
const LINE_HEIGHT = 9.2;
const MARGIN_X = 6;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 12;
const LOGO_GAP = 8;

const escapePdfText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

const concatBytes = (chunks: Uint8Array[]): Uint8Array => {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
};

/**
 * Builds a minimal PDF for a thermal receipt using standard Courier fonts and
 * an optional 1-bit logo bitmap (same bitmap used by ESC/POS printing).
 * No external library or server is needed.
 */
export function buildReceiptPdfBytes(
  lines: ReceiptLine[],
  options: { width: number; logo?: MonoBitmap | null },
): Uint8Array {
  const encoder = new TextEncoder();
  const paperWidthMm = options.width > 40 ? 80 : 58;
  const paperDots = paperWidthMm === 80 ? 576 : 384;
  const pageWidth = paperWidthMm * MM_TO_PT;
  const safeLines = lines.length > 0 ? lines : [{ text: '' }];
  const logo = options.logo && options.logo.width > 0 && options.logo.height > 0 ? options.logo : null;
  const logoWidth = logo ? pageWidth * (logo.width / paperDots) : 0;
  const logoHeight = logo && logoWidth > 0 ? (logo.height / logo.width) * logoWidth : 0;
  const logoBlock = logo ? logoHeight + LOGO_GAP : 0;
  const pageHeight = MARGIN_TOP + MARGIN_BOTTOM + logoBlock + safeLines.length * LINE_HEIGHT;
  const contentParts: string[] = [];

  if (logo) {
    const x = (pageWidth - logoWidth) / 2;
    const y = pageHeight - MARGIN_TOP - logoHeight;
    contentParts.push(`q ${logoWidth.toFixed(2)} 0 0 ${logoHeight.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im1 Do Q`);
  }

  contentParts.push(
    'BT',
    `/F1 ${FONT_SIZE} Tf`,
    `${LINE_HEIGHT} TL`,
    `${MARGIN_X} ${(pageHeight - MARGIN_TOP - logoBlock).toFixed(2)} Td`,
  );
  for (const line of safeLines) {
    if (line.text) {
      contentParts.push(`${line.bold ? '/F2' : '/F1'} ${FONT_SIZE} Tf`);
      contentParts.push(`(${escapePdfText(line.text)}) Tj`);
    }
    contentParts.push('T*');
  }
  contentParts.push('ET');
  const content = contentParts.join('\n');

  const fontResources = '/Font << /F1 4 0 R /F2 5 0 R >>';
  const xObjectResources = logo ? ' /XObject << /Im1 7 0 R >>' : '';
  const objects: Array<string | { header: string; data: Uint8Array; footer: string }> = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << ${fontResources}${xObjectResources} >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  if (logo) {
    const imageHeader =
      `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} ` +
      `/ColorSpace /DeviceGray /BitsPerComponent 1 /Decode [1 0] /Length ${logo.data.length} >>\nstream\n`;
    objects.push({ header: imageHeader, data: logo.data, footer: '\nendstream' });
  }

  const chunks: Uint8Array[] = [encoder.encode('%PDF-1.4\n')];
  let byteLength = chunks[0].length;
  const offsets: number[] = [0];

  objects.forEach((body, index) => {
    offsets.push(byteLength);
    const prefix = encoder.encode(`${index + 1} 0 obj\n`);
    chunks.push(prefix);
    byteLength += prefix.length;
    if (typeof body === 'string') {
      const bytes = encoder.encode(`${body}\nendobj\n`);
      chunks.push(bytes);
      byteLength += bytes.length;
    } else {
      const header = encoder.encode(body.header);
      const footer = encoder.encode(`${body.footer}\nendobj\n`);
      chunks.push(header, body.data, footer);
      byteLength += header.length + body.data.length + footer.length;
    }
  });

  const xrefOffset = byteLength;
  let trailer = `xref\n0 ${objects.length + 1}\n`;
  trailer += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    trailer += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  trailer += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(encoder.encode(trailer));

  return concatBytes(chunks);
}
