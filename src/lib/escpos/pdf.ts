import { RECEIPT_WIDTH_58MM } from './format';
import { buildReceiptLines } from './layout';
import type { RenderReceiptOptions } from './receipt';
import type { ReceiptData } from './types';
import { buildReceiptPdfBytes } from '../pdf';

export type ShareReceiptPdfOutcome = 'shared' | 'downloaded' | 'cancelled';
export type ShareReceiptPdfOptions = RenderReceiptOptions & { fileName?: string };

const safeFileName = (value: string): string =>
  value.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'struk-rawon-gusti';

export function renderReceiptPdf(
  data: ReceiptData,
  options: RenderReceiptOptions = {},
): Uint8Array {
  const width = options.width ?? RECEIPT_WIDTH_58MM;
  return buildReceiptPdfBytes(buildReceiptLines(data, width), {
    width,
    logo: options.logo ?? null,
  });
}

/**
 * Opens the native share sheet with a locally generated PDF receipt. When file
 * sharing is unsupported, downloads the PDF so the owner can attach it manually.
 */
export async function shareReceiptPdf(
  data: ReceiptData,
  options: ShareReceiptPdfOptions = {},
): Promise<ShareReceiptPdfOutcome> {
  const bytes = renderReceiptPdf(data, options);
  const fileName = `${safeFileName(options.fileName || 'struk-rawon-gusti')}.pdf`;
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], fileName, { type: 'application/pdf' });
    const canShareFiles =
      typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: 'Struk Rawon Gusti',
          text: 'Struk pembayaran Rawon Gusti',
        });
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      }
    }
  }

  if (typeof document !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return 'downloaded';
}
