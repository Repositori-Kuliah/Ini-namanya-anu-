-- =====================================================================
-- BEFORE-PROD SECURITY HARDENING: RLS, ROLE GUARDS & CONSTRAINTS
-- =====================================================================

-- 1. Helper SECURITY DEFINER untuk membaca role staf aktif dari JWT uid
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_staff_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_staff_role() TO authenticated;

-- 2. Partial unique indexes untuk mencegah double-session dine-in & double-payment
CREATE UNIQUE INDEX IF NOT EXISTS one_open_dinein_session_per_table
  ON public.table_sessions(table_id)
  WHERE closed_at IS NULL AND COALESCE(is_takeaway, false) = false;

CREATE UNIQUE INDEX IF NOT EXISTS one_paid_payment_per_order
  ON public.payments(order_id)
  WHERE status = 'paid';

-- 3. Aktifkan RLS pada seluruh tabel
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cashier_shifts ENABLE ROW LEVEL SECURITY;

-- 4. Bersihkan policy permisif lama (allow_all_*)
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'profiles', 'tables', 'table_sessions', 'categories', 'products',
      'extras', 'orders', 'order_items', 'payments', 'service_requests',
      'ingredients', 'store_settings', 'cashier_shifts'
    ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I;', tbl, tbl);
  END LOOP;
END $$;

-- 5. Policy berbasis role (menutup akses anon & membatasi write sesuai peran)

-- profiles: staf aktif hanya bisa baca profil sendiri; admin/owner kelola semua
DROP POLICY IF EXISTS "profiles_select_self_or_manager" ON public.profiles;
CREATE POLICY "profiles_select_self_or_manager" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.current_staff_role() IN ('admin', 'owner'));

DROP POLICY IF EXISTS "profiles_manage_admin_owner" ON public.profiles;
CREATE POLICY "profiles_manage_admin_owner" ON public.profiles
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

-- store_settings, categories, products, extras, tables, ingredients: baca untuk staf aktif; tulis hanya admin/owner
DROP POLICY IF EXISTS "store_settings_select_staff" ON public.store_settings;
CREATE POLICY "store_settings_select_staff" ON public.store_settings
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "store_settings_write_manager" ON public.store_settings;
CREATE POLICY "store_settings_write_manager" ON public.store_settings
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

DROP POLICY IF EXISTS "categories_select_staff" ON public.categories;
CREATE POLICY "categories_select_staff" ON public.categories
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "categories_write_manager" ON public.categories;
CREATE POLICY "categories_write_manager" ON public.categories
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

DROP POLICY IF EXISTS "products_select_staff" ON public.products;
CREATE POLICY "products_select_staff" ON public.products
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "products_write_manager" ON public.products;
CREATE POLICY "products_write_manager" ON public.products
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

DROP POLICY IF EXISTS "extras_select_staff" ON public.extras;
CREATE POLICY "extras_select_staff" ON public.extras
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "extras_write_manager" ON public.extras;
CREATE POLICY "extras_write_manager" ON public.extras
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

DROP POLICY IF EXISTS "tables_select_staff" ON public.tables;
CREATE POLICY "tables_select_staff" ON public.tables
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "tables_write_manager" ON public.tables;
CREATE POLICY "tables_write_manager" ON public.tables
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

DROP POLICY IF EXISTS "ingredients_select_staff" ON public.ingredients;
CREATE POLICY "ingredients_select_staff" ON public.ingredients
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "ingredients_write_manager" ON public.ingredients;
CREATE POLICY "ingredients_write_manager" ON public.ingredients
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner'));

-- table_sessions, service_requests, orders, order_items: operasional staf aktif
DROP POLICY IF EXISTS "table_sessions_staff" ON public.table_sessions;
CREATE POLICY "table_sessions_staff" ON public.table_sessions
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "table_sessions_cashier_write" ON public.table_sessions;
CREATE POLICY "table_sessions_cashier_write" ON public.table_sessions
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'));

DROP POLICY IF EXISTS "service_requests_staff_select" ON public.service_requests;
CREATE POLICY "service_requests_staff_select" ON public.service_requests
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "service_requests_cashier_write" ON public.service_requests;
CREATE POLICY "service_requests_cashier_write" ON public.service_requests
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'));

DROP POLICY IF EXISTS "orders_staff_select" ON public.orders;
CREATE POLICY "orders_staff_select" ON public.orders
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "orders_cashier_write" ON public.orders;
CREATE POLICY "orders_cashier_write" ON public.orders
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'));

DROP POLICY IF EXISTS "orders_kitchen_update" ON public.orders;
CREATE POLICY "orders_kitchen_update" ON public.orders
  FOR UPDATE TO authenticated
  USING (public.current_staff_role() = 'kitchen')
  WITH CHECK (public.current_staff_role() = 'kitchen' AND order_status IN ('preparing', 'ready', 'served'));

DROP POLICY IF EXISTS "order_items_staff_select" ON public.order_items;
CREATE POLICY "order_items_staff_select" ON public.order_items
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IS NOT NULL);

DROP POLICY IF EXISTS "order_items_cashier_write" ON public.order_items;
CREATE POLICY "order_items_cashier_write" ON public.order_items
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'));

DROP POLICY IF EXISTS "order_items_kitchen_update" ON public.order_items;
CREATE POLICY "order_items_kitchen_update" ON public.order_items
  FOR UPDATE TO authenticated
  USING (public.current_staff_role() = 'kitchen')
  WITH CHECK (public.current_staff_role() = 'kitchen');

-- payments & cashier_shifts: terlarang untuk kitchen & anon; immutable setelah paid
DROP POLICY IF EXISTS "payments_cashier_select" ON public.payments;
CREATE POLICY "payments_cashier_select" ON public.payments
  FOR SELECT TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'));

DROP POLICY IF EXISTS "payments_cashier_insert" ON public.payments;
CREATE POLICY "payments_cashier_insert" ON public.payments
  FOR INSERT TO authenticated
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff') AND amount > 0);

DROP POLICY IF EXISTS "cashier_shifts_cashier_all" ON public.cashier_shifts;
CREATE POLICY "cashier_shifts_cashier_all" ON public.cashier_shifts
  FOR ALL TO authenticated
  USING (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'))
  WITH CHECK (public.current_staff_role() IN ('admin', 'owner', 'cashier', 'staff'));

-- 6. Amankan RPC create_staff_account agar hanya bisa dipanggil oleh admin/owner atau service_role/postgres
CREATE OR REPLACE FUNCTION public.create_staff_account(
  p_email text,
  p_password text,
  p_name text,
  p_role text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  uid uuid;
  caller_role text;
BEGIN
  caller_role := public.current_staff_role();
  IF current_user NOT IN ('postgres', 'service_role') AND caller_role NOT IN ('admin', 'owner') THEN
    RAISE EXCEPTION 'Unauthorized: hanya admin atau owner yang dapat mengelola akun staf';
  END IF;

  IF p_role NOT IN ('admin', 'owner', 'staff', 'cashier', 'kitchen') THEN
    RAISE EXCEPTION 'Role tidak valid: %', p_role;
  END IF;

  SELECT id INTO uid FROM auth.users WHERE email = lower(p_email);

  IF uid IS NULL THEN
    uid := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      lower(p_email), crypt(p_password, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', p_name, 'role', p_role),
      now(), now(), '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid::text, 'email', lower(p_email)),
      'email', now(), now(), now()
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt(p_password, gen_salt('bf')),
        updated_at = now()
    WHERE id = uid;
  END IF;

  INSERT INTO public.profiles (id, role, full_name, email, is_active)
  VALUES (uid, p_role, p_name, lower(p_email), true)
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    is_active = true;

  RETURN uid;
END $$;
