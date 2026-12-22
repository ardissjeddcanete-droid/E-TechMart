# Central dashboard analytics

Sign in as the Super Admin. Select **Historical demo** for deterministic simulated orders from January 2024 through December 2026. These records exist only in the dashboard. **App session** reads the application's in-memory orders, which may include demo records or unsaved changes. Neither source writes to Supabase.

Select a year, month, any date within a Monday–Sunday week, or a day. Select a bar or use Drill down. The time buttons roll up using the selected date. Reset retains the data source. Calendar comparisons use the entire previous period, including when the current period is incomplete. Zero baselines show N/A. The app snapshot and simulated sync are independent of analytics.

Revenue uses the recorded order total after discounts, excluding cancelled orders. Orders are counted per organization, including split checkouts. Active customers count distinct non-null customer IDs. Units come from order items. Hourly results use Philippine time when the creation timestamp matches the order date, otherwise Unknown time. Imported timestamps may reflect import time. Session orders without timestamps have no hourly attribution.

## Executive dashboard

The eight overview cards open independent detail dialogs. The dashboard filters also control sales trends, organization comparisons and the summary table. OLAP has a separate filter scope. A custom overview range includes both endpoints and compares the preceding equal number of calendar days. Orders are grouped by their original date, including cancellations. Cancellation rate uses all orders as the denominator. Total orders and revenue exclude cancellations.

Products and low stock use the current app catalog even when historical orders are selected. The restock threshold is inclusive. Organization, category, status and out-of-stock filters are available in the inventory dialogs as applicable.

## Database prerequisites

The optional Supabase source requires applying supabase/cube.sql after schema.sql and a real Supabase Auth session with a trusted app_metadata.role of super_admin. The existing demo login does not establish this session. The function runs under caller permissions and requires access to orders, order_items and products. Review existing base-table RLS separately before production. The RPC does not restrict other access paths or persist checkout records.

Reapply the updated cube.sql function before selecting Supabase. The dashboard requires order status and includes cancelled rows for the cancellation card only. The dashboard_cube_sales RPC returns a single JSON result containing orders with their category, quantity and price lines. The earlier dashboard_sales RPC is no longer required. Monitor payload size as sales volume grows. Refresh sales reloads the RPC. Errors never substitute demo orders.

Run node --test src/utils/*.test.js, npm run lint and npm run build to check the implementation.

## Interactive operations

Choose an operation card. Switching cards clears organization, category and custom range selections. Reset restores all dates and filters within the chosen data source. Drag the cube to rotate it, inspect cells, or use the 2D view. The cube groups each dimension into at most four bins. The tables retain individual members.

- Roll-up groups the selected dates by Monday-starting weeks, months, years or all time. Groups at the edges can be partial.
- Drill-down opens a year, month, day and then its order details. Use the period buttons to change scope.
- Slice extracts one organization, category or year. Select Apply Slice after choosing a member.
- Dice combines organizations, categories and an optional inclusive date interval. Unchecked dimensions include all values. Custom intervals replace the calendar selection and omit prior-period growth.
- Pivot changes the row and column dimensions. Rotate axes transposes the matrix. The period sets time granularity.

Revenue is allocated by item value in cents. Lines without a mapped product category appear as Uncategorized. Multi-category orders count once per applicable cell and once overall. Historical demo categories are synthetic. Supabase categories reflect today's product catalog.
