import { supabase } from './supabase';
import type { VoidAuditEvent } from '../pos/types';

type AuditItemRow = {
  audit_item_id: number;
  order_id: number;
  order_item_id: number;
  product_id: number | null;
  product_name: string;
  quantity_before: number;
  quantity_voided: number;
  unit_price: number;
  line_amount: number;
  note: string | null;
  item_status: string | null;
};

type AuditRow = {
  audit_id: number;
  session_id: number;
  order_id: number | null;
  action: 'void_item' | 'void_table';
  reason: string;
  actor_id: string;
  actor_role: string;
  actor_name: string;
  total_before: number;
  total_after: number;
  created_at: string;
  order_void_audit_items?: AuditItemRow[];
};

export async function fetchVoidAudits(): Promise<VoidAuditEvent[]> {
  const { data, error } = await supabase
    .from('order_void_audits')
    .select(
      'audit_id,session_id,order_id,action,reason,actor_id,actor_role,actor_name,total_before,total_after,created_at,order_void_audit_items(audit_item_id,order_id,order_item_id,product_id,product_name,quantity_before,quantity_voided,unit_price,line_amount,note,item_status)',
    )
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return ((data ?? []) as AuditRow[]).map((row) => ({
    auditId: Number(row.audit_id),
    sessionId: Number(row.session_id),
    orderId: row.order_id == null ? null : Number(row.order_id),
    action: row.action,
    reason: row.reason,
    actorId: row.actor_id,
    actorRole: row.actor_role,
    actorName: row.actor_name,
    totalBefore: Number(row.total_before),
    totalAfter: Number(row.total_after),
    createdAt: row.created_at,
    items: (row.order_void_audit_items ?? []).map((item) => ({
      auditItemId: Number(item.audit_item_id),
      orderId: Number(item.order_id),
      orderItemId: Number(item.order_item_id),
      productId: item.product_id == null ? null : Number(item.product_id),
      productName: item.product_name,
      quantityBefore: Number(item.quantity_before),
      quantityVoided: Number(item.quantity_voided),
      unitPrice: Number(item.unit_price),
      lineAmount: Number(item.line_amount),
      note: item.note,
      itemStatus: item.item_status,
    })),
  }));
}
