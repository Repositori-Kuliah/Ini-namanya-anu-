-- Track paid receipts that the owner has already sent through WhatsApp.
-- One row per payment; the owner-only receipt page hides marked payments.

CREATE TABLE IF NOT EXISTS public.whatsapp_receipt_sends (
  payment_id bigint PRIMARY KEY REFERENCES public.payments(payment_id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  sent_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL
);

ALTER TABLE public.whatsapp_receipt_sends ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "whatsapp_receipt_sends_owner_select" ON public.whatsapp_receipt_sends;
CREATE POLICY "whatsapp_receipt_sends_owner_select" ON public.whatsapp_receipt_sends
  FOR SELECT TO authenticated
  USING (public.current_staff_role() = 'owner');

DROP POLICY IF EXISTS "whatsapp_receipt_sends_owner_insert" ON public.whatsapp_receipt_sends;
CREATE POLICY "whatsapp_receipt_sends_owner_insert" ON public.whatsapp_receipt_sends
  FOR INSERT TO authenticated
  WITH CHECK (public.current_staff_role() = 'owner');

DROP POLICY IF EXISTS "whatsapp_receipt_sends_owner_update" ON public.whatsapp_receipt_sends;
CREATE POLICY "whatsapp_receipt_sends_owner_update" ON public.whatsapp_receipt_sends
  FOR UPDATE TO authenticated
  USING (public.current_staff_role() = 'owner')
  WITH CHECK (public.current_staff_role() = 'owner');
