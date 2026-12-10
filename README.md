# E-TechMart — Multi-Organization Product Management & DW/BI Platform

A responsive, dark-first ("Tech Waterfall") e-commerce and multi-organization management system built with **React + Vite + Tailwind CSS + Framer Motion + Recharts + Lucide**.

## How to Run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## Demo Accounts (One-Click on Login Screen)

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Customer** | Juan Dela Cruz | `juan.delacruz@etechmart.ph` | `customer123` |
| **Org Admin (Smartphones & Tablets)** | Lumabang, Alan | `alan.lumabang@etechmart.ph` | `admin123` |
| **Org Admin (Computers & Laptops)** | Canete, Ardiss Jedd | `ardiss.canete@etechmart.ph` | `admin123` |
| **Org Admin (Accessories)** | Samson, Borge | `borge.samson@etechmart.ph` | `admin123` |
| **Org Admin (Home Electronics)** | Albino, Leo | `leo.albino@etechmart.ph` | `admin123` |
| **Super Admin (Company Owner)** | Saldo, Gabriel | `gabriel.saldo@etechmart.ph` | `super123` |

## Prototype Test Checklist

### 1. Customer Flow
- [ ] Sign in as **Juan Dela Cruz** (or register a new customer).
- [ ] Browse **All Gadgets** and switch tabs across the 4 organizations.
- [ ] Filter by category, brand, price range, and sort by price/rating.
- [ ] Open **Product Details**, adjust quantity, and click **Add to Cart** or **Buy Now**.
- [ ] In **Shopping Cart**, apply a promo code (e.g. `TECHDROP500`) and proceed to **Checkout**.
- [ ] Select a payment method (GCash, COD, Card, Bank Transfer) and **Place Order**.
- [ ] Verify **Order Confirmation** and track the order in **My Orders** with the water-fill timeline.

### 2. Organization Admin Flow
- [ ] Sign in as any of the 4 Organization Admins (e.g. **Lumabang, Alan**).
- [ ] Verify the `[Organization Name] Dashboard` KPIs, weekly sales chart, and low-stock alerts.
- [ ] Open **Products** → Add a new product or edit an existing product's stock.
- [ ] Open **Orders** → Update an order status (e.g. `Placed` → `Packed` → `Shipped`).
- [ ] Check **Inventory** water-level gauges, **Customers**, **Transactions**, **Suppliers**, **Promotions**, **Notifications**, and **Reports** export.
- [ ] Click **Logout** and confirm in the modal.

### 3. Super Admin & DW/BI Flow
- [ ] Sign in as **Saldo, Gabriel** (`gabriel.saldo@etechmart.ph`).
- [ ] Verify **Centralized Dashboard** combines revenue, orders, customers, and products from all 4 organizations.
- [ ] Open **DW & BI Data Flow** to inspect the animated `Organization DBs → ETL → Central Data Warehouse` pipeline and BI KPIs.
- [ ] Open **Organizations** and drill into any organization's dashboard, then return via **← Back to Organizations**.
- [ ] Verify changes made by Customers or Org Admins appear in **All Products**, **All Transactions**, **Consolidated Inventory**, and **Audit Log**.
