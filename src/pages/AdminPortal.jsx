import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Database,
  Building2,
  Package,
  Users,
  Receipt,
  Boxes,
  BarChart3,
  Shield,
  History,
  Settings,
  LogOut,
  Sun,
  Moon,
  ArrowRight,
  Download,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useApp, formatPeso } from '../context/AppContext';
import { sortProductsCanonical } from '../utils/ordering';
import {
  ETechMartLogo,
  CountUpNumber,
  WaterLevelGauge,
  cascadeContainer,
  cascadeItem,
} from '../components/WaterfallUI';
import { OrgAdminPortal } from './OrgAdminPortal';

export function AdminPortal() {
  const {
    theme,
    toggleTheme,
    currentUser,
    logout,
    organizations,
    products,
    customers,
    orders,
    users,
    toggleUserStatus,
    auditLogs,
    addAuditLog,
    dbStatus,
  } = useApp();

  const [tab, setTab] = useState('dashboard');
  const [drillOrgId, setDrillOrgId] = useState(null);
  const [orgFilter, setOrgFilter] = useState('all');
  const [dateRange, setDateRange] = useState('30d');
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [etlRunning, setEtlRunning] = useState(false);

  const totalRevenue = useMemo(
    () => orders.reduce((s, o) => s + (o.status !== 'Cancelled' ? o.total : 0), 0),
    [orders]
  );

  const orgMetrics = useMemo(() => {
    return organizations.map((org) => {
      const orgOrders = orders.filter((o) => o.organizationId === org.id && o.status !== 'Cancelled');
      const orgProds = products.filter((p) => p.organizationId === org.id);
      const sales = orgOrders.reduce((s, o) => s + o.total, 0);
      return {
        ...org,
        sales,
        orderCount: orgOrders.length,
        productCount: orgProds.length,
        lowStockCount: orgProds.filter((p) => p.stock <= p.restockLevel).length,
      };
    });
  }, [organizations, orders, products]);

  const topOrg = useMemo(
    () => [...orgMetrics].sort((a, b) => b.sales - a.sales)[0],
    [orgMetrics]
  );

  const avgOrderValue = orders.length ? Math.round(totalRevenue / orders.length) : 0;
  const totalSold = products.reduce((s, p) => s + p.sold, 0);
  const totalStock = products.reduce((s, p) => s + p.stock, 0);
  const stockTurnover = totalStock ? (totalSold / totalStock).toFixed(2) : '0.00';

  const paymentBreakdown = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      map[o.paymentMethod] = (map[o.paymentMethod] || 0) + o.total;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [orders]);

  const COLORS = ['#22D3EE', '#6366F1', '#14B8A6', '#38BDF8'];

  const blankVariants = () => [
    { colorName: 'Black', hex: '#1E293B', sku: '', stock: 0, sold: 0, image: '' },
    { colorName: 'Silver', hex: '#CBD5E1', sku: '', stock: 0, sold: 0, image: '' },
    { colorName: 'Blue', hex: '#38BDF8', sku: '', stock: 0, sold: 0, image: '' },
  ];

  const openProductForm = (product = null) => {
    setEditingProduct(product);
    setProductError('');
    setProductForm(product ? {
      organizationId: product.organizationId, sku: product.sku, name: product.name,
      category: product.category, brand: product.brand, model: product.model,
      price: product.price, originalPrice: product.originalPrice || '',
      discountPct: product.discountPct || 0, restockLevel: product.restockLevel || 10,
      status: product.status || 'Active', description: product.description || '',
      warranty: product.warranty || '1 Year Official Warranty',
      variants: [0,1,2].map((i) => ({ ...(product.variants?.[i] || blankVariants()[i]), sku: product.variants?.[i]?.sku || `${product.sku}-C${i+1}` })),
    } : {
      organizationId: organizations[0]?.id || '', sku: '', name: '', category: '',
      brand: '', model: '', price: '', originalPrice: '', discountPct: 0,
      restockLevel: 10, status: 'Active', description: '',
      warranty: '1 Year Official Warranty',
      variants: blankVariants(),
    });
    setShowProductForm(true);
  };

  const setProductField = (field, value) => setProductForm((prev) => ({ ...prev, [field]: value }));
  const setVariantField = (index, field, value) => setProductForm((prev) => ({
    ...prev,
    variants: prev.variants.map((variant, i) => i === index ? { ...variant, [field]: value } : variant),
  }));

  const handleVariantImageUpload = async (index, file) => {
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      setProductError('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProductError('Image must be 5 MB or smaller.');
      return;
    }
    setProductError('');
    try {
      const optimized = await new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) { URL.revokeObjectURL(objectUrl); reject(new Error('Image processing is unavailable.')); return; }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => { URL.revokeObjectURL(objectUrl); blob ? resolve(blob) : reject(new Error('Could not optimize image.')); }, 'image/webp', 0.82);
        };
        img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Could not read image.')); };
        img.src = objectUrl;
      });
      if (isSupabaseConfigured && supabase) {
        const safeName = `product-${Date.now()}-${index}.webp`;
        const { error } = await supabase.storage.from('product-images').upload(safeName, optimized, { contentType: 'image/webp', upsert: true });
        if (error) throw error;
        const { data } = supabase.storage.from('product-images').getPublicUrl(safeName);
        setVariantField(index, 'image', data.publicUrl);
      } else {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Could not read optimized image.'));
          reader.readAsDataURL(optimized);
        });
        setVariantField(index, 'image', dataUrl);
      }
    } catch (error) {
      setProductError(error.message || 'Image upload failed.');
    }
  };

  const handleSaveProduct = async (event) => {
    event.preventDefault();
    setProductSaving(true);
    setProductError('');
    try {
      const variants = productForm.variants.map((v, i) => ({
        ...v,
        sku: v.sku || `${productForm.sku}-C${i+1}`,
        stock: Number(v.stock) || 0,
        sold: Number(v.sold) || 0,
      }));
      const product = {
        ...productForm,
        id: editingProduct?.id,
        price: Number(productForm.price),
        originalPrice: productForm.originalPrice === '' ? undefined : Number(productForm.originalPrice),
        discountPct: Number(productForm.discountPct) || 0,
        restockLevel: Number(productForm.restockLevel) || 10,
        stock: variants.reduce((sum, v) => sum + v.stock, 0),
        sold: editingProduct?.sold || 0,
        rating: editingProduct?.rating || 4.8,
        reviews: editingProduct?.reviews || 0,
        featured: editingProduct?.featured || false,
        isNew: editingProduct ? !!editingProduct.isNew : true,
        specs: editingProduct?.specs || {},
        variants,
      };
      await saveProduct(product);
      setShowProductForm(false);
      setEditingProduct(null);
    } catch (error) {
      setProductError(error.message || 'Could not save product. Please try again.');
    } finally {
      setProductSaving(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from the catalog?`)) return;
    try {
      await deleteProduct(product.id);
    } catch (error) {
      window.alert(error.message || 'Could not delete product.');
    }
  };

  const handleRunETL = () => {
    setEtlRunning(true);
    setTimeout(() => {
      setEtlRunning(false);
      addAuditLog(currentUser?.name || 'Saldo, Gabriel', 'Administrator', 'all', 'Triggered manual ETL sync across all 4 organizations');
    }, 900);
  };

  if (drillOrgId) {
    return (
      <OrgAdminPortal
        organizationId={drillOrgId}
        onBackToOrganizations={() => setDrillOrgId(null)}
      />
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Central Dashboard', icon: LayoutDashboard },
    { id: 'dwbi', label: 'DW & BI Data Flow', icon: Database },
    { id: 'organizations', label: 'Organizations', icon: Building2 },
    { id: 'products', label: 'All Products', icon: Package },
    { id: 'customers', label: 'All Customers', icon: Users },
    { id: 'transactions', label: 'All Transactions', icon: Receipt },
    { id: 'inventory', label: 'Consolidated Inventory', icon: Boxes },
    { id: 'reports', label: 'Consolidated Reports', icon: BarChart3 },
    { id: 'users', label: 'Users & Roles', icon: Shield },
    { id: 'audit', label: 'Audit Log', icon: History },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  return (
    <div className="admin-shell min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="admin-sidebar w-full md:w-64 p-4 md:p-5 flex flex-col justify-between shrink-0 md:sticky md:top-0 md:h-screen">
        <div>
          <ETechMartLogo size="sm" animated={false} />
          <div className="admin-profile mt-4 mb-4 p-3 rounded-xl">
            <div className="text-[10px] uppercase tracking-[0.16em] text-blue-400 font-semibold">Administrator</div>
            <div className="font-display font-bold text-sm mt-0.5">{currentUser?.name || 'Saldo, Gabriel'}</div>
            <div className="text-[11px] text-slate-400">Company Owner • All 4 Orgs</div>
          </div>

          <nav className="admin-nav space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`admin-nav-link w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    active ? 'is-active' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="admin-sidebar-footer pt-4 mt-4 flex items-center justify-between">
          <button onClick={toggleTheme} className="p-2 rounded-xl hover:bg-slate-800/60">
            {theme === 'dark' ? <Sun className="w-4 h-4 text-cyan-300" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setShowLogoutModal(true)}
            className="flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 px-3 py-2 rounded-xl hover:bg-rose-500/10"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main flex-1 min-w-0 p-5 md:p-8 xl:p-10 overflow-y-auto space-y-7">
        {/* CENTRALIZED DASHBOARD */}
        {tab === 'dashboard' && (
          <motion.div variants={cascadeContainer} initial="hidden" animate="show" className="space-y-7 max-w-[1600px] mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-500 mb-2">Company overview</div>
                <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight">Centralized Executive Dashboard</h1>
                <p className="text-sm text-slate-500 mt-1">A consolidated view of performance across all four organizations.</p>
              </div>
              <button
                onClick={handleRunETL}
                className="admin-primary-button px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${etlRunning ? 'animate-spin' : ''}`} />
                {etlRunning ? 'Syncing DW...' : 'Sync All Orgs'}
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Combined Revenue', value: totalRevenue, prefix: '₱' },
                { label: 'Total Orders', value: orders.length },
                { label: 'Total Customers', value: customers.length },
                { label: 'Total Products', value: products.length },
              ].map((kpi, i) => (
                <motion.div key={i} variants={cascadeItem} className="admin-panel admin-kpi rounded-xl p-5">
                  <div className="text-sm text-slate-500 font-medium">{kpi.label}</div>
                  <div className="text-2xl md:text-3xl font-display font-bold text-blue-500 mt-2 tracking-tight">
                    <CountUpNumber value={kpi.value} prefix={kpi.prefix || ''} />
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 admin-panel rounded-xl p-5 md:p-6">
                <h2 className="font-display font-bold text-base mb-5">Organization Sales Comparison</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={orgMetrics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="shortName" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 12 }}
                        formatter={(v) => formatPeso(v)}
                      />
                      <Bar dataKey="sales" radius={[8, 8, 0, 0]}>
                        {orgMetrics.map((entry, idx) => (
                          <Cell key={idx} fill={entry.hex} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 admin-panel rounded-xl p-5 md:p-6 space-y-5">
                <h2 className="font-display font-bold text-base">Top-Performing Organization</h2>
                {topOrg && (
                  <div className="admin-highlight p-4 rounded-lg">
                    <div className="text-sm text-blue-500 font-semibold">{topOrg.name}</div>
                    <div className="text-2xl font-display font-bold mt-2 tracking-tight">{formatPeso(topOrg.sales)}</div>
                    <div className="text-xs text-slate-400 mt-1">Manager: {topOrg.manager}</div>
                  </div>
                )}
                <div className="space-y-2">
                  <div className="text-sm font-semibold">Organization activity</div>
                  {orgMetrics.map((o) => (
                    <div key={o.id} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: o.hex }} />
                        {o.shortName}
                      </span>
                      <span className="text-slate-400">{o.lastSynced.slice(11)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* DW AND BI DATA FLOW SCREEN */}
        {tab === 'dwbi' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-display font-bold">DW & BI Waterfall Architecture</h1>
                <p className="text-xs text-slate-400">Organization Databases → ETL Pipeline → Central Data Warehouse → BI Dashboard</p>
              </div>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="px-3 py-2 rounded-xl glass-card text-xs outline-none"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
              </select>
            </div>

            {/* BI KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">DW Total Revenue</div>
                <div className="text-2xl font-display font-bold text-cyan-300 mt-1">{formatPeso(totalRevenue)}</div>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Average Order Value</div>
                <div className="text-2xl font-display font-bold text-indigo-300 mt-1">{formatPeso(avgOrderValue)}</div>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Conversion Rate</div>
                <div className="text-2xl font-display font-bold text-teal-300 mt-1">4.8%</div>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <div className="text-xs text-slate-400">Stock Turnover</div>
                <div className="text-2xl font-display font-bold text-sky-300 mt-1">{stockTurnover}×</div>
              </div>
            </div>

            {/* Animated Waterfall Data-Flow Diagram */}
            <div className="glass-card rounded-2xl p-6 space-y-6">
              <h2 className="font-display font-bold text-sm">Live ETL Waterfall Pipeline</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {orgMetrics.map((org) => (
                  <div key={org.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-700/60 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold" style={{ color: org.hex }}>{org.dbNode}</span>
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    </div>
                    <div className="text-xs font-semibold">{org.shortName}</div>
                    <div className="text-[11px] text-slate-400">Synced: {org.lastSynced}</div>
                  </div>
                ))}
              </div>

              <div className="flex justify-center">
                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 border border-cyan-400/40 text-xs font-semibold text-cyan-300"
                >
                  ↓ ETL Extract, Transform & Load (Schema Harmonization) ↓
                </motion.div>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-500/15 via-indigo-500/15 to-sky-500/15 border border-cyan-400/30 text-center">
                <div className="font-display font-bold text-base text-cyan-300">Central E-TechMart Data Warehouse</div>
                <div className="text-xs text-slate-400 mt-1">
                  Fact_Sales • Dim_Product • Dim_Customer • Dim_Organization • Dim_Time
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ORGANIZATIONS */}
        {tab === 'organizations' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Organization Management</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orgMetrics.map((org) => (
                <div key={org.id} className="glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider" style={{ color: org.hex }}>
                      {org.name}
                    </div>
                    <div className="text-sm text-slate-300 mt-1">Manager: <strong>{org.manager}</strong></div>
                    <p className="text-xs text-slate-400 mt-1">{org.description}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="p-2 rounded-xl bg-slate-900/50">
                        <div className="text-slate-400">Sales</div>
                        <div className="font-bold text-cyan-300">{formatPeso(org.sales)}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/50">
                        <div className="text-slate-400">Products</div>
                        <div className="font-bold">{org.productCount}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/50">
                        <div className="text-slate-400">Orders</div>
                        <div className="font-bold">{org.orderCount}</div>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setDrillOrgId(org.id)}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    Open Organization Dashboard <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ALL PRODUCTS */}
        {tab === 'products' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-display font-bold">All Products (Cross-Organization)</h1>
              <select
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="px-3 py-2 rounded-xl glass-card text-xs outline-none"
              >
                <option value="all">All Organizations</option>
                {organizations.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Product</th>
                    <th className="p-3">Colors</th>
                    <th className="p-3">Organization</th>
                    <th className="p-3">Price</th>
                    <th className="p-3">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {sortProductsCanonical(products)
                    .filter((p) => (orgFilter === 'all' ? true : p.organizationId === orgFilter))
                    .slice(0, 80)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-mono text-slate-400">{p.sku}</td>
                        <td className="p-3 font-semibold">{p.name}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-1">
                            {(p.variants || []).map((v) => (
                              <span
                                key={v.sku}
                                title={`${v.colorName}: ${v.stock}`}
                                className="w-3.5 h-3.5 rounded-full border border-white/40 inline-block"
                                style={{ backgroundColor: v.hex }}
                              />
                            ))}
                          </div>
                        </td>
                        <td className="p-3 text-slate-400">{p.organizationId}</td>
                        <td className="p-3 text-cyan-300 font-semibold">{formatPeso(p.price)}</td>
                        <td className="p-3"><WaterLevelGauge stock={p.stock} restockLevel={p.restockLevel} /></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ALL CUSTOMERS */}
        {tab === 'customers' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">All Customers (Cross-Organization)</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Total Orders</th>
                    <th className="p-3">Lifetime Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {customers.map((c) => {
                    const cOrders = orders.filter((o) => o.customerName === c.name || o.customerId === c.id);
                    const spend = cOrders.reduce((s, o) => s + o.total, 0);
                    return (
                      <tr key={c.id}>
                        <td className="p-3 font-semibold">{c.name}</td>
                        <td className="p-3 text-slate-400">{c.email}</td>
                        <td className="p-3">{cOrders.length}</td>
                        <td className="p-3 text-cyan-300 font-semibold">{formatPeso(spend)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ALL TRANSACTIONS */}
        {tab === 'transactions' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">All Transactions</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Order ID</th>
                    <th className="p-3">Organization</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-mono text-cyan-300">{o.id}</td>
                      <td className="p-3 text-slate-400">{o.organizationId}</td>
                      <td className="p-3">{o.customerName}</td>
                      <td className="p-3">{o.paymentMethod}</td>
                      <td className="p-3 font-semibold">{formatPeso(o.total)}</td>
                      <td className="p-3">{o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONSOLIDATED INVENTORY */}
        {tab === 'inventory' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Consolidated Inventory</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Product</th>
                    <th className="p-3">Org</th>
                    <th className="p-3">Water-Level Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-mono text-slate-400">{p.sku}</td>
                      <td className="p-3 font-semibold">{p.name}</td>
                      <td className="p-3 text-slate-400">{p.organizationId}</td>
                      <td className="p-3"><WaterLevelGauge stock={p.stock} restockLevel={p.restockLevel} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONSOLIDATED REPORTS */}
        {tab === 'reports' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-display font-bold">Consolidated Reports</h1>
              <button className="px-3 py-2 rounded-xl glass-card text-xs font-semibold flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5 text-cyan-400" /> Export Consolidated Report
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-display font-bold text-sm mb-4">Sales by Payment Method</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={paymentBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                        {paymentBreakdown.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatPeso(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-5 space-y-3">
                <h2 className="font-display font-bold text-sm">Best-Selling Colors</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={(() => {
                        const colorMap = {};
                        products.forEach((p) =>
                          (p.variants || []).forEach((v) => {
                            if (!colorMap[v.colorName]) colorMap[v.colorName] = { name: v.colorName, sold: 0, hex: v.hex };
                            colorMap[v.colorName].sold += v.sold || 0;
                          })
                        );
                        return Object.values(colorMap).sort((a, b) => b.sold - a.sold).slice(0, 6);
                      })()}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 12 }} />
                      <Bar dataKey="sold" radius={[8, 8, 0, 0]} fill="#22D3EE" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-5 space-y-3 lg:col-span-2">
                <h2 className="font-display font-bold text-sm">Best-Selling Products</h2>
                {[...products]
                  .sort((a, b) => b.sold - a.sold)
                  .slice(0, 5)
                  .map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-900/50">
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-cyan-300 font-bold">{p.sold} sold</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* USERS & ROLES */}
        {tab === 'users' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">User & Role Management</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3 font-semibold">{u.name}</td>
                      <td className="p-3 text-slate-400">{u.email}</td>
                      <td className="p-3 capitalize">{u.role.replace('_', ' ')}</td>
                      <td className="p-3">{u.status}</td>
                      <td className="p-3 text-right">
                        {u.role !== 'admin' && (
                          <button onClick={() => toggleUserStatus(u.id)} className="text-cyan-400 hover:underline">
                            {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* AUDIT LOG */}
        {tab === 'audit' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-display font-bold">Audit & Activity Log</h1>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr>
                    <th className="p-3">Timestamp</th>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="p-3 font-mono text-slate-400">{log.timestamp}</td>
                      <td className="p-3 font-semibold">{log.actor}</td>
                      <td className="p-3">{log.role}</td>
                      <td className="p-3 text-cyan-300">{log.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SYSTEM SETTINGS */}
        {tab === 'settings' && (
          <div className="max-w-xl glass-card rounded-2xl p-6 space-y-3">
            <h1 className="text-2xl font-display font-bold">System Settings</h1>
            <p className="text-xs text-slate-400">Centralized E-TechMart DW/BI Configuration</p>
            <div className="text-xs space-y-2 pt-2">
              <div><strong>Company Owner:</strong> Saldo, Gabriel</div>
              <div><strong>Connected Organizations:</strong> 4 Active Nodes</div>
              <div><strong>Database Mode:</strong> <span className={dbStatus === 'live' ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>{dbStatus === 'live' ? 'Live Supabase PostgreSQL' : 'Local JSON Demo (Add .env to connect Supabase)'}</span></div>
              <div><strong>Currency:</strong> Philippine Peso (₱ / PHP)</div>
            </div>
          </div>
        )}
      </main>

      {showLogoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card rounded-2xl p-6 max-w-sm w-full space-y-4 text-center">
            <h2 className="text-lg font-display font-bold">Are you sure you want to log out?</h2>
            <div className="flex gap-3 justify-center">
              <button onClick={() => setShowLogoutModal(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold">Cancel</button>
              <button onClick={logout} className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold">Logout</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
