import { supabase } from './supabase';

const STORAGE_KEY = 'rg_whatsapp_receipt_sent_payment_ids';

const readLocalSentIds = (): Set<number> => {
  if (typeof window === 'undefined') return new Set();
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return new Set(Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : []);
  } catch {
    return new Set();
  }
};

const addLocalSentId = (paymentId: number) => {
  if (typeof window === 'undefined') return;
  const ids = readLocalSentIds();
  ids.add(paymentId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    /* localStorage can be disabled; Supabase remains the shared source of truth. */
  }
};

export async function loadSentWhatsAppPaymentIds(): Promise<Set<number>> {
  const ids = readLocalSentIds();
  try {
    const { data, error } = await supabase
      .from('whatsapp_receipt_sends')
      .select('payment_id');
    if (!error && data) {
      for (const row of data) {
        const id = Number(row.payment_id);
        if (Number.isFinite(id)) ids.add(id);
      }
    }
  } catch {
    /* Table/RLS unavailable: local tracking still prevents duplicate sends on this device. */
  }
  return ids;
}

export async function markWhatsAppReceiptSent(paymentId: number, sentBy?: string | null): Promise<void> {
  if (!Number.isFinite(paymentId)) return;
  addLocalSentId(paymentId);
  try {
    const { error } = await supabase
      .from('whatsapp_receipt_sends')
      .upsert(
        { payment_id: paymentId, sent_by: sentBy || null, sent_at: new Date().toISOString() },
        { onConflict: 'payment_id' },
      );
    if (error) {
      console.warn('[whatsapp receipt log] failed to persist sent state:', error.message);
    }
  } catch (error) {
    console.warn('[whatsapp receipt log] failed to persist sent state:', error);
  }
}
