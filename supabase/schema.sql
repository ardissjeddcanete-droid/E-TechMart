-- E-TechMart Multi-Organization Product Management & DW/BI Schema
-- Compatible with Supabase PostgreSQL (RLS enabled on all public tables)

-- 1. Organizations
CREATE TABLE IF NOT EXISTS public.organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  manager TEXT NOT NULL,
  accent TEXT NOT NULL,
  hex TEXT NOT NULL,
  description TEXT,
  db_node TEXT NOT NULL,
  last_synced TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Profiles (Customers, Org Admins, Super Admin)
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'org_admin', 'super_admin')),
  organization_id TEXT REFERENCES public.organizations(id) ON DELETE SET NULL,
  phone TEXT,
  address TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Products
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  release_order INTEGER NOT NULL DEFAULT 0,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  original_price NUMERIC(12, 2),
  discount_pct INTEGER DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sold INTEGER NOT NULL DEFAULT 0 CHECK (sold >= 0),
  restock_level INTEGER NOT NULL DEFAULT 10,
  rating NUMERIC(3, 1) DEFAULT 4.8,
  reviews INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Active',
  featured BOOLEAN DEFAULT FALSE,
  is_new BOOLEAN DEFAULT FALSE,
  warranty TEXT,
  description TEXT,
  specs JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Product Color Variants (3 per product)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id BIGSERIAL PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  color_name TEXT NOT NULL,
  hex TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  image TEXT,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sold INTEGER NOT NULL DEFAULT 0 CHECK (sold >= 0)
);

-- 5. Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  customer_id TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Placed',
  address TEXT,
  phone TEXT,
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_status TEXT NOT NULL DEFAULT 'Pending Verification',
  payment_reference TEXT,
  payment_proof_url TEXT,
  payment_verified_at TIMESTAMPTZ,
  payment_notes TEXT,
  fulfillment_status TEXT NOT NULL DEFAULT 'Unfulfilled',
  courier TEXT,
  tracking_number TEXT,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  return_status TEXT NOT NULL DEFAULT 'None',
  return_reason TEXT,
  return_resolution TEXT,
  refund_amount NUMERIC(12, 2),
  refund_status TEXT NOT NULL DEFAULT 'Not Requested',
  refund_reference TEXT,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Order Items (color-variant linked)
CREATE TABLE IF NOT EXISTS public.order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  color_name TEXT NOT NULL,
  hex TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0)
);

-- 7. Suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact TEXT,
  email TEXT,
  products_supplied TEXT
);

-- 8. Promotions & Vouchers
CREATE TABLE IF NOT EXISTS public.promotions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  discount NUMERIC(10, 2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Fixed', 'Percent')),
  min_spend NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Active',
  expires_at DATE
);

-- 9. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  organization_id TEXT,
  action TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_products_org_cat ON public.products(organization_id, category);
CREATE INDEX IF NOT EXISTS idx_products_brand ON public.products(brand);
CREATE INDEX IF NOT EXISTS idx_variants_product ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_org ON public.orders(organization_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_audit_org ON public.audit_logs(organization_id);

-- DW/BI View (uses security_invoker so RLS is respected)
CREATE OR REPLACE VIEW public.dw_organization_sales
WITH (security_invoker = true) AS
SELECT
  o.id AS organization_id,
  o.name AS organization_name,
  o.manager,
  COUNT(DISTINCT ord.id) AS total_orders,
  COALESCE(SUM(CASE WHEN ord.status <> 'Cancelled' THEN ord.total ELSE 0 END), 0) AS total_revenue,
  o.last_synced
FROM public.organizations o
LEFT JOIN public.orders ord ON ord.organization_id = o.id
GROUP BY o.id, o.name, o.manager, o.last_synced;

-- Enable Row Level Security (RLS) on all public tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read policies for catalog & reference tables
CREATE POLICY "Public read organizations" ON public.organizations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read active products" ON public.products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read product variants" ON public.product_variants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read active promotions" ON public.promotions FOR SELECT TO anon, authenticated USING (status = 'Active');

-- Authenticated read/write policies (demo-ready; tighten per auth.uid() in production)
CREATE POLICY "Authenticated read profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated read orders" ON public.orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated insert orders" ON public.orders FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated update orders" ON public.orders FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated read order_items" ON public.order_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated insert order_items" ON public.order_items FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated manage products" ON public.products FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated manage variants" ON public.product_variants FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated read suppliers" ON public.suppliers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated manage notifications" ON public.notifications FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated manage audit_logs" ON public.audit_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
