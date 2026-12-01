-- =====================================================================
-- BEFORE-PROD ATOMIC POS RPCS & STRICT CASHIER RLS
-- Jalankan setelah docs/before-prod-rls-hardening.sql
-- =====================================================================

-- 1. Helper perhitungan tagihan terpusat (selaras dengan src/lib/domain.ts:bill)
CREATE OR REPLACE FUNCTION public.compute_bill_total(p_subtotal numeric)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub numeric := GREATEST(0, COALESCE(p_subtotal, 0));
  v_enable_service bool := true;
  v_service_rate numeric := 5;
  v_enable_tax bool := true;
  v_tax_rate numeric := 10;
  v_rounding text := 'none';
  v_service numeric := 0;
  v_tax numeric := 0;
  v_total numeric := 0;
BEGIN
  SELECT
    COALESCE(enable_service_charge, true),
    COALESCE(service_charge_rate, 5),
    COALESCE(enable_tax, true),
    COALESCE(tax_rate, 10),
    COALESCE(rounding_rule, 'none')
  INTO v_enable_service, v_service_rate, v_enable_tax, v_tax_rate, v_rounding
  FROM public.store_settings
  WHERE setting_id = 1
  LIMIT 1;

  IF v_enable_service THEN
    v_service := ROUND(v_sub * (v_service_rate / 100.0));
  END IF;
  IF v_enable_tax THEN
    v_tax := ROUND((v_sub + v_service) * (v_tax_rate / 100.0));
  END IF;

  v_total := v_sub + v_service + v_tax;

  IF v_rounding = '100' THEN
    v_total := CEIL(v_total / 100.0) * 100;
  ELSIF v_rounding = '500' THEN
    v_total := ROUND(v_total / 500.0) * 500;
  ELSIF v_rounding = '1000' THEN
    v_total := CEIL(v_total / 1000.0) * 1000;
  END IF;

  RETURN v_total;
END;
$$;

-- 2. RPC Atomik: Buat Pesanan Staf (validasi harga & ketersediaan dari tabel products)
CREATE OR REPLACE FUNCTION public.pos_submit_order(
  p_table_id bigint,
  p_is_takeaway bool,
  p_takeaway_queue text,
  p_guests int,
  p_customer text,
  p_items jsonb,
  p_note text,
  p_draft bool DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_force_close bool := false;
  v_table_id bigint;
  v_session_id bigint;
  v_cust text := NULLIF(TRIM(COALESCE(p_customer, '')), '');
  v_note text := NULLIF(LEFT(TRIM(COALESCE(p_note, '')), 200), '');
  v_date_code text;
  v_seq text;
  v_base_no text;
  v_existing_count int := 0;
  v_order_no text;
  v_order_id bigint;
  v_item jsonb;
  v_prod record;
  v_qty int;
  v_subtotal numeric := 0;
  v_total numeric := 0;
BEGIN
  v_role := public.current_staff_role();
  IF v_role NOT IN ('admin', 'owner', 'cashier', 'staff') THEN
    RETURN jsonb_build_object('error', 'Unauthorized: hanya staf kasir/admin yang dapat membuat pesanan');
  END IF;

  SELECT COALESCE(force_close, false) INTO v_force_close
  FROM public.store_settings WHERE setting_id = 1 LIMIT 1;
  IF v_force_close THEN
    RETURN jsonb_build_object('error', 'Restoran sedang tutup sementara. Pesanan baru dinonaktifkan.');
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RETURN jsonb_build_object('error', 'Keranjang pesanan masih kosong');
  END IF;

  IF p_is_takeaway THEN
    SELECT table_id INTO v_table_id
    FROM public.tables
    WHERE is_active = true AND (table_number = 0 OR area ILIKE '%takeaway%')
    ORDER BY table_number ASC
    LIMIT 1;

    IF v_table_id IS NULL THEN
      RETURN jsonb_build_object('error', 'Meja takeaway virtual (table_number 0) tidak ditemukan');
    END IF;

    INSERT INTO public.table_sessions (table_id, guest_count, customer_name, is_takeaway, takeaway_queue)
    VALUES (
      v_table_id,
      1,
      COALESCE(v_cust, 'Pelanggan Bungkus'),
      true,
      NULLIF(TRIM(COALESCE(p_takeaway_queue, '')), '')
    )
    RETURNING session_id INTO v_session_id;
  ELSE
    SELECT table_id INTO v_table_id
    FROM public.tables
    WHERE table_id = p_table_id AND is_active = true
    LIMIT 1;

    IF v_table_id IS NULL THEN
      RETURN jsonb_build_object('error', 'Meja tidak valid atau tidak aktif');
    END IF;

    SELECT session_id INTO v_session_id
    FROM public.table_sessions
    WHERE table_id = v_table_id AND closed_at IS NULL AND COALESCE(is_takeaway, false) = false
    FOR UPDATE
    LIMIT 1;

    IF v_session_id IS NOT NULL THEN
      IF v_cust IS NOT NULL THEN
        UPDATE public.table_sessions SET customer_name = v_cust WHERE session_id = v_session_id;
      END IF;
    ELSE
      INSERT INTO public.table_sessions (table_id, guest_count, customer_name, is_takeaway)
      VALUES (v_table_id, GREATEST(1, LEAST(COALESCE(p_guests, 1), 50)), COALESCE(v_cust, 'Tamu'), false)
      RETURNING session_id INTO v_session_id;
    END IF;
  END IF;

  v_date_code := to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD');
  v_seq := lpad(right(v_session_id::text, 3), 3, '0');
  v_base_no := CASE WHEN p_is_takeaway THEN 'TA-' ELSE 'DIN-' END || v_date_code || '-' || v_seq;

  SELECT COUNT(*) INTO v_existing_count FROM public.orders WHERE session_id = v_session_id;
  v_order_no := CASE WHEN v_existing_count > 0 THEN v_base_no || '-' || (v_existing_count + 1) ELSE v_base_no END;

  IF EXISTS (SELECT 1 FROM public.orders WHERE order_number = v_order_no) THEN
    v_order_no := v_order_no || '-' || floor(10 + random() * 90)::int::text;
  END IF;

  INSERT INTO public.orders (
    session_id, order_number, order_source, order_status, total, note, created_by
  ) VALUES (
    v_session_id,
    v_order_no,
    'staff',
    CASE WHEN p_draft THEN 'draft' ELSE 'submitted' END,
    0,
    COALESCE(v_note, CASE WHEN p_is_takeaway THEN '[BAWA PULANG]' ELSE NULL END),
    auth.uid()
  )
  RETURNING order_id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT product_id, name, price, is_available
    INTO v_prod
    FROM public.products
    WHERE product_id = (v_item->>'product_id')::bigint
    LIMIT 1;

    IF v_prod.product_id IS NULL THEN
      RAISE EXCEPTION 'Menu tidak ditemukan (ID %)', v_item->>'product_id';
    END IF;
    IF NOT v_prod.is_available THEN
      RAISE EXCEPTION 'Menu "%" sedang habis', v_prod.name;
    END IF;

    v_qty := GREATEST(1, LEAST(COALESCE((v_item->>'quantity')::int, 1), 99));

    INSERT INTO public.order_items (order_id, product_id, product_name, unit_price, quantity, note)
    VALUES (
      v_order_id,
      v_prod.product_id,
      v_prod.name,
      v_prod.price,
      v_qty,
      NULLIF(LEFT(TRIM(COALESCE(v_item->>'note', '')), 200), '')
    );

    v_subtotal := v_subtotal + (v_prod.price * v_qty);
  END LOOP;

  v_total := public.compute_bill_total(v_subtotal);
  UPDATE public.orders SET total = v_total WHERE order_id = v_order_id;

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session_id,
    'order_id', v_order_id,
    'order_number', v_order_no,
    'total', v_total
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('error', SQLERRM);
END;
$$;

-- 3. RPC Atomik: Pelunasan Pembayaran Sesi (hitung total di server, kunci sesi, tutup sesi)
CREATE OR REPLACE FUNCTION public.pos_settle_session(
  p_session_id bigint,
  p_method text,
  p_received numeric DEFAULT null
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_sess public.table_sessions;
  v_anchor_order_id bigint;
  v_subtotal numeric := 0;
  v_total numeric := 0;
  v_received numeric := 0;
  v_change numeric := 0;
  v_trx_code text;
  v_payment_id bigint;
BEGIN
  v_role := public.current_staff_role();
  IF v_role NOT IN ('admin', 'owner', 'cashier', 'staff') THEN
    RETURN jsonb_build_object('error', 'Unauthorized: hanya staf kasir/admin yang dapat memproses pembayaran');
  END IF;

  IF p_method NOT IN ('cash', 'qris', 'debit') THEN
    RETURN jsonb_build_object('error', 'Metode pembayaran tidak valid');
  END IF;

  SELECT * INTO v_sess
  FROM public.table_sessions
  WHERE session_id = p_session_id
  FOR UPDATE;

  IF v_sess.session_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Sesi meja tidak ditemukan');
  END IF;
  IF v_sess.closed_at IS NOT NULL THEN
    RETURN jsonb_build_object('error', 'Sesi ini sudah ditutup dan lunas');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.orders o
    JOIN public.payments p ON p.order_id = o.order_id
    WHERE o.session_id = p_session_id AND p.status = 'paid'
  ) THEN
    RETURN jsonb_build_object('error', 'Sesi ini sudah memiliki pembayaran lunas');
  END IF;

  SELECT MIN(o.order_id) INTO v_anchor_order_id
  FROM public.orders o
  WHERE o.session_id = p_session_id
    AND o.order_status NOT IN ('draft', 'cancelled', 'pending', 'pending_confirmation');

  IF v_anchor_order_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Tidak ada pesanan aktif untuk dibayar');
  END IF;

  SELECT COALESCE(SUM(oi.unit_price * oi.quantity), 0) INTO v_subtotal
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.order_id
  WHERE o.session_id = p_session_id
    AND o.order_status NOT IN ('draft', 'cancelled', 'pending', 'pending_confirmation');

  v_total := public.compute_bill_total(v_subtotal);
  IF v_total <= 0 THEN
    RETURN jsonb_build_object('error', 'Total tagihan tidak valid');
  END IF;

  v_received := CASE WHEN p_method = 'cash' THEN COALESCE(p_received, 0) ELSE v_total END;
  IF v_received < v_total THEN
    RETURN jsonb_build_object('error', 'Nominal uang tunai kurang dari total tagihan');
  END IF;
  v_change := GREATEST(0, v_received - v_total);

  v_trx_code := 'TRX-' || to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD') || '-' || lpad(right(v_anchor_order_id::text, 4), 4, '0');
  IF EXISTS (SELECT 1 FROM public.payments WHERE transaction_code = v_trx_code) THEN
    v_trx_code := v_trx_code || '-' || floor(10 + random() * 90)::int::text;
  END IF;

  INSERT INTO public.payments (
    transaction_code, order_id, method, amount, cash_received, change_amount, status, paid_at, confirmed_by
  ) VALUES (
    v_trx_code, v_anchor_order_id, p_method, v_total, v_received, v_change, 'paid', now(), auth.uid()
  )
  RETURNING payment_id INTO v_payment_id;

  UPDATE public.orders
  SET order_status = 'served', served_at = COALESCE(served_at, now()), updated_at = now()
  WHERE session_id = p_session_id
    AND order_status IN ('submitted', 'preparing', 'ready');

  UPDATE public.table_sessions
  SET closed_at = now()
  WHERE session_id = p_session_id AND closed_at IS NULL;

  UPDATE public.service_requests
  SET status = 'done', resolved_at = now(), resolved_by = auth.uid()
  WHERE table_id = v_sess.table_id AND status = 'pending';

  RETURN jsonb_build_object(
    'ok', true,
    'payment_id', v_payment_id,
    'transaction_code', v_trx_code,
    'subtotal', v_subtotal,
    'total', v_total,
    'received', v_received,
    'change', v_change
  );
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('error', SQLERRM);
END;
$$;

-- 4. RPC Atomik: Void Item Pesanan & Hitung Ulang Total Order
CREATE OR REPLACE FUNCTION public.pos_void_order_item(
  p_order_item_id bigint,
  p_qty_to_void int DEFAULT null
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_item public.order_items;
  v_order public.orders;
  v_sess public.table_sessions;
  v_cancel_qty int;
  v_remaining_qty int;
  v_rem_sub numeric := 0;
BEGIN
  v_role := public.current_staff_role();
  IF v_role NOT IN ('admin', 'owner', 'cashier', 'staff') THEN
    RETURN jsonb_build_object('error', 'Unauthorized: hanya staf kasir/admin yang dapat membatalkan item');
  END IF;

  SELECT * INTO v_item FROM public.order_items WHERE order_item_id = p_order_item_id FOR UPDATE;
  IF v_item.order_item_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Item pesanan tidak ditemukan');
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE order_id = v_item.order_id FOR UPDATE;
  SELECT * INTO v_sess FROM public.table_sessions WHERE session_id = v_order.session_id FOR UPDATE;

  IF v_sess.closed_at IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.payments p
    JOIN public.orders o ON o.order_id = p.order_id
    WHERE o.session_id = v_sess.session_id AND p.status = 'paid'
  ) THEN
    RETURN jsonb_build_object('error', 'Sesi sudah lunas/ditutup dan tidak dapat diubah');
  END IF;

  v_cancel_qty := GREATEST(1, LEAST(v_item.quantity, COALESCE(p_qty_to_void, v_item.quantity)));
  v_remaining_qty := v_item.quantity - v_cancel_qty;

  IF v_remaining_qty > 0 THEN
    UPDATE public.order_items SET quantity = v_remaining_qty WHERE order_item_id = p_order_item_id;
  ELSE
    DELETE FROM public.order_items WHERE order_item_id = p_order_item_id;
  END IF;

  SELECT COALESCE(SUM(unit_price * quantity), 0) INTO v_rem_sub
  FROM public.order_items WHERE order_id = v_order.order_id;

  IF v_rem_sub <= 0 THEN
    UPDATE public.orders SET order_status = 'cancelled', total = 0, updated_at = now()
    WHERE order_id = v_order.order_id;
  ELSE
    UPDATE public.orders SET total = public.compute_bill_total(v_rem_sub), updated_at = now()
    WHERE order_id = v_order.order_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'cancelled_qty', v_cancel_qty, 'remaining_qty', v_remaining_qty);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('error', SQLERRM);
END;
$$;

-- 5. RPC Atomik: Kosongkan / Batalkan Sesi Meja
CREATE OR REPLACE FUNCTION public.pos_void_table_session(
  p_session_id bigint,
  p_cancel_orders bool DEFAULT true
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_sess public.table_sessions;
BEGIN
  v_role := public.current_staff_role();
  IF v_role NOT IN ('admin', 'owner', 'cashier', 'staff') THEN
    RETURN jsonb_build_object('error', 'Unauthorized: hanya staf kasir/admin yang dapat menutup sesi meja');
  END IF;

  SELECT * INTO v_sess FROM public.table_sessions WHERE session_id = p_session_id FOR UPDATE;
  IF v_sess.session_id IS NULL THEN
    RETURN jsonb_build_object('error', 'Sesi meja tidak ditemukan');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.payments p
    JOIN public.orders o ON o.order_id = p.order_id
    WHERE o.session_id = p_session_id AND p.status = 'paid'
  ) THEN
    RETURN jsonb_build_object('error', 'Sesi sudah memiliki pembayaran lunas');
  END IF;

  IF p_cancel_orders THEN
    UPDATE public.orders
    SET order_status = 'cancelled', updated_at = now()
    WHERE session_id = p_session_id
      AND order_status IN ('draft', 'submitted', 'preparing', 'ready');
  END IF;

  UPDATE public.table_sessions SET closed_at = now() WHERE session_id = p_session_id AND closed_at IS NULL;
  UPDATE public.service_requests
  SET status = 'done', resolved_at = now(), resolved_by = auth.uid()
  WHERE table_id = v_sess.table_id AND status = 'pending';

  RETURN jsonb_build_object('ok', true);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.compute_bill_total(numeric) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pos_submit_order(bigint, bool, text, int, text, jsonb, text, bool) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pos_settle_session(bigint, text, numeric) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pos_void_order_item(bigint, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pos_void_table_session(bigint, bool) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.compute_bill_total(numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_submit_order(bigint, bool, text, int, text, jsonb, text, bool) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_settle_session(bigint, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_void_order_item(bigint, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_void_table_session(bigint, bool) TO authenticated;

-- 6. Cabut izin INSERT/UPDATE/DELETE langsung dari kasir pada tabel transaksi (wajib lewat RPC)
DROP POLICY IF EXISTS "payments_cashier_insert" ON public.payments;
DROP POLICY IF EXISTS "orders_cashier_write" ON public.orders;
DROP POLICY IF EXISTS "order_items_cashier_write" ON public.order_items;
DROP POLICY IF EXISTS "table_sessions_cashier_write" ON public.table_sessions;

CREATE POLICY "table_sessions_manager_write" ON public.table_sessions
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));
