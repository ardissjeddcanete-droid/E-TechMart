INSERT INTO public.organizations (id, name, short_name, manager, accent, hex, description, db_node) VALUES
  ('smartphones-tablets', 'Smartphones and Tablets', 'Smartphones & Tablets', 'Lumabang, Alan', 'cyan', '#22D3EE', 'Mobile devices, flagship & budget smartphones, tablets, and prepaid starter bundles.', 'DB-ORG-01 (Mobile & Tablets)'),
  ('computers-laptops', 'Computers and Laptops', 'Computers & Laptops', 'Canete, Ardiss Jedd', 'indigo', '#6366F1', 'Student, business, and gaming laptops, desktops, monitors, components, and peripherals.', 'DB-ORG-02 (Computing)'),
  ('accessories', 'Accessories', 'Accessories', 'Samson, Borge', 'teal', '#14B8A6', 'Phone cases, fast chargers, power banks, audio gear, mechanical keyboards, and hubs.', 'DB-ORG-03 (Accessories)'),
  ('home-electronics', 'Home Electronics', 'Home Electronics', 'Albino, Leo', 'sky', '#38BDF8', 'Smart TVs, home audio, air purifiers, kitchen appliances, and smart home security.', 'DB-ORG-04 (Home Tech)')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, name, email, role, organization_id, phone, address, status) VALUES
  ('usr-cust-1', 'Juan Dela Cruz', 'juan.delacruz@etechmart.ph', 'customer', NULL, '+63 917 555 0101', '248 Katipunan Ave, Quezon City, Metro Manila', 'Active'),
  ('usr-org-1', 'Lumabang, Alan', 'alan.lumabang@etechmart.ph', 'org_admin', 'smartphones-tablets', '+63 917 555 0201', '', 'Active'),
  ('usr-org-2', 'Canete, Ardiss Jedd', 'ardiss.canete@etechmart.ph', 'org_admin', 'computers-laptops', '+63 917 555 0202', '', 'Active'),
  ('usr-org-3', 'Samson, Borge', 'borge.samson@etechmart.ph', 'org_admin', 'accessories', '+63 917 555 0203', '', 'Active'),
  ('usr-org-4', 'Albino, Leo', 'leo.albino@etechmart.ph', 'org_admin', 'home-electronics', '+63 917 555 0204', '', 'Active'),
  ('usr-super-1', 'Saldo, Gabriel', 'gabriel.saldo@etechmart.ph', 'super_admin', NULL, '+63 917 555 0001', '', 'Active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.suppliers (id, organization_id, name, contact, email, products_supplied) VALUES
  ('SUP-01', 'smartphones-tablets', 'Beyond the Box Distribution PH', 'Carlo Navarro • +63 2 8890 1122', 'orders@btbdist.ph', 'Apple iPhone, Apple iPad'),
  ('SUP-02', 'smartphones-tablets', 'MemoXpress Mobile Supply', 'Bea Alonzo-Cruz • +63 2 8771 4400', 'supply@memoxpress.ph', 'Samsung Galaxy, Infinix, Redmi'),
  ('SUP-03', 'computers-laptops', 'MSI-ECS Philippines Inc.', 'Rico Blanco Jr. • +63 2 8688 3300', 'b2b@msiecs.ph', 'ASUS ROG, Lenovo ThinkPad, Acer, LG Monitors'),
  ('SUP-04', 'accessories', 'Anker & UGREEN Direct PH', 'Tricia Lim • +63 2 8552 9011', 'partners@ankerdistrict.ph', 'Anker Power Banks, UGREEN Hubs, Spigen Cases'),
  ('SUP-05', 'home-electronics', 'Abenson Commercial Wholesale', 'Dennis Trillo • +63 2 8921 7788', 'wholesale@abenson.ph', 'Samsung QLED TV, Dyson, Philips, JBL')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.promotions (id, organization_id, code, discount, type, min_spend, status, expires_at) VALUES
  ('PROMO-01', 'smartphones-tablets', 'TECHDROP500', 500, 'Fixed', 10000, 'Active', '2026-12-31'),
  ('PROMO-02', 'computers-laptops', 'LAPTOP1000', 1000, 'Fixed', 25000, 'Active', '2026-12-31'),
  ('PROMO-03', 'accessories', 'ACCESSORY10', 10, 'Percent', 2000, 'Active', '2026-12-31'),
  ('PROMO-04', 'home-electronics', 'HOMESTREAM', 750, 'Fixed', 8000, 'Active', '2026-12-31')
ON CONFLICT (id) DO NOTHING;
