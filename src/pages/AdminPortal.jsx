import HistoricalAnalytics from '../components/HistoricalAnalytics';
import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Database,
  Building2,
  Package,
  Users,
  Receipt,
  Truck,
  CreditCard,
  RotateCcw,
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
  Plus, Search, Edit3, Trash2, X,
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
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export function AdminPortal() {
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
    updateOrderDetails,
    users,
    toggleUserStatus,
    auditLogs,
    addAuditLog,
    dbStatus,
  } = useApp();

  const [tab, setTab] = useState('dashboard');
  const [orgFilter, setOrgFilter] = useState('all');
  const [dateRange, setDateRange] = useState('30d');
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [etlRunning, setEtlRunning] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productSearch, setProductSearch] = useState('');
  const [productError, setProductError] = useState('');
  const [productSaving, setProductSaving] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [transactionForm, setTransactionForm] = useState(null);
  const [transactionSaving, setTransactionSaving] = useState(false);
  const [transactionError, setTransactionError] = useState('');
  const [productForm, setProductForm] = useState({
    organizationId: organizations[0]?.id || '', sku: '', name: '', category: '',
    brand: '', model: '', price: '', originalPrice: '', discountPct: 0,
    restockLevel: 10, status: 'Active', description: '', warranty: '1 Year Official Warranty',
    variants: [
      { colorName: 'Black', hex: '#1E293B', sku: '', stock: 0, sold: 0, image: '' },
      { colorName: 'Silver', hex: '#CBD5E1', sku: '', stock: 0, sold: 0, image: '' },
      { colorName: 'Blue', hex: '#38BDF8', sku: '', stock: 0, sold: 0, image: '' },
    ],
  });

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

  const openTransactionEditor = (order) => {
    setSelectedTransaction(order);
    setTransactionForm({
      customerName: order.customerName || '',
      paymentMethod: order.paymentMethod || 'Cash on Delivery',
      total: String(order.total ?? 0),
      address: order.address || '',
      phone: order.phone || '',
      status: order.status || 'Pending Approval',
      paymentStatus: order.paymentStatus || (String(order.paymentMethod || '').toLowerCase().includes('cash on delivery') ? 'Pending Collection' : 'Pending Verification'),
      paymentReference: order.paymentReference || '',
      paymentProofUrl: order.paymentProofUrl || '',
      paymentVerifiedAt: order.paymentVerifiedAt || '',
      paymentNotes: order.paymentNotes || '',
      fulfillmentStatus: order.fulfillmentStatus || 'Unfulfilled',
      courier: order.courier || '',
      trackingNumber: order.trackingNumber || '',
      shippedAt: order.shippedAt || '',
      deliveredAt: order.deliveredAt || '',
      returnStatus: order.returnStatus || 'None',
      returnReason: order.returnReason || '',
      returnResolution: order.returnResolution || '',
      refundAmount: order.refundAmount == null ? '' : String(order.refundAmount),
      refundStatus: order.refundStatus || 'Not Requested',
      refundReference: order.refundReference || '',
      adminNotes: order.adminNotes || '',
    });
    setTransactionError('');
  };

  const handleSaveTransaction = async (event) => {
    event.preventDefault();
    if (!selectedTransaction || !transactionForm) return;
    if (!Number.isFinite(Number(transactionForm.total)) || Number(transactionForm.total) < 0) {
      setTransactionError('Enter a valid transaction amount.');
      return;
    }
    setTransactionSaving(true);
    setTransactionError('');
    try {
      await updateOrderDetails(selectedTransaction.id, transactionForm);
      setSelectedTransaction(null);
      setTransactionForm(null);
    } catch (error) {
      setTransactionError(error.message || 'Could not update this transaction.');
    } finally {
      setTransactionSaving(false);
    }
  };

  const handleManagementUpdate = async (order, changes) => {
    try {
      await updateOrderDetails(order.id, changes);
    } catch (error) {
      window.alert(error.message || 'Could not update this order.');
    }
  };

  const handleQuickApproval = async (order) => {
    try {
      await updateOrderStatus(order.id, 'Approved');
    } catch (error) {
      window.alert(error.message || 'Could not approve this transaction.');
    }
  };

  const handleRunETL = () => {
    setEtlRunning(true);
    setTimeout(() => {
      setEtlRunning(false);
      addAuditLog(currentUser?.name || 'Saldo, Gabriel', 'Administrator', 'all', 'Triggered manual ETL sync across all 4 organizations');
    }, 900);
  };

  const navItems = [
    { id: 'dashboard', label: 'Central Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'All Products', icon: Package },
    { id: 'customers', label: 'All Customers', icon: Users },
    { id: 'transactions', label: 'All Transactions', icon: Receipt },
    { id: 'fulfillment', label: 'Order Fulfillment', icon: Truck },
    { id: 'payments', label: 'Payment Verification', icon: CreditCard },
    { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
    { id: 'inventory', label: 'Inventory Management', icon: Boxes },
    { id: 'reports', label: 'Sales & Reports', icon: BarChart3 },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  return (
    <div className="app-shell admin-shell min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="admin-sidebar w-full md:w-64 p-4 md:p-5 flex flex-col justify-between shrink-0 md:sticky md:top-0 md:h-screen">
        <div>
          <ETechMartLogo size="sm" animated={false} />
          <div className="admin-profile mt-4 mb-4 p-3 rounded-xl">
            <div className="text-[10px] uppercase tracking-[0.16em] text-blue-400 font-semibold">Main Administrator</div>
            <div className="font-display font-bold text-sm mt-0.5">{currentUser?.name || 'Saldo, Gabriel'}</div>
            <div className="text-[11px] text-slate-400">Store Owner • Full Access • All 4 Orgs</div>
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
        {/* STORE OWNER DASHBOARD */}
        {tab === 'dashboard' && <HistoricalAnalytics />}
        {tab === 'dashboard' && (
          <motion.div variants={cascadeContainer} initial="hidden" animate="show" className="space-y-7 max-w-[1600px] mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-500 mb-2">My store • Owner workspace</div>
                <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight">Store Owner Dashboard</h1>
                <p className="text-sm text-slate-500 mt-1">Welcome back, {currentUser?.name || 'Store Owner'}. Here is your E-TechMart business at a glance.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => { setOrgFilter('all'); setTab('products'); openProductForm(); }} className="admin-primary-button px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2"><Plus className="w-4 h-4" /> Add Product</button>
                <button onClick={() => setTab('transactions')} className="admin-panel px-4 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2"><Receipt className="w-4 h-4" /> Manage Orders</button>
              </div>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
              {[
                { label: 'Recorded Sales', value: totalRevenue, prefix: '₱', note: 'Excludes cancelled orders', icon: BarChart3 },
                { label: 'Total Orders', value: orders.length, note: 'All customer transactions', icon: Receipt },
                { label: 'Pending Approval', value: orders.filter((o) => ['Pending Approval', 'Placed'].includes(o.status)).length, note: 'Orders needing your review', icon: Shield },
                { label: 'Total Customers', value: customers.length, note: 'Registered customers', icon: Users },
                { label: 'Products Listed', value: products.length, note: 'Across all 4 organizations', icon: Package },
                { label: 'Low-stock Products', value: products.filter((p) => Number(p.stock || 0) <= Number(p.restockLevel || 0)).length, note: 'At or below restock level', icon: Boxes },
              ].map((kpi, i) => {
                const Icon = kpi.icon;
                return (
                  <motion.div key={kpi.label} variants={cascadeItem} className="admin-panel admin-kpi rounded-xl p-4 md:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs md:text-sm text-slate-500 font-medium">{kpi.label}</div>
                      <Icon className="w-4 h-4 text-blue-500 shrink-0" />
                    </div>
                    <div className="text-2xl md:text-3xl font-display font-bold text-blue-500 mt-2 tracking-tight"><CountUpNumber value={kpi.value} prefix={kpi.prefix || ''} /></div>
                    <div className="text-[10px] md:text-xs text-slate-500 mt-1">{kpi.note}</div>
                  </motion.div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-8 admin-panel rounded-xl p-5 md:p-6">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div><h2 className="font-display font-bold text-base">Sales by Organization</h2><p className="text-xs text-slate-500 mt-1">Recorded order value across your four business units.</p></div>
                  <button onClick={() => setTab('reports')} className="text-xs text-blue-500 font-semibold">View reports <ArrowRight className="w-3 h-3 inline ml-1" /></button>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={orgMetrics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="shortName" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: 12 }} formatter={(v) => formatPeso(v)} />
                      <Bar dataKey="sales" name="Recorded Sales" radius={[8, 8, 0, 0]}>
                        {orgMetrics.map((entry, idx) => <Cell key={idx} fill={entry.hex} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="xl:col-span-4 admin-panel rounded-xl p-5 md:p-6 space-y-4">
                <div><h2 className="font-display font-bold text-base">Store Snapshot</h2><p className="text-xs text-slate-500 mt-1">Quick overview of each organization.</p></div>
                {orgMetrics.map((org) => (
                  <div key={org.id} className="flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0"><div className="font-semibold flex items-center gap-2"><span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: org.hex }} />{org.shortName}</div><div className="text-slate-500 mt-1">{org.productCount} products • {org.orderCount} orders</div></div>
                    <div className="text-right shrink-0"><div className="font-semibold">{formatPeso(org.sales)}</div><div className={org.lowStockCount ? 'text-amber-500 mt-1' : 'text-emerald-500 mt-1'}>{org.lowStockCount} low stock</div></div>
                  </div>
                ))}
                {topOrg && <div className="admin-highlight p-3 rounded-lg mt-2"><div className="text-[10px] uppercase tracking-wider text-blue-500 font-semibold">Leading organization</div><div className="font-bold mt-1">{topOrg.name}</div><div className="text-sm mt-1">{formatPeso(topOrg.sales)} recorded sales</div></div>}
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <div className="admin-panel rounded-xl p-5">
                <div className="flex items-center justify-between gap-3 mb-4"><div><h2 className="font-display font-bold text-base">Recent Transactions</h2><p className="text-xs text-slate-500 mt-1">Latest customer orders for your review.</p></div><button onClick={() => setTab('transactions')} className="text-xs text-blue-500 font-semibold">View all <ArrowRight className="w-3 h-3 inline ml-1" /></button></div>
                <div className="space-y-3">
                  {orders.slice(0, 5).map((order) => (
                    <div key={order.id} className="flex items-center justify-between gap-3 border-b border-slate-700/40 last:border-0 pb-3 last:pb-0">
                      <div className="min-w-0"><div className="text-xs font-semibold truncate">{order.customerName || 'Customer'} <span className="font-mono text-slate-500">· {order.id}</span></div><div className="text-[10px] text-slate-500 mt-1">{order.paymentMethod || 'Payment not specified'}</div></div>
                      <div className="text-right shrink-0"><div className="text-xs font-semibold">{formatPeso(order.total || 0)}</div><div className={`text-[10px] mt-1 ${['Pending Approval','Placed'].includes(order.status) ? 'text-amber-500' : ['Cancelled','Refunded'].includes(order.status) ? 'text-rose-500' : 'text-emerald-500'}`}>{order.status || 'Unknown'}</div></div>
                    </div>
                  ))}
                  {!orders.length && <div className="text-xs text-slate-500 py-5 text-center">No customer transactions have been recorded yet.</div>}
                </div>
              </div>
              <div className="admin-panel rounded-xl p-5">
                <div className="flex items-center justify-between gap-3 mb-4"><div><h2 className="font-display font-bold text-base">Inventory Attention</h2><p className="text-xs text-slate-500 mt-1">Products that may need replenishment.</p></div><button onClick={() => setTab('inventory')} className="text-xs text-blue-500 font-semibold">Manage stock <ArrowRight className="w-3 h-3 inline ml-1" /></button></div>
                <div className="space-y-3">
                  {products.filter((p) => Number(p.stock || 0) <= Number(p.restockLevel || 0)).sort((a,b) => Number(a.stock || 0) - Number(b.stock || 0)).slice(0,5).map((product) => (
                    <div key={product.id} className="flex items-center justify-between gap-3 border-b border-slate-700/40 last:border-0 pb-3 last:pb-0">
                      <div className="min-w-0"><div className="text-xs font-semibold truncate">{product.name}</div><div className="text-[10px] text-slate-500 mt-1">{organizations.find((org) => org.id === product.organizationId)?.shortName || product.organizationId}</div></div>
                      <div className="text-right shrink-0"><div className="text-xs font-bold text-amber-500">{Number(product.stock || 0)} left</div><div className="text-[10px] text-slate-500 mt-1">Restock at {Number(product.restockLevel || 0)}</div></div>
                    </div>
                  ))}
                  {!products.some((p) => Number(p.stock || 0) <= Number(p.restockLevel || 0)) && <div className="text-xs text-emerald-500 py-5 text-center">All products are above their restock levels.</div>}
                </div>
              </div>
            </div>
          </motion.div>
        )}

                {/* ADMIN SELLER PRODUCT MANAGEMENT */}
        {tab === 'products' && (
          <div className="space-y-4 max-w-[1600px] mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h1 className="text-2xl font-display font-bold">Product Management</h1><p className="text-xs text-slate-400 mt-1">Manage products across all four organizations.</p></div>
              <button onClick={() => openProductForm()} className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-semibold flex items-center gap-2"><Plus className="w-4 h-4" /> Add New Product</button>
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <div className="relative flex-1 min-w-[220px]"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search name, SKU, brand, or model..." className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-card text-xs outline-none" /></div>
              <select value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)} className="px-3 py-2.5 rounded-xl glass-card text-xs outline-none"><option value="all">All Organizations</option>{organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
              <div className="text-xs text-slate-400">{products.filter((p) => (orgFilter === 'all' || p.organizationId === orgFilter) && [p.name,p.sku,p.brand,p.model].some((v) => String(v || '').toLowerCase().includes(productSearch.toLowerCase()))).length} products</div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[900px]"><thead className="border-b border-slate-700/60 text-slate-400"><tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Organization</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-800/60">
                  {products.filter((p) => (orgFilter === 'all' || p.organizationId === orgFilter) && [p.name,p.sku,p.brand,p.model].some((v) => String(v || '').toLowerCase().includes(productSearch.toLowerCase()))).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/30">
                      <td className="p-3"><div className="flex items-center gap-3"><img src={p.variants?.[0]?.image || ''} alt="" className="w-11 h-11 rounded-lg object-contain bg-white/90" onError={(e) => { e.currentTarget.style.display = 'none'; }} /><div><div className="font-semibold">{p.name}</div><div className="text-[10px] text-slate-400">{p.brand} {p.model}</div></div></div></td>
                      <td className="p-3 font-mono text-slate-400">{p.sku}</td><td className="p-3 text-slate-400">{organizations.find((o) => o.id === p.organizationId)?.shortName || p.organizationId}</td><td className="p-3 text-slate-400">{p.category}</td><td className="p-3 text-cyan-300 font-semibold">{formatPeso(p.price)}</td><td className="p-3"><WaterLevelGauge stock={p.stock} restockLevel={p.restockLevel} /></td><td className="p-3">{p.status}</td>
                      <td className="p-3 text-right whitespace-nowrap"><button onClick={() => openProductForm(p)} className="text-cyan-400 mr-3" title="Edit"><Edit3 className="w-4 h-4 inline" /></button><button onClick={() => handleDeleteProduct(p)} className="text-rose-400" title="Delete"><Trash2 className="w-4 h-4 inline" /></button></td>
                    </tr>
                  ))}
                  {products.filter((p) => (orgFilter === 'all' || p.organizationId === orgFilter) && [p.name,p.sku,p.brand,p.model].some((v) => String(v || '').toLowerCase().includes(productSearch.toLowerCase()))).length === 0 && <tr><td colSpan="8" className="p-8 text-center text-slate-400">No products found.</td></tr>}
                </tbody>
              </table>
            </div>
            {showProductForm && (
              <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-start justify-center overflow-y-auto p-4">
                <form onSubmit={handleSaveProduct} className="glass-card rounded-2xl p-5 md:p-6 w-full max-w-4xl my-6 space-y-4">
                  <div className="flex items-center justify-between"><div><h2 className="text-xl font-display font-bold">{editingProduct ? 'Edit Product' : 'Add New Product'}</h2><p className="text-xs text-slate-400 mt-1">Enter product details and upload a picture for each color variant.</p></div><button type="button" onClick={() => setShowProductForm(false)} className="p-2 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button></div>
                  {productError && <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{productError}</div>}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <label className="text-xs text-slate-400 md:col-span-3">Organization<select required value={productForm.organizationId} onChange={(e) => setProductField('organizationId',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
                    <label className="text-xs text-slate-400">Product name<input required value={productForm.name} onChange={(e) => setProductField('name',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">SKU<input required value={productForm.sku} onChange={(e) => { const sku=e.target.value; setProductField('sku',sku); setProductForm((prev) => ({...prev,sku,variants:prev.variants.map((v,i) => ({...v,sku:v.sku || (sku ? sku+'-C'+(i+1) : '')}))})); }} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Category<input required value={productForm.category} onChange={(e) => setProductField('category',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Brand<input required value={productForm.brand} onChange={(e) => setProductField('brand',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Model<input required value={productForm.model} onChange={(e) => setProductField('model',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Price (₱)<input required min="0" type="number" step="0.01" value={productForm.price} onChange={(e) => setProductField('price',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Original price<input min="0" type="number" step="0.01" value={productForm.originalPrice} onChange={(e) => setProductField('originalPrice',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Discount %<input min="0" max="100" type="number" value={productForm.discountPct} onChange={(e) => setProductField('discountPct',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Restock level<input min="0" type="number" value={productForm.restockLevel} onChange={(e) => setProductField('restockLevel',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                    <label className="text-xs text-slate-400">Status<select value={productForm.status} onChange={(e) => setProductField('status',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"><option>Active</option><option>Inactive</option></select></label>
                    <label className="text-xs text-slate-400 md:col-span-3">Description<textarea rows="2" value={productForm.description} onChange={(e) => setProductField('description',e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
                  </div>
                  <div className="border-t border-slate-700 pt-4 space-y-3"><div><h3 className="text-sm font-bold text-cyan-300">Variants & product pictures</h3><p className="text-[11px] text-slate-400">Add up to three color variants with separate pictures.</p></div>
                    {productForm.variants.map((v,i) => (
                      <div key={i} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-slate-900/50">
                        <label className="md:col-span-2 text-[11px] text-slate-400">Color<input required value={v.colorName} onChange={(e) => setVariantField(i,'colorName',e.target.value)} className="mt-1 w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100" /></label>
                        <label className="md:col-span-1 text-[11px] text-slate-400">Color code<input type="color" value={v.hex} onChange={(e) => setVariantField(i,'hex',e.target.value)} className="mt-1 w-full h-9 rounded bg-slate-950 border border-slate-700" /></label>
                        <label className="md:col-span-3 text-[11px] text-slate-400">Variant SKU<input required value={v.sku} onChange={(e) => setVariantField(i,'sku',e.target.value)} className="mt-1 w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100" /></label>
                        <label className="md:col-span-1 text-[11px] text-slate-400">Stock<input min="0" type="number" value={v.stock} onChange={(e) => setVariantField(i,'stock',e.target.value)} className="mt-1 w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100" /></label>
                        <div className="md:col-span-5 flex items-center gap-3 min-w-0">{v.image && <img src={v.image} alt={v.colorName} className="w-16 h-16 rounded-lg object-contain bg-white p-1" />}<div className="min-w-0 flex-1"><label className="text-[11px] text-slate-400">Upload picture<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleVariantImageUpload(i,e.target.files?.[0])} className="block mt-1 w-full text-[10px] text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-cyan-500 file:px-2 file:py-1.5 file:text-slate-950" /></label><input value={v.image || ''} onChange={(e) => setVariantField(i,'image',e.target.value)} placeholder="Or paste image URL" className="mt-2 w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-[10px]" /></div></div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowProductForm(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-xs">Cancel</button><button disabled={productSaving} type="submit" className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs disabled:opacity-50">{productSaving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}</button></div>
                </form>
              </div>
            )}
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">Transaction Management</h1>
                <p className="text-xs text-slate-400 mt-1">Review customer purchases, approve orders, and update payment or delivery details.</p>
              </div>
              <div className="text-xs text-slate-400">{orders.length} total orders • {orders.filter((o) => ['Pending Approval', 'Placed'].includes(o.status)).length} awaiting approval</div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[850px]">
                <thead className="border-b border-slate-700/60 text-slate-400">
                  <tr><th className="p-3">Order ID</th><th className="p-3">Organization</th><th className="p-3">Customer</th><th className="p-3">Payment</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3 text-right">Manage</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-800/30">
                      <td className="p-3 font-mono text-cyan-300">{o.id}</td>
                      <td className="p-3 text-slate-400">{organizations.find((org) => org.id === o.organizationId)?.shortName || o.organizationId}</td>
                      <td className="p-3">{o.customerName}</td>
                      <td className="p-3">{o.paymentMethod}</td>
                      <td className="p-3 font-semibold">{formatPeso(o.total)}</td>
                      <td className="p-3"><span className={`px-2 py-1 rounded-full ${['Pending Approval', 'Placed'].includes(o.status) ? 'bg-amber-500/15 text-amber-300' : ['Cancelled', 'Refunded'].includes(o.status) ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'}`}>{o.status}</span></td>
                      <td className="p-3 text-right whitespace-nowrap">
                        {['Pending Approval', 'Placed'].includes(o.status) && <button onClick={() => handleQuickApproval(o)} className="mr-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25">Approve</button>}
                        <button onClick={() => openTransactionEditor(o)} className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25"><Edit3 className="w-3.5 h-3.5 inline mr-1" />Manage</button>
                      </td>
                    </tr>
                  ))}
                  {!orders.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No customer transactions yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDER FULFILLMENT MANAGEMENT */}
        {tab === 'fulfillment' && (
          <div className="space-y-5 max-w-[1600px] mx-auto">
            <div>
              <h1 className="text-2xl font-display font-bold">Order Fulfillment Management</h1>
              <p className="text-xs text-slate-400 mt-1">Approve, prepare, dispatch, and track customer orders through delivery.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Awaiting Approval</div><div className="text-2xl font-bold text-amber-300 mt-1">{orders.filter(o => ['Pending Approval','Placed'].includes(o.status)).length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Being Prepared</div><div className="text-2xl font-bold text-cyan-300 mt-1">{orders.filter(o => ['Processing','Packed'].includes(o.fulfillmentStatus || o.status)).length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">In Transit</div><div className="text-2xl font-bold text-indigo-300 mt-1">{orders.filter(o => (o.fulfillmentStatus || o.status) === 'Shipped').length}</div></div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Courier / Tracking</th><th className="p-3">Fulfillment</th><th className="p-3">Order Total</th><th className="p-3 text-right">Manage</th></tr></thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orders.map(o => <tr key={o.id}>
                    <td className="p-3"><div className="font-mono text-cyan-300">{o.id}</div><div className="text-slate-500 mt-1">{o.date || 'Date unavailable'}</div></td>
                    <td className="p-3"><div className="font-semibold">{o.customerName || 'Customer'}</div><div className="text-slate-500">{o.phone || 'No contact number'}</div></td>
                    <td className="p-3"><div>{o.courier || 'Not assigned'}</div><div className="font-mono text-slate-500 mt-1">{o.trackingNumber || 'No tracking number'}</div></td>
                    <td className="p-3"><select value={o.fulfillmentStatus || 'Unfulfilled'} onChange={e => { const value=e.target.value; const now=new Date().toISOString(); handleManagementUpdate(o,{fulfillmentStatus:value,status:value==='Unfulfilled'?o.status:value,shippedAt:value==='Shipped'?now:o.shippedAt,deliveredAt:value==='Delivered'?now:o.deliveredAt}); }} className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{['Unfulfilled','Processing','Packed','Shipped','Delivered','Cancelled'].map(v=><option key={v}>{v}</option>)}</select></td>
                    <td className="p-3 font-semibold">{formatPeso(o.total || 0)}</td>
                    <td className="p-3 text-right"><button onClick={() => openTransactionEditor(o)} className="px-3 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300">Edit delivery</button></td>
                  </tr>)}
                  {!orders.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No orders to fulfill yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAYMENT VERIFICATION */}
        {tab === 'payments' && (
          <div className="space-y-5 max-w-[1600px] mx-auto">
            <div>
              <h1 className="text-2xl font-display font-bold">Payment Verification</h1>
              <p className="text-xs text-slate-400 mt-1">Review payment references and proof links, then record verification decisions.</p>
              <p className="text-[11px] text-amber-300 mt-2">Manual recording only: this does not collect money or connect to a payment gateway.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Needs Verification</div><div className="text-2xl font-bold text-amber-300 mt-1">{orders.filter(o => ['Pending Verification','Pending Collection'].includes(o.paymentStatus || 'Pending Verification')).length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Verified / Paid</div><div className="text-2xl font-bold text-emerald-300 mt-1">{orders.filter(o => ['Verified','Paid','Collected'].includes(o.paymentStatus)).length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Failed / Disputed</div><div className="text-2xl font-bold text-rose-300 mt-1">{orders.filter(o => ['Failed','Disputed'].includes(o.paymentStatus)).length}</div></div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400"><tr><th className="p-3">Order / Customer</th><th className="p-3">Method</th><th className="p-3">Amount</th><th className="p-3">Reference</th><th className="p-3">Proof</th><th className="p-3">Payment Status</th><th className="p-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orders.map(o => <tr key={o.id}>
                    <td className="p-3"><div className="font-mono text-cyan-300">{o.id}</div><div className="mt-1">{o.customerName || 'Customer'}</div></td>
                    <td className="p-3">{o.paymentMethod}</td><td className="p-3 font-semibold">{formatPeso(o.total || 0)}</td>
                    <td className="p-3 font-mono text-slate-400">{o.paymentReference || '—'}</td>
                    <td className="p-3">{o.paymentProofUrl ? <a href={o.paymentProofUrl} target="_blank" rel="noreferrer" className="text-cyan-300 underline">View proof</a> : <span className="text-slate-500">Not provided</span>}</td>
                    <td className="p-3"><span className={`px-2 py-1 rounded-full ${['Verified','Paid','Collected'].includes(o.paymentStatus) ? 'bg-emerald-500/15 text-emerald-300' : ['Failed','Disputed'].includes(o.paymentStatus) ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'}`}>{o.paymentStatus || 'Pending Verification'}</span></td>
                    <td className="p-3 text-right whitespace-nowrap"><button onClick={() => handleManagementUpdate(o,{paymentStatus:o.paymentMethod==='Cash on Delivery'?'Collected':'Verified',paymentVerifiedAt:new Date().toISOString()})} className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 mr-1">{o.paymentMethod==='Cash on Delivery'?'Mark Collected':'Verify'}</button><button onClick={() => openTransactionEditor(o)} className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300">Manage</button></td>
                  </tr>)}
                  {!orders.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No payment records yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* RETURNS AND REFUNDS */}
        {tab === 'returns' && (
          <div className="space-y-5 max-w-[1600px] mx-auto">
            <div>
              <h1 className="text-2xl font-display font-bold">Returns & Refunds Management</h1>
              <p className="text-xs text-slate-400 mt-1">Record return requests, review reasons, and track refund decisions.</p>
              <p className="text-[11px] text-amber-300 mt-2">Refund statuses are administrative records only; no money is transferred automatically.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Return Requests</div><div className="text-2xl font-bold text-amber-300 mt-1">{orders.filter(o => !['None','Rejected','Completed'].includes(o.returnStatus || 'None')).length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Approved Returns</div><div className="text-2xl font-bold text-cyan-300 mt-1">{orders.filter(o => o.returnStatus === 'Approved').length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Refunded</div><div className="text-2xl font-bold text-emerald-300 mt-1">{orders.filter(o => o.refundStatus === 'Refunded').length}</div></div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400"><tr><th className="p-3">Order / Customer</th><th className="p-3">Order Total</th><th className="p-3">Return Reason</th><th className="p-3">Return Status</th><th className="p-3">Refund Status</th><th className="p-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-800/60">
                  {orders.map(o => <tr key={o.id}>
                    <td className="p-3"><div className="font-mono text-cyan-300">{o.id}</div><div className="mt-1">{o.customerName || 'Customer'}</div></td>
                    <td className="p-3 font-semibold">{formatPeso(o.total || 0)}</td><td className="p-3 text-slate-400 max-w-[220px] truncate">{o.returnReason || 'No reason recorded'}</td>
                    <td className="p-3">{o.returnStatus || 'None'}</td><td className="p-3">{o.refundStatus || 'Not Requested'}</td>
                    <td className="p-3 text-right whitespace-nowrap">
                      {(!o.returnStatus || o.returnStatus==='None') && <button onClick={() => { openTransactionEditor(o); setTransactionForm(v => ({...(v || {}),returnStatus:'Requested'})); }} className="px-2 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 mr-1">Record Return</button>}
                      {o.returnStatus==='Requested' && <><button onClick={() => handleManagementUpdate(o,{returnStatus:'Approved',refundStatus:'Pending'})} className="px-2 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 mr-1">Approve</button><button onClick={() => handleManagementUpdate(o,{returnStatus:'Rejected'})} className="px-2 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 mr-1">Reject</button></>}
                      {o.returnStatus==='Approved' && <button onClick={() => handleManagementUpdate(o,{returnStatus:'Completed',refundStatus:'Refunded',refundAmount:o.refundAmount===''||o.refundAmount==null?o.total:o.refundAmount})} className="px-2 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 mr-1">Record Refund</button>}
                      <button onClick={() => openTransactionEditor(o)} className="px-2 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300">Manage</button>
                    </td>
                  </tr>)}
                  {!orders.length && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No orders are available for return management.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* INVENTORY MANAGEMENT */}
        {tab === 'inventory' && (
          <div className="space-y-5 max-w-[1600px] mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-display font-bold">Inventory Management</h1>
                <p className="text-xs text-slate-400 mt-1">Central stock control across all four organizations.</p>
              </div>
              <button onClick={() => { setOrgFilter('all'); setTab('products'); }} className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold">Manage Products</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Total Units in Stock</div><div className="text-2xl font-display font-bold text-cyan-300 mt-1">{totalStock.toLocaleString()}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Products Tracked</div><div className="text-2xl font-display font-bold mt-1">{products.length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Low-stock Products</div><div className="text-2xl font-display font-bold text-amber-300 mt-1">{products.filter((p) => Number(p.stock || 0) <= Number(p.restockLevel || 0)).length}</div></div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-slate-700/60 text-slate-400"><tr><th className="p-3">Product</th><th className="p-3">Organization</th><th className="p-3">SKU</th><th className="p-3">Stock</th><th className="p-3">Restock Level</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr></thead>
                <tbody className="divide-y divide-slate-800/60">
                  {[...products].sort((a,b) => Number(a.stock || 0) - Number(b.stock || 0)).map((product) => {
                    const low = Number(product.stock || 0) <= Number(product.restockLevel || 0);
                    return <tr key={product.id} className="hover:bg-slate-800/30">
                      <td className="p-3"><div className="font-semibold">{product.name}</div><div className="text-slate-500">{product.brand} {product.model}</div></td>
                      <td className="p-3 text-slate-400">{organizations.find((org) => org.id === product.organizationId)?.shortName || product.organizationId}</td>
                      <td className="p-3 font-mono text-slate-400">{product.sku}</td>
                      <td className={`p-3 font-bold ${low ? 'text-amber-300' : 'text-emerald-300'}`}>{Number(product.stock || 0)}</td>
                      <td className="p-3 text-slate-400">{Number(product.restockLevel || 0)}</td>
                      <td className="p-3"><span className={`px-2 py-1 rounded-full ${low ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'}`}>{low ? 'Low Stock' : 'In Stock'}</span></td>
                      <td className="p-3 text-right"><button onClick={() => openProductForm(product)} className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25"><Edit3 className="w-3.5 h-3.5 inline mr-1" />Adjust</button></td>
                    </tr>;
                  })}
                  {!products.length && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No products found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SALES & REPORTS */}
        {tab === 'reports' && <HistoricalAnalytics />}
        {tab === 'reports' && (
          <div className="space-y-5 max-w-[1600px] mx-auto">
            <div>
              <h1 className="text-2xl font-display font-bold">Sales & Reports</h1>
              <p className="text-xs text-slate-400 mt-1">Business performance overview for the entire E-TechMart store.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Recorded Revenue</div><div className="text-2xl font-display font-bold text-cyan-300 mt-1">{formatPeso(totalRevenue)}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Total Orders</div><div className="text-2xl font-display font-bold mt-1">{orders.length}</div></div>
              <div className="glass-card rounded-2xl p-4"><div className="text-xs text-slate-400">Average Order Value</div><div className="text-2xl font-display font-bold text-indigo-300 mt-1">{formatPeso(avgOrderValue)}</div></div>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-display font-bold text-sm mb-4">Revenue by Organization</h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={orgMetrics}><CartesianGrid strokeDasharray="3 3" stroke="#334155" /><XAxis dataKey="shortName" stroke="#94A3B8" tick={{fontSize:10}} /><YAxis stroke="#94A3B8" tick={{fontSize:10}} /><Tooltip formatter={(value) => formatPeso(value)} contentStyle={{background:'#0F172A',border:'1px solid #334155',borderRadius:12}} /><Bar dataKey="sales" name="Revenue" fill="#22D3EE" radius={[6,6,0,0]} /></BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-5">
                <h2 className="font-display font-bold text-sm mb-4">Order Status Breakdown</h2>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart><Pie data={Object.entries(orders.reduce((acc, order) => { const status = order.status || 'Unknown'; acc[status] = (acc[status] || 0) + 1; return acc; }, {})).map(([name, value]) => ({name, value}))} dataKey="value" nameKey="name" outerRadius={95} label>{Object.keys(orders.reduce((acc, order) => { acc[order.status || 'Unknown'] = true; return acc; }, {})).map((status, index) => <Cell key={status} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip contentStyle={{background:'#0F172A',border:'1px solid #334155',borderRadius:12}} /></PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
            <div className="glass-card rounded-2xl overflow-x-auto">
              <h2 className="font-display font-bold text-sm p-4">Organization Performance</h2>
              <table className="w-full min-w-[600px] text-left text-xs"><thead className="border-y border-slate-700/60 text-slate-400"><tr><th className="p-3">Organization</th><th className="p-3">Products</th><th className="p-3">Orders</th><th className="p-3">Recorded Sales</th><th className="p-3">Low Stock</th></tr></thead><tbody className="divide-y divide-slate-800/60">{orgMetrics.map((org) => <tr key={org.id}><td className="p-3 font-semibold">{org.shortName}</td><td className="p-3">{org.productCount}</td><td className="p-3">{org.orderCount}</td><td className="p-3 text-cyan-300 font-semibold">{formatPeso(org.sales)}</td><td className="p-3">{org.lowStockCount}</td></tr>)}</tbody></table>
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

      {selectedTransaction && transactionForm && (
        <div className="fixed inset-0 z-[60] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveTransaction} className="glass-card rounded-2xl p-6 max-w-4xl w-full space-y-4 my-8">
            <div className="flex items-start justify-between gap-3">
              <div><h2 className="text-xl font-display font-bold">Manage Transaction</h2><p className="text-xs text-cyan-300 font-mono mt-1">{selectedTransaction.id}</p></div>
              <button type="button" onClick={() => { setSelectedTransaction(null); setTransactionForm(null); }} className="p-2 rounded-lg hover:bg-slate-800"><X className="w-4 h-4" /></button>
            </div>
            <div className="rounded-xl bg-slate-900/50 p-3">
              <div className="text-xs font-semibold text-slate-200 mb-2">Purchased items</div>
              {(Array.isArray(selectedTransaction.items) ? selectedTransaction.items : []).map((item, index) => (
                <div key={`${item.productId}-${index}`} className="flex justify-between gap-3 py-1.5 text-xs border-b border-slate-700/40 last:border-0"><span>{item.name} • {item.colorName || 'Default'} × {item.qty}</span><span className="text-slate-300">{formatPeso(Number(item.price || 0) * Number(item.qty || 0))}</span></div>
              ))}
              {!selectedTransaction.items?.length && <p className="text-xs text-slate-500">No item details recorded for this order.</p>}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-xs text-slate-400">Customer name<input required value={transactionForm.customerName} onChange={(e) => setTransactionForm((v) => ({ ...v, customerName: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Contact number<input value={transactionForm.phone} onChange={(e) => setTransactionForm((v) => ({ ...v, phone: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Payment method<select value={transactionForm.paymentMethod} onChange={(e) => setTransactionForm((v) => ({ ...v, paymentMethod: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"><option>GCash</option><option>Cash on Delivery</option><option>Bank Transfer</option><option>Credit/Debit Card</option></select></label>
              <label className="text-xs text-slate-400">Order total (₱)<input required min="0" step="0.01" type="number" value={transactionForm.total} onChange={(e) => setTransactionForm((v) => ({ ...v, total: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Delivery address<textarea rows="2" value={transactionForm.address} onChange={(e) => setTransactionForm((v) => ({ ...v, address: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Payment status<select value={transactionForm.paymentStatus} onChange={(e) => setTransactionForm(v => ({...v,paymentStatus:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{['Pending Verification','Verified','Pending Collection','Collected','Failed','Disputed'].map(v=><option key={v}>{v}</option>)}</select></label>
              <label className="text-xs text-slate-400">Payment reference<input value={transactionForm.paymentReference} onChange={e=>setTransactionForm(v=>({...v,paymentReference:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Payment proof URL<input type="url" value={transactionForm.paymentProofUrl} onChange={e=>setTransactionForm(v=>({...v,paymentProofUrl:e.target.value}))} placeholder="https://..." className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Payment notes<textarea rows="2" value={transactionForm.paymentNotes} onChange={e=>setTransactionForm(v=>({...v,paymentNotes:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Fulfillment status<select value={transactionForm.fulfillmentStatus} onChange={e=>setTransactionForm(v=>({...v,fulfillmentStatus:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{['Unfulfilled','Processing','Packed','Shipped','Delivered','Cancelled'].map(v=><option key={v}>{v}</option>)}</select></label>
              <label className="text-xs text-slate-400">Courier<input value={transactionForm.courier} onChange={e=>setTransactionForm(v=>({...v,courier:e.target.value}))} placeholder="e.g. J&T Express" className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Tracking number<input value={transactionForm.trackingNumber} onChange={e=>setTransactionForm(v=>({...v,trackingNumber:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Return status<select value={transactionForm.returnStatus} onChange={e=>setTransactionForm(v=>({...v,returnStatus:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{['None','Requested','Approved','Rejected','Completed'].map(v=><option key={v}>{v}</option>)}</select></label>
              <label className="text-xs text-slate-400">Refund status<select value={transactionForm.refundStatus} onChange={e=>setTransactionForm(v=>({...v,refundStatus:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{['Not Requested','Pending','Processing','Refunded','Rejected'].map(v=><option key={v}>{v}</option>)}</select></label>
              <label className="text-xs text-slate-400 md:col-span-2">Return reason<textarea rows="2" value={transactionForm.returnReason} onChange={e=>setTransactionForm(v=>({...v,returnReason:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Return resolution<textarea rows="2" value={transactionForm.returnResolution} onChange={e=>setTransactionForm(v=>({...v,returnResolution:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Refund amount (₱)<input type="number" min="0" step="0.01" value={transactionForm.refundAmount} onChange={e=>setTransactionForm(v=>({...v,refundAmount:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Refund reference<input value={transactionForm.refundReference} onChange={e=>setTransactionForm(v=>({...v,refundReference:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Admin notes<textarea rows="2" value={transactionForm.adminNotes} onChange={e=>setTransactionForm(v=>({...v,adminNotes:e.target.value}))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400 md:col-span-2">Transaction status<select value={transactionForm.status} onChange={(e) => setTransactionForm((v) => ({ ...v, status: e.target.value }))} className="mt-1 w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{['Pending Approval', 'Approved', 'Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'].map((status) => <option key={status}>{status}</option>)}</select></label>
            </div>
            {transactionError && <p className="text-xs text-rose-300">{transactionError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setSelectedTransaction(null); setTransactionForm(null); }} className="px-4 py-2 rounded-xl bg-slate-800 text-xs">Cancel</button>
              <button disabled={transactionSaving} type="submit" className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs disabled:opacity-50">{transactionSaving ? 'Saving...' : 'Save Transaction'}</button>
            </div>
          </form>
        </div>
      )}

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
