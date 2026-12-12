import HistoricalAnalytics from '../components/HistoricalAnalytics';
import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Package,
  Users,
  Receipt,
  Boxes,
  BarChart3,
  ClipboardList,
  Truck,
  Tag,
  Bell,
  Settings,
  LogOut,
  Plus,
  Edit3,
  Trash2,
  Download,
  Sun,
  Moon,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp, formatPeso } from '../context/AppContext';
import { sortProductsCanonical } from '../utils/ordering';
import {
  ETechMartLogo,
  CountUpNumber,
  WaterLevelGauge,
  RippleButton,
  cascadeContainer,
  cascadeItem,
} from '../components/WaterfallUI';

export function OrgAdminPortal({ organizationId, onBackToOrganizations }) {
  const {
    theme,
    toggleTheme,
    currentUser,
    logout,
    organizations,
    products,
    saveProduct,
    deleteProduct,
    customers,
    orders,
    updateOrderStatus,
    suppliers,
    promotions,
    addPromo,
    notifications,
    markNotificationRead,
  } = useApp();

  const org = organizations.find((o) => o.id === organizationId) || organizations[0];

  const [tab, setTab] = useState('dashboard');
  const [search, setSearch] = useState('');
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [expandedProductId, setExpandedProductId] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(500);
  const [exportMsg, setExportMsg] = useState('');

  const orgProducts = useMemo(
    () => sortProductsCanonical(products.filter((p) => p.organizationId === org.id)),
    [products, org.id]
  );

  const orgOrders = useMemo(
    () => orders.filter((o) => o.organizationId === org.id),
    [orders, org.id]
  );

  const orgSuppliers = useMemo(
    () => suppliers.filter((s) => s.organizationId === org.id),
    [suppliers, org.id]
  );

  const orgPromos = useMemo(
    () => promotions.filter((p) => p.organizationId === org.id),
    [promotions, org.id]
  );

  const orgNotifs = useMemo(
    () => notifications.filter((n) => n.organizationId === org.id),
    [notifications, org.id]
  );

  const lowStockProducts = orgProducts.filter((p) => p.stock <= p.restockLevel);
  const totalSales = orgOrders.reduce((s, o) => s + (o.status !== 'Cancelled' ? o.total : 0), 0);

  const orgCustomers = useMemo(() => {
    return customers.map((c) => {
      const custOrders = orgOrders.filter((o) => o.customerName === c.name || o.customerId === c.id);
      return {
        ...c,
        orgOrderCount: custOrders.length,
        orgTotalSpent: custOrders.reduce((s, o) => s + o.total, 0),
      };
    });
  }, [customers, orgOrders]);

  const chartData = [
    { day: 'Mon', sales: Math.round(totalSales * 0.12) },
    { day: 'Tue', sales: Math.round(totalSales * 0.18) },
    { day: 'Wed', sales: Math.round(totalSales * 0.14) },
    { day: 'Thu', sales: Math.round(totalSales * 0.22) },
    { day: 'Fri', sales: Math.round(totalSales * 0.16) },
    { day: 'Sat', sales: Math.round(totalSales * 0.28) },
    { day: 'Sun', sales: Math.round(totalSales * 0.24) },
  ];

  const unreadOrderCount = orgNotifs.filter((n) => n.type === 'new_order' && !n.read).length;
  const unreadNotificationCount = orgNotifs.filter((n) => !n.read).length;

  const handleNavChange = (nextTab) => {
    if (nextTab === 'orders') {
      orgNotifs
        .filter((n) => n.type === 'new_order' && !n.read)
        .forEach((n) => markNotificationRead(n.id));
    }
    setTab(nextTab);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'orders', label: 'Orders', icon: ClipboardList, badge: unreadOrderCount },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: Receipt },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'suppliers', label: 'Suppliers', icon: Truck },
    { id: 'promotions', label: 'Promotions', icon: Tag },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotificationCount },
    { id: 'settings', label: 'Profile & Settings', icon: Settings },
  ];

  const handleSaveProduct = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const baseSku = form.get('sku');
    const variants = [0, 1, 2].map((i) => ({
      colorName: form.get(`v_name_${i}`),
      hex: form.get(`v_hex_${i}`),
      sku: form.get(`v_sku_${i}`),
      stock: Number(form.get(`v_stock_${i}`) || 0),
      sold: editingProduct?.variants?.[i]?.sold || 0,
      image: `svg://${org.id}/${String(form.get(`v_hex_${i}`)).replace('#', '')}`,
    }));
    const totalStock = variants.reduce((s, v) => s + v.stock, 0);

    saveProduct({
      id: editingProduct?.id,
      organizationId: org.id,
      sku: baseSku,
      name: form.get('name'),
      category: form.get('category'),
      brand: form.get('brand'),
      model: form.get('model'),
      price: Number(form.get('price')),
      stock: totalStock,
      variants,
      restockLevel: Number(form.get('restockLevel') || 10),
      status: form.get('status') || 'Active',
      description: form.get('description'),
      warranty: '1 Year Official Warranty',
      specs: editingProduct?.specs || { Edition: 'Standard' },
    });
    setShowProductForm(false);
    setEditingProduct(null);
  };

  const handleExport = (format) => {
    setExportMsg(`Exported ${org.shortName} report as ${format} (demo).`);
    setTimeout(() => setExportMsg(''), 3000);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 glass-card border-r border-slate-700/50 p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="mb-4">
            <ETechMartLogo size="sm" animated={false} />
            {onBackToOrganizations && (
              <button
                onClick={onBackToOrganizations}
                className="mt-3 w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-xs font-semibold hover:bg-indigo-500/30 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> ← Back to Organizations
              </button>
            )}
          </div>

          <div className="mb-4 p-3 rounded-xl bg-slate-900/50 border border-slate-700/50">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Organization</div>
            <div className="font-display font-bold text-sm mt-0.5" style={{ color: org.hex }}>
              {org.name}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Mgr: {org.manager}</div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-bold inline-flex items-center justify-center shadow-sm shadow-cyan-500/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 mt-4 border-t border-slate-700/50 flex items-center justify-between">
          <button onClick={toggleTheme} className="p-2 rounded-xl hover:bg-slate-800/60">
            {theme === 'dark' ? <Sun className="w-4 h-4 text-cyan-300" /> : <Moon className="w-4 h-4" />}
          </button>
          {!onBackToOrganizations && (
            <button
              onClick={() => setShowLogoutModal(true)}
              className="flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 px-3 py-2 rounded-xl hover:bg-rose-500/10"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 md:p-8 overflow-y-auto space-y-6">
        {/* DASHBOARD */}
        {tab === 'dashboard' && <HistoricalAnalytics organizationId={org.id} />}

        {tab === 'dashboard' && (
          <motion.div variants={cascadeContainer} initial="hidden" animate="show" className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-display font-bold">{org.name} Dashboard</h1>
                <p className="text-xs text-slate-400">Managed by {org.manager} • Last synced: {org.lastSynced}</p>
              </div>
              <RippleButton
                onClick={() => { setEditingProduct(null); setShowProductForm(true); setTab('products'); }}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Product
              </RippleButton>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Total Products', value: orgProducts.length },
                { label: 'Total Customers', value: orgCustomers.filter((c) => c.orgOrderCount > 0).length },
                { label: 'Total Sales', value: totalSales, prefix: '₱' },
                { label: 'Total Orders', value: orgOrders.length },
                { label: 'Low Stock Items', value: lowStockProducts.length, warn: lowStockProducts.length > 0 },
              ].map((kpi, i) => (
                <motion.div key={i} variants={cascadeItem} className="glass-card rounded-2xl p-4">
                  <div className="text-xs text-slate-400">{kpi.label}</div>
                  <div className={`text-2xl font-display font-bold mt-1 ${kpi.warn ? 'text-amber-400' : 'text-cyan-300'}`}>
                    <CountUpNumber value={kpi.value} prefix={kpi.prefix || ''} />
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Sales Chart + Low Stock Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 glass-card rounded-2xl p-5">
                <h2 className="font-display font-bold text-sm mb-4">Weekly Sales Overview</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="orgFlow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={org.hex} stopOpacity={0.45} />
                          <stop offset="95%" stopColor={org.hex} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 12 }}
                        formatter={(v) => formatPeso(v)}
                      />
                      <Area type="monotone" dataKey="sales" stroke={org.hex} strokeWidth={2.5} fill="url(#orgFlow)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 glass-card rounded-2xl p-5 space-y-3">
                <h2 className="font-display font-bold text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" /> Low-Stock Alerts
                </h2>
                {lowStockProducts.length === 0 ? (
                  <p className="text-xs text-slate-400">All products are well-stocked.</p>
                ) : (
                  lowStockProducts.map((p) => (
                    <div key={p.id} className="p-3 rounded-xl bg-slate-900/50 border border-amber-500/20 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{p.name}</div>
                        <div className="text-[11px] text-slate-400">SKU: {p.sku}</div>
                      </div>
                      <WaterLevelGauge stock={p.stock} restockLevel={p.restockLevel} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* PRODUCT MANAGEMENT */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">Product Management</h1>
                <p className="text-xs text-slate-400">{org.name}</p>
              </div>
              <RippleButton
                onClick={() => { setEditingProduct(null); setShowProductForm(true); }}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Product
              </RippleButton>
            </div>

            {showProductForm && (
              <form onSubmit={handleSaveProduct} className="glass-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
                <input name="name" required defaultValue={editingProduct?.name} placeholder="Product Name" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <input name="sku" required defaultValue={editingProduct?.sku} placeholder="SKU" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <input name="category" required defaultValue={editingProduct?.category} placeholder="Category" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <input name="brand" required defaultValue={editingProduct?.brand} placeholder="Brand" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <input name="model" required defaultValue={editingProduct?.model} placeholder="Model" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <input name="price" type="number" required defaultValue={editingProduct?.price} placeholder="Price (₱)" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <input name="restockLevel" type="number" defaultValue={editingProduct?.restockLevel || 10} placeholder="Restock Level" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
                <select name="status" defaultValue={editingProduct?.status || 'Active'} className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
                <input name="description" defaultValue={editingProduct?.description} placeholder="Description" className="md:col-span-3 px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />

                {/* 3 Color Variants Section */}
                <div className="md:col-span-3 pt-2 border-t border-slate-700/50 space-y-2">
                  <div className="text-xs font-bold text-cyan-300">Color Variants (3 Required)</div>
                  {[0, 1, 2].map((i) => {
                    const defV = editingProduct?.variants?.[i] || {
                      colorName: ['Black', 'Silver', 'Blue'][i],
                      hex: ['#1E293B', '#CBD5E1', '#38BDF8'][i],
                      sku: `${editingProduct?.sku || 'NEW'}-C${i + 1}`,
                      stock: 10,
                    };
                    return (
                      <div key={i} className="grid grid-cols-2 md:grid-cols-4 gap-2 items-center">
                        <input name={`v_name_${i}`} required defaultValue={defV.colorName} placeholder={`Color ${i + 1} Name`} className="px-3 py-1.5 rounded-lg bg-slate-900/50 border border-slate-700 text-xs" />
                        <div className="flex items-center gap-2">
                          <input name={`v_hex_${i}`} type="color" required defaultValue={defV.hex} className="w-8 h-8 rounded bg-transparent border-0 cursor-pointer" />
                          <span className="text-[11px] text-slate-400">Hex</span>
                        </div>
                        <input name={`v_sku_${i}`} required defaultValue={defV.sku} placeholder="Variant SKU" className="px-3 py-1.5 rounded-lg bg-slate-900/50 border border-slate-700 text-xs" />
                        <input name={`v_stock_${i}`} type="number" min="0" required defaultValue={defV.stock} placeholder="Stock" className="px-3 py-1.5 rounded-lg bg-slate-900/50 border border-slate-700 text-xs" />
                      </div>
                    );
                  })}
                </div>

                <div className="md:col-span-3 flex gap-2 justify-end">
                  <button type="button" onClick={() => setShowProductForm(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs">Save Product</button>
                </div>
              </form>
            )}

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name, SKU, or brand..."
              className="w-full md:w-80 px-3.5 py-2 rounded-xl glass-card text-xs outline-none"
            />

            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Product</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Colors</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Stock</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orgProducts
                    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase()))
                    .slice(0, 60)
                    .map((p) => (
                      <React.Fragment key={p.id}>
                        <tr
                          onClick={() => setExpandedProductId(expandedProductId === p.id ? null : p.id)}
                          className="hover:bg-slate-800/30 cursor-pointer"
                        >
                          <td className="p-3 font-mono text-slate-400">{p.sku}</td>
                          <td className="p-3 font-semibold">{p.name}</td>
                          <td className="p-3 text-slate-400">{p.category}</td>
                          <td className="p-3">
                            <div className="flex items-center gap-1.5">
                              {(p.variants || []).map((v) => (
                                <span
                                  key={v.sku}
                                  title={`${v.colorName}: ${v.stock} in stock`}
                                  className="w-3.5 h-3.5 rounded-full border border-white/40 inline-block"
                                  style={{ backgroundColor: v.hex }}
                                />
                              ))}
                            </div>
                          </td>
                          <td className="p-3 text-cyan-300 font-semibold">{formatPeso(p.price)}</td>
                          <td className="p-3"><WaterLevelGauge stock={p.stock} restockLevel={p.restockLevel} /></td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">{p.status}</span></td>
                          <td className="p-3 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => { setEditingProduct(p); setShowProductForm(true); }} className="text-cyan-400 hover:underline"><Edit3 className="w-4 h-4 inline" /></button>
                            <button onClick={() => deleteProduct(p.id)} className="text-rose-400 hover:underline"><Trash2 className="w-4 h-4 inline" /></button>
                          </td>
                        </tr>
                        {expandedProductId === p.id && (
                          <tr className="bg-slate-900/40">
                            <td colSpan={8} className="p-3">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                {(p.variants || []).map((v) => (
                                  <div key={v.sku} className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/60 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0" style={{ backgroundColor: v.hex }} />
                                      <div className="truncate">
                                        <div className="font-semibold text-xs">{v.colorName}</div>
                                        <div className="text-[10px] text-slate-400">{v.sku} • Sold: {v.sold || 0}</div>
                                      </div>
                                    </div>
                                    <WaterLevelGauge stock={v.stock} restockLevel={4} />
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDER MANAGEMENT */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Order Management</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Order ID</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orgOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-bold text-cyan-300">{o.id}</td>
                      <td className="p-3">{o.customerName}</td>
                      <td className="p-3 text-slate-400">{o.date}</td>
                      <td className="p-3 font-semibold">{formatPeso(o.total)}</td>
                      <td className="p-3">{o.status}</td>
                      <td className="p-3">
                        <select
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                          className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                        >
                          {['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {tab === 'customers' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Customer Management</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Org Orders</th>
                    <th className="p-3">Total Purchases</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orgCustomers.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-semibold">{c.name}</td>
                      <td className="p-3 text-slate-400">{c.email}</td>
                      <td className="p-3 text-slate-400">{c.phone}</td>
                      <td className="p-3">{c.orgOrderCount}</td>
                      <td className="p-3 text-cyan-300 font-semibold">{formatPeso(c.orgTotalSpent)}</td>
                      <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300">{c.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TRANSACTIONS */}
        {tab === 'transactions' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Sales & Transactions</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Transaction ID</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orgOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-mono text-cyan-300">TXN-{o.id.slice(-4)}</td>
                      <td className="p-3">{o.customerName}</td>
                      <td className="p-3">{o.paymentMethod}</td>
                      <td className="p-3 font-semibold">{formatPeso(o.total)}</td>
                      <td className="p-3 text-slate-400">{o.date}</td>
                      <td className="p-3">{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* INVENTORY */}
        {tab === 'inventory' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Inventory Water-Level Monitor</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Product</th>
                    <th className="p-3">Sold</th>
                    <th className="p-3">Restock Level</th>
                    <th className="p-3">Water-Level Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orgProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-mono text-slate-400">{p.sku}</td>
                      <td className="p-3 font-semibold">{p.name}</td>
                      <td className="p-3">{p.sold}</td>
                      <td className="p-3">{p.restockLevel}</td>
                      <td className="p-3"><WaterLevelGauge stock={p.stock} restockLevel={p.restockLevel} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORTS */}
        {tab === 'reports' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-display font-bold">Organization Reports</h1>
              <div className="flex gap-2">
                {['PDF', 'Excel', 'CSV'].map((fmt) => (
                  <button key={fmt} onClick={() => handleExport(fmt)} className="px-3 py-2 rounded-xl glass-card text-xs font-semibold flex items-center gap-1.5 hover:border-cyan-400/50">
                    <Download className="w-3.5 h-3.5 text-cyan-400" /> Export {fmt}
                  </button>
                ))}
              </div>
            </div>
            {exportMsg && <div className="p-3 rounded-xl bg-cyan-500/15 text-cyan-300 text-xs">{exportMsg}</div>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Gross Revenue</div>
                <div className="text-2xl font-display font-bold text-cyan-300 mt-1">{formatPeso(totalSales)}</div>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Units Sold</div>
                <div className="text-2xl font-display font-bold text-cyan-300 mt-1">{orgProducts.reduce((s, p) => s + p.sold, 0)}</div>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Inventory Valuation</div>
                <div className="text-2xl font-display font-bold text-cyan-300 mt-1">{formatPeso(orgProducts.reduce((s, p) => s + p.price * p.stock, 0))}</div>
              </div>
            </div>
          </div>
        )}

        {/* SUPPLIERS */}
        {tab === 'suppliers' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Supplier Management</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orgSuppliers.map((s) => (
                <div key={s.id} className="glass-card rounded-2xl p-4 space-y-1">
                  <div className="font-bold text-sm text-cyan-300">{s.name}</div>
                  <div className="text-xs text-slate-300">{s.contact}</div>
                  <div className="text-xs text-slate-400">{s.email}</div>
                  <div className="text-xs text-slate-400 pt-2">Supplies: {s.productsSupplied}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PROMOTIONS */}
        {tab === 'promotions' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Promotions & Vouchers</h1>
            <div className="glass-card rounded-2xl p-4 flex flex-wrap gap-3">
              <input value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="New Code (e.g. GADGET500)" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs" />
              <input type="number" value={promoDiscount} onChange={(e) => setPromoDiscount(Number(e.target.value))} placeholder="Discount ₱" className="px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs w-32" />
              <button
                onClick={() => {
                  if (!promoCode) return;
                  addPromo({ organizationId: org.id, code: promoCode.toUpperCase(), discount: promoDiscount, type: 'Fixed', minSpend: 5000, status: 'Active', expires: '2026-12-31' });
                  setPromoCode('');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs"
              >
                Create Voucher
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {orgPromos.map((pr) => (
                <div key={pr.id} className="glass-card rounded-2xl p-4">
                  <div className="font-mono font-bold text-cyan-300">{pr.code}</div>
                  <div className="text-xs text-slate-300 mt-1">Discount: {pr.type === 'Percent' ? `${pr.discount}%` : formatPeso(pr.discount)}</div>
                  <div className="text-xs text-slate-400">Min spend: {formatPeso(pr.minSpend)} • {pr.status}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* NOTIFICATIONS */}
        {tab === 'notifications' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Notifications Center</h1>
            <div className="space-y-2.5">
              {orgNotifs.map((n) => (
                <div key={n.id} className={`glass-card rounded-2xl p-4 flex items-center justify-between ${!n.read ? 'border-cyan-400/40' : 'opacity-75'}`}>
                  <div>
                    <div className="font-semibold text-sm">{n.title}</div>
                    <div className="text-xs text-slate-400">{n.message} • {n.time}</div>
                  </div>
                  {!n.read && (
                    <button onClick={() => markNotificationRead(n.id)} className="text-xs text-cyan-400 hover:underline">
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {tab === 'settings' && (
          <div className="max-w-xl glass-card rounded-2xl p-6 space-y-4">
            <h1 className="text-2xl font-display font-bold">Profile & Settings</h1>
            <div className="text-xs space-y-2 text-slate-300">
              <div><strong>Staff Name:</strong> {currentUser?.name || org.manager}</div>
              <div><strong>Organization:</strong> {org.name}</div>
              <div><strong>DW Node:</strong> {org.dbNode}</div>
            </div>
          </div>
        )}
      </main>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full space-y-4 text-center">
            <h2 className="text-lg font-display font-bold">Are you sure you want to log out?</h2>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setShowLogoutModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold">
                Cancel
              </button>
              <button onClick={logout} className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold">
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
