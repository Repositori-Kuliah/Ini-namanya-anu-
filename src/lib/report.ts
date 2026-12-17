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
  items: { name: string; quantity: number; price: number }[];
};

export const fetchPaid = async (from: string, to: string, method = 'all', opts: BillOptions = {}): Promise<PaidRow[]> => {
  let q = supabase
    .from('payments')
    .select('method,amount,paid_at,orders(order_number,order_source,order_status,note,order_items(product_name,unit_price,quantity),table_sessions(is_takeaway,tables(table_number,area),orders(order_number,order_status,order_items(product_name,unit_price,quantity))))')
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
    const itemOrders: any[] = sessionOrders.length ? sessionOrders : (p.orders ? [p.orders] : []);
    const items = itemOrders.flatMap((o: any) =>
      (o.order_items || []).map((i: any) => ({
        name: String(i.product_name || 'Menu'),
        quantity: Number(i.quantity) || 0,
        price: Number(i.unit_price) || 0,
      })),
    );
    const itemsSum = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
    const amount = Number(p.amount);
    const subtotal = itemsSum > 0 ? itemsSum : subtotalOf(amount, opts);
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
      items,
    };
  });
};
