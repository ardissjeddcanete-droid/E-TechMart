# Central dashboard analytics

Sign in as the Super Admin. Select **Historical demo** for deterministic simulated orders from January 2024 through December 2026. These records exist only in the dashboard. **App session** reads the application's in-memory orders, which may include demo records or unsaved changes. Neither source writes to Supabase.

Select a year, month, any date within a Monday–Sunday week, or a day. Select a bar or use Drill down. The time buttons roll up using the selected date. Reset retains the data source. Calendar comparisons use the entire previous period, including when the current period is incomplete. Zero baselines show N/A. The app snapshot and simulated sync are independent of analytics.

Revenue uses the recorded order total after discounts, excluding cancelled orders. Orders are counted per organization, including split checkouts. Active customers count distinct non-null customer IDs. Units come from order items. Hourly results use Philippine time when the creation timestamp matches the order date, otherwise Unknown time. Imported timestamps may reflect import time. Session orders without timestamps have no hourly attribution.

## Database prerequisites

The optional Supabase source requires applying supabase/olap.sql after schema.sql and a real Supabase Auth session with a trusted app_metadata.role of super_admin. The existing demo login does not establish this session. The function runs under caller permissions and requires access to orders and order_items. Review existing base-table RLS separately before production. The RPC does not restrict other access paths or persist checkout records.

The RPC groups by date, hour, customer and organization, returning a single JSON result. Monitor payload size as sales volume grows. Refresh sales reloads the RPC. Errors never substitute demo orders.

Run node --test src/utils/olap.test.js, npm run lint and npm run build to check the implementation.
