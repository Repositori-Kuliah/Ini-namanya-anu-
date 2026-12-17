// Susun struk versi teks (layout yang sama dengan struk termal) lalu
// ubah menjadi tautan WhatsApp agar owner bisa mengirimnya ke pelanggan.
import { buildWhatsAppShareUrl } from '../domain'
import { renderTextReceipt } from './text'
import type { RenderReceiptOptions } from './receipt'
import type { ReceiptData } from './types'

export function renderWhatsAppReceiptText(
  data: ReceiptData,
  options: RenderReceiptOptions = {},
): string {
  return renderTextReceipt(data, options)
}

export function buildWhatsAppReceiptUrl(
  data: ReceiptData,
  options: RenderReceiptOptions = {},
): string {
  return buildWhatsAppShareUrl(renderWhatsAppReceiptText(data, options))
}
