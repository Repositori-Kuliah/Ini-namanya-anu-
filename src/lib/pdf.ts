import type { ReceiptLine } from './escpos/layout';

const MM_TO_PT = 72 / 25.4;
const FONT_SIZE = 7.4;
const LINE_HEIGHT = 9.2;
const MARGIN_X = 6;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 12;

const escapePdfText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

/**
 * Builds a minimal text-layout PDF for a thermal receipt using the standard
 * Courier fonts. No external library or server is needed.
 */
export function buildReceiptPdfBytes(
  lines: ReceiptLine[],
  options: { width: number },
): Uint8Array {
  const paperWidthMm = options.width > 40 ? 80 : 58;
  const pageWidth = paperWidthMm * MM_TO_PT;
  const safeLines = lines.length > 0 ? lines : [{ text: '' }];
  const pageHeight = MARGIN_TOP + MARGIN_BOTTOM + safeLines.length * LINE_HEIGHT;
  const startY = pageHeight - MARGIN_TOP;

  const contentParts = [
    'BT',
    `/F1 ${FONT_SIZE} Tf`,
    `${LINE_HEIGHT} TL`,
    `${MARGIN_X} ${startY.toFixed(2)} Td`,
  ];
  for (const line of safeLines) {
    if (line.text) {
      contentParts.push(`${line.bold ? '/F2' : '/F1'} ${FONT_SIZE} Tf`);
      contentParts.push(`(${escapePdfText(line.text)}) Tj`);
    }
    contentParts.push('T*');
  }
  contentParts.push('ET');
  const content = contentParts.join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];

  const encoder = new TextEncoder();
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objects.forEach((body, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return encoder.encode(pdf);
}
