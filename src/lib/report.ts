// Dari Fokus_Backend/lib/report.ts: ambil pembayaran lunas pada rentang tanggal (zona Asia/Jakarta).
import { supabase } from './supabase';
import { isLiveOrderStatus, splitFees, subtotalOf, type BillOptions } from './domain';

export type PaidRow = {
  no: string;
  at: string;
  table: number | null;
  isTakeaway: boolean;
  src: string;
  method: string;
  total: number;
  subtotal: number;
  serviceFee: number;
  tax: number;
};

export const fetchPaid = async (from: string, to: string, method = 'all', opts: BillOptions = {}): Promise<PaidRow[]> => {
  let q = supabase
    .from('payments')
    .select('method,amount,paid_at,orders(order_number,order_source,order_status,note,table_sessions(is_takeaway,tables(table_number,area),orders(order_number,order_status,order_items(unit_price,quantity))))')
    .eq('status', 'paid')
    .gte('paid_at', from + 'T00:00:00+07:00')
    .lte('paid_at', to + 'T23:59:59.999+07:00')
    .order('paid_at', { ascending: false });
  if (method !== 'all') q = q.eq('method', method);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((p: any) => {
    // Satu pembayaran = satu sesi meja: subtotal diambil dari SELURUH order aktif sesi.
    const sessionOrders: any[] = (p.orders?.table_sessions?.orders ?? []).filter((o: any) =>
      isLiveOrderStatus(o.order_status),
    );
    const itemsSubtotal = sessionOrders
      .flatMap((o: any) => o.order_items || [])
      .reduce((acc: number, i: any) => acc + Number(i.unit_price) * Number(i.quantity), 0);
    const amount = Number(p.amount);
    const subtotal = itemsSubtotal > 0 ? itemsSubtotal : subtotalOf(amount, opts);
    const { service: serviceFee, tax } = splitFees(amount, subtotal, opts);
    const sess = p.orders?.table_sessions;
    const isTakeaway =
      Boolean(sess?.is_takeaway) ||
      sess?.tables?.table_number === 0 ||
      Boolean(p.orders?.note?.includes('[BAWA PULANG]') || p.orders?.note?.includes('[TAKEAWAY]')) ||
      Boolean(sess?.tables?.area && sess.tables.area.toLowerCase().includes('takeaway'));
    return {
      no: sessionOrders.map((o: any) => o.order_number).filter(Boolean).join(' + ') || p.orders?.order_number || '',
      at: p.paid_at,
      table: isTakeaway ? null : (sess?.tables?.table_number ?? null),
      isTakeaway,
      src: p.orders?.order_source || 'staff',
      method: p.method,
      total: amount,
      subtotal,
      serviceFee,
      tax,
    };
  });
};
