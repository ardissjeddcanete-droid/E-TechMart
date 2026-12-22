import {trackingStatus,trackingSteps} from '../utils/fulfillment';
import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  ShoppingCart,
  Heart,
  Package,
  User,
  LogOut,
  Sun,
  Moon,
  Star,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Truck,
  ShieldCheck,
  Tag,
  Trash2,
  Plus,
  Minus,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp, formatPeso } from '../context/AppContext';
import { CategoryDropdown } from '../components/CategoryDropdown';
import { sortProductsCanonical } from '../utils/ordering';
import {
  ETechMartLogo,
  WaterfallBackground,
  RippleButton,
  ProductVisual,
  cascadeContainer,
  cascadeItem,
} from '../components/WaterfallUI';

export function CustomerPortal() {
  const {
    theme,
    toggleTheme,
    currentUser,
    logout,
    organizations,
    products,
    orders,
    promotions,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    cartSplash,
    wishlist,
    toggleWishlist,
    placeOrder,
    updateOrderStatus,
    refreshTracking,
  } = useApp();

  const [view, setView] = useState('home'); // 'home' | 'details' | 'cart' | 'checkout' | 'confirmation' | 'orders' | 'wishlist' | 'profile'
  const [selectedOrg, setSelectedOrg] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedColor, setSelectedColor] = useState('All');
  const [maxPrice, setMaxPrice] = useState(120000);
  const [sortBy, setSortBy] = useState('default');
  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 12;
  const [activeProduct, setActiveProduct] = useState(null);
  const [detailVariant, setDetailVariant] = useState(null);
  const [detailQty, setDetailQty] = useState(1);
  const [lockedVariants, setLockedVariants] = useState({});
  const [hoveredVariants, setHoveredVariants] = useState({});

  // Cart & Checkout
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [checkoutForm, setCheckoutForm] = useState({
    name: currentUser?.name || 'Juan Dela Cruz',
    phone: currentUser?.phone || '+63 917 555 0101',
    address: currentUser?.address || '248 Katipunan Ave, Quezon City, Metro Manila',
    paymentMethod: 'GCash',
  });
  const [confirmedOrders, setConfirmedOrders] = useState([]);
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const activeProducts = useMemo(
    () => (Array.isArray(products) ? products : []).filter((p) => p && String(p.status || 'Active').toLowerCase() === 'active'),
    [products]
  );

  const categories = useMemo(() => {
    const base =
      selectedOrg === 'all'
        ? activeProducts
        : activeProducts.filter((p) => p.organizationId === selectedOrg);
    return ['All', ...new Set(base.map((p) => String(p.category || 'Uncategorized')))];
  }, [activeProducts, selectedOrg]);

  const brands = useMemo(() => {
    const base = activeProducts
      .filter((p) => (selectedOrg === 'all' ? true : p.organizationId === selectedOrg))
      .filter((p) => (selectedCategory === 'All' ? true : p.category === selectedCategory));
    return ['All', ...new Set(base.map((p) => String(p.brand || 'Other')))];
  }, [activeProducts, selectedOrg, selectedCategory]);

  const availableColors = useMemo(() => {
    const base = activeProducts
      .filter((p) => (selectedOrg === 'all' ? true : p.organizationId === selectedOrg))
      .filter((p) => (selectedCategory === 'All' ? true : p.category === selectedCategory))
      .filter((p) => (selectedBrand === 'All' ? true : p.brand === selectedBrand));
    const colorSet = new Set();
    base.forEach((p) => (Array.isArray(p.variants) ? p.variants : []).forEach((v) => { if (v?.colorName) colorSet.add(v.colorName); }));
    return ['All', ...colorSet];
  }, [activeProducts, selectedOrg, selectedCategory, selectedBrand]);

  const clearFilters = () => {
    setSelectedOrg('all');
    setSearch('');
    setSelectedCategory('All');
    setSelectedBrand('All');
    setSelectedColor('All');
    setMaxPrice(120000);
    setSortBy('default');
  };

  const filteredProducts = useMemo(() => {
    const filtered = activeProducts
      .filter((p) => (selectedOrg === 'all' ? true : p.organizationId === selectedOrg))
      .filter((p) => (selectedCategory === 'All' ? true : p.category === selectedCategory))
      .filter((p) => (selectedBrand === 'All' ? true : p.brand === selectedBrand))
      .filter((p) =>
        selectedColor === 'All'
          ? true
          : (Array.isArray(p.variants) ? p.variants : []).some((v) => v?.colorName === selectedColor)
      )
      .filter((p) => p.price <= maxPrice)
      .filter(
        (p) =>
          String(p.name || '').toLowerCase().includes(search.toLowerCase()) ||
          String(p.brand || '').toLowerCase().includes(search.toLowerCase()) ||
          String(p.category || '').toLowerCase().includes(search.toLowerCase())
      );

    if (sortBy === 'default') return sortProductsCanonical(filtered);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'rating') return b.rating - a.rating;
      return b.sold - a.sold;
    });
  }, [activeProducts, selectedOrg, selectedCategory, selectedBrand, selectedColor, maxPrice, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / productsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safeCurrentPage - 1) * productsPerPage;
    return filteredProducts.slice(start, start + productsPerPage);
  }, [filteredProducts, safeCurrentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedOrg, search, selectedCategory, selectedBrand, selectedColor, maxPrice, sortBy]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const safeCart = Array.isArray(cart) ? cart : [];
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safePromotions = Array.isArray(promotions) ? promotions : [];
  const safeOrganizations = Array.isArray(organizations) ? organizations : [];

  const cartSubtotal = safeCart.reduce((sum, item) => sum + item.product.price * item.qty, 0);
  const discountAmount = appliedPromo
    ? appliedPromo.type === 'Percent'
      ? Math.round((cartSubtotal * appliedPromo.discount) / 100)
      : appliedPromo.discount
    : 0;
  const cartTotal = Math.max(0, cartSubtotal - discountAmount);
  const cartCount = safeCart.reduce((sum, i) => sum + i.qty, 0);

  const myOrders = safeOrders.filter(
    (o) => o.customerName === currentUser?.name || o.customerId === currentUser?.id
  );

  const openDetails = (product, initialVariant = null) => {
    setActiveProduct(product);
    setDetailVariant(initialVariant || product.variants?.[0] || null);
    setDetailQty(1);
    setView('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBuyNow = (product, qty = 1, variant = null) => {
    addToCart(product, qty, variant);
    setView('cart');
  };

  const handleApplyPromo = () => {
    setPromoError('');
    const found = safePromotions.find(
      (pr) => pr.code.toUpperCase() === promoInput.trim().toUpperCase() && pr.status === 'Active'
    );
    if (!found) {
      setPromoError('Invalid or expired promo code.');
      setAppliedPromo(null);
      return;
    }
    if (cartSubtotal < found.minSpend) {
      setPromoError(`Minimum spend of ${formatPeso(found.minSpend)} required.`);
      return;
    }
    setAppliedPromo(found);
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setCheckoutSaving(true);
    setCheckoutError('');
    try {
      const created = await placeOrder({
        customerName: checkoutForm.name,
        address: checkoutForm.address,
        phone: checkoutForm.phone,
        paymentMethod: checkoutForm.paymentMethod,
        discount: discountAmount,
      });
      if (created?.length) {
        setConfirmedOrders(created);
        setAppliedPromo(null);
        setPromoInput('');
        setView('confirmation');
      }
    } catch (error) {
      setCheckoutError(error.message || 'Your order could not be submitted. Please try again.');
    } finally {
      setCheckoutSaving(false);
    }
  };

  const [trackingMessage, setTrackingMessage] = useState('');
  const showOrders = async () => {
    setView('orders');
    setTrackingMessage('Refreshing tracking…');
    try {
      await refreshTracking();
      setTrackingMessage('');
    } catch {
      setTrackingMessage('Unable to refresh tracking. Showing the last saved status.');
    }
  };

  return (
    <div className="app-shell min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 glass-card border-b border-cyan-500/15">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <button onClick={() => setView('home')} className="text-left">
            <ETechMartLogo size="sm" animated={false} />
          </button>

          <div className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => { setSelectedOrg('all'); setView('home'); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                view === 'home' && selectedOrg === 'all'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Gadgets
            </button>
            {safeOrganizations.map((org) => (
              <button
                key={org.id}
                onClick={() => {
                  setSelectedOrg(org.id);
                  setSelectedCategory('All');
                  setSelectedBrand('All');
                  setView('home');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  view === 'home' && selectedOrg === org.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {org.shortName}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setView('wishlist')}
              className="relative p-2 rounded-xl hover:bg-slate-800/60 transition"
              title="Wishlist"
            >
              <Heart className={`w-5 h-5 ${wishlist.length ? 'text-rose-400 fill-rose-400/30' : 'text-slate-300'}`} />
            </button>
            <button
              onClick={showOrders}
              className="p-2 rounded-xl hover:bg-slate-800/60 transition"
              title="My Orders"
            >
              <Package className="w-5 h-5 text-slate-300" />
            </button>
            <button
              onClick={() => setView('cart')}
              className="relative p-2 rounded-xl hover:bg-slate-800/60 transition"
              title="Cart"
            >
              <motion.div animate={cartSplash ? { scale: [1, 1.35, 1] } : undefined}>
                <ShoppingCart className="w-5 h-5 text-cyan-300" />
              </motion.div>
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-cyan-500 text-slate-950 text-[11px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setView('profile')}
              className="p-2 rounded-xl hover:bg-slate-800/60 transition"
              title="Profile"
            >
              <User className="w-5 h-5 text-slate-300" />
            </button>
            <button onClick={toggleTheme} className="p-2 rounded-xl hover:bg-slate-800/60 transition">
              {theme === 'dark' ? <Sun className="w-5 h-5 text-cyan-300" /> : <Moon className="w-5 h-5 text-slate-700" />}
            </button>
            <button
              onClick={logout}
              className="p-2 rounded-xl hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          {/* SHOPPING HOME */}
          {view === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              {/* Hero Banner with WaterfallBackground */}
              <div className="relative rounded-2xl glass-card p-6 md:p-10 overflow-hidden">
                <WaterfallBackground />
                <div className="relative z-10 max-w-2xl">
                  <h1 className="text-3xl md:text-4xl font-display font-bold leading-tight">
                    All-Gadgets Marketplace Across Four Specialized Tech Orgs
                  </h1>
                  <p className="mt-2 text-sm text-slate-300">
                    Shop smartphones, laptops, accessories, and home electronics with live inventory synced to our central DW/BI platform.
                  </p>
                </div>
              </div>

              {/* Mobile Org Tabs */}
              <div className="flex md:hidden gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setSelectedOrg('all')}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium ${
                    selectedOrg === 'all' ? 'bg-cyan-500 text-slate-950' : 'glass-card text-slate-300'
                  }`}
                >
                  All Gadgets
                </button>
                {organizations.map((org) => (
                  <button
                    key={org.id}
                    onClick={() => setSelectedOrg(org.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium ${
                      selectedOrg === org.id ? 'bg-cyan-500 text-slate-950' : 'glass-card text-slate-300'
                    }`}
                  >
                    {org.shortName}
                  </button>
                ))}
              </div>

              {/* Search & Filters */}
              <div className="relative z-30 glass-card rounded-2xl p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                  <div className="md:col-span-2 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search gadgets, brands, or categories..."
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900/50 border border-slate-700/60 text-sm outline-none focus:border-cyan-400"
                    />
                  </div>
                  <CategoryDropdown
                    value={selectedCategory}
                    onChange={(cat) => {
                      setSelectedCategory(cat);
                      setSelectedBrand('All');
                      setSelectedColor('All');
                    }}
                    selectedOrg={selectedOrg}
                    products={activeProducts}
                  />
                  <select
                    value={selectedBrand}
                    onChange={(e) => {
                      setSelectedBrand(e.target.value);
                      setSelectedColor('All');
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-700/70 text-sm outline-none focus:border-cyan-400"
                  >
                    {brands.map((b) => (
                      <option key={b} value={b} className="bg-slate-900 text-slate-100">
                        {b === 'All' ? 'All Brands' : b}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedColor}
                    onChange={(e) => setSelectedColor(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-700/70 text-sm outline-none focus:border-cyan-400"
                  >
                    {availableColors.map((c) => (
                      <option key={c} value={c} className="bg-slate-900 text-slate-100">
                        {c === 'All' ? 'All Colors' : c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-700/70 text-sm outline-none focus:border-cyan-400"
                  >
                    <option value="default" className="bg-slate-900 text-slate-100">Sort: Default Order</option>
                    <option value="popular" className="bg-slate-900 text-slate-100">Best Sellers</option>
                    <option value="price_asc" className="bg-slate-900 text-slate-100">Price: Low to High</option>
                    <option value="price_desc" className="bg-slate-900 text-slate-100">Price: High to Low</option>
                    <option value="rating" className="bg-slate-900 text-slate-100">Highest Rated</option>
                  </select>
                </div>

                {/* Dedicated Price Slider Row */}
                <div className="pt-2 border-t border-slate-700/40 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
                  <div className="flex items-center gap-3 flex-1 min-w-[240px]">
                    <span className="shrink-0">₱0</span>
                    <input
                      type="range"
                      min="2000"
                      max="120000"
                      step="1000"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(Number(e.target.value))}
                      className="w-full max-w-xs accent-cyan-400"
                    />
                    <span className="shrink-0 font-semibold text-cyan-300">Max: {formatPeso(maxPrice)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span>
                      Showing <strong className="text-slate-200">{filteredProducts.length ? (safeCurrentPage - 1) * productsPerPage + 1 : 0}–{Math.min(safeCurrentPage * productsPerPage, filteredProducts.length)}</strong> of <strong className="text-slate-200">{filteredProducts.length}</strong> products
                    </span>
                    {(selectedOrg !== 'all' || selectedCategory !== 'All' || selectedBrand !== 'All' || selectedColor !== 'All' || search || maxPrice < 120000) && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 font-medium transition"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                </div>

                {/* Removable Filter Chips */}
                {(selectedCategory !== 'All' || selectedBrand !== 'All' || selectedColor !== 'All' || search) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedCategory !== 'All' && (
                      <button
                        onClick={() => setSelectedCategory('All')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs"
                      >
                        {selectedCategory} <X className="w-3 h-3" />
                      </button>
                    )}
                    {selectedBrand !== 'All' && (
                      <button
                        onClick={() => setSelectedBrand('All')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs"
                      >
                        {selectedBrand} <X className="w-3 h-3" />
                      </button>
                    )}
                    {selectedColor !== 'All' && (
                      <button
                        onClick={() => setSelectedColor('All')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs"
                      >
                        Color: {selectedColor} <X className="w-3 h-3" />
                      </button>
                    )}
                    {search && (
                      <button
                        onClick={() => setSearch('')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs"
                      >
                        &ldquo;{search}&rdquo; <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Product Grid or Friendly Empty State */}
              {filteredProducts.length === 0 ? (
                <div className="glass-card rounded-2xl p-12 text-center space-y-3">
                  <p className="text-slate-300 font-medium">No products match your current filters.</p>
                  <button
                    onClick={clearFilters}
                    className="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
              <>
              <motion.div
                variants={cascadeContainer}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
              >
                {paginatedProducts.map((p) => {
                  const isWished = wishlist.includes(p.id);
                  const productVariants = Array.isArray(p.variants) ? p.variants.filter(Boolean) : [];
                  const activeVariant =
                    hoveredVariants[p.id] ||
                    lockedVariants[p.id] ||
                    (selectedColor !== 'All' && productVariants.find((v) => v?.colorName === selectedColor)) ||
                    productVariants[0] ||
                    null;
                  const variantStock = activeVariant?.stock ?? p.stock;

                  return (
                    <motion.div
                      key={p.id}
                      variants={cascadeItem}
                      className="glass-card rounded-2xl p-4 flex flex-col justify-between hover:border-cyan-400/50 transition group"
                    >
                      <div>
                        <div className="relative cursor-pointer" onClick={() => openDetails(p, activeVariant)}>
                          <ProductVisual
                            organizationId={p.organizationId}
                            category={p.category}
                            name={p.brand}
                            variant={activeVariant}
                            className="h-40"
                          />
                          {p.isNew && (
                            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-bold">
                              NEW
                            </span>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleWishlist(p.id); }}
                            className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-slate-900/70 hover:bg-slate-800"
                            aria-label="Toggle wishlist"
                          >
                            <Heart className={`w-4 h-4 ${isWished ? 'text-rose-400 fill-rose-400' : 'text-slate-300'}`} />
                          </button>
                        </div>

                        {/* 3 Color Swatches */}
                        {productVariants.length > 0 && (
                          <div className="mt-2.5 flex items-center gap-2">
                            {productVariants.map((v, variantIndex) => {
                              const isSelected = activeVariant?.sku === v.sku;
                              return (
                                <button
                                  key={v.sku || `${p.id}-variant-${variantIndex}`}
                                  type="button"
                                  aria-label={v.colorName}
                                  title={v.colorName}
                                  onMouseEnter={() => setHoveredVariants((prev) => ({ ...prev, [p.id]: v }))}
                                  onMouseLeave={() => setHoveredVariants((prev) => ({ ...prev, [p.id]: null }))}
                                  onClick={() => setLockedVariants((prev) => ({ ...prev, [p.id]: v }))}
                                  className={`w-5 h-5 rounded-full border transition focus:outline-none focus:ring-2 focus:ring-cyan-400 ${
                                    isSelected ? 'ring-2 ring-cyan-400 ring-offset-2 ring-offset-slate-900 scale-110' : 'border-white/30 opacity-80 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: v.hex || '#64748b' }}
                                />
                              );
                            })}
                            <span className="text-[11px] text-slate-400 truncate ml-1">
                              {activeVariant?.colorName}
                            </span>
                          </div>
                        )}

                        <div className="mt-2.5">
                          <div className="text-[11px] text-cyan-400 font-medium">{p.brand}</div>
                          <h3
                            onClick={() => openDetails(p, activeVariant)}
                            className="font-semibold text-sm mt-0.5 line-clamp-2 cursor-pointer group-hover:text-cyan-300 transition"
                          >
                            {p.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-400">
                            <span className="flex items-center gap-1 text-amber-400">
                              <Star className="w-3.5 h-3.5 fill-amber-400" /> {p.rating}
                            </span>
                            <span>•</span>
                            <span className={variantStock === 0 ? 'text-rose-400 font-medium' : ''}>
                              {variantStock > 0 ? `${variantStock} in stock` : 'Out of stock'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-700/40">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-display font-bold text-cyan-300">
                            {formatPeso(p.price)}
                          </span>
                          {p.originalPrice && (
                            <>
                              <span className="text-xs text-slate-500 line-through">
                                {formatPeso(p.originalPrice)}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                                -{p.discountPct}%
                              </span>
                            </>
                          )}
                        </div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <RippleButton
                            disabled={variantStock === 0}
                            onClick={() => addToCart(p, 1, activeVariant)}
                            className="py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-xs font-medium border border-slate-600/50 disabled:opacity-40"
                          >
                            Add to Cart
                          </RippleButton>
                          <RippleButton
                            disabled={variantStock === 0}
                            onClick={() => handleBuyNow(p, 1, activeVariant)}
                            className="py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-xs font-semibold disabled:opacity-40"
                          >
                            Buy Now
                          </RippleButton>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2" aria-label="Product pagination">
                  <p className="text-xs text-slate-400">
                    Page <span className="font-semibold text-slate-200">{safeCurrentPage}</span> of <span className="font-semibold text-slate-200">{totalPages}</span>
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                      disabled={safeCurrentPage === 1}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-700/70 text-xs font-medium text-slate-300 hover:border-cyan-400/60 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </button>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        aria-current={safeCurrentPage === page ? 'page' : undefined}
                        className={`min-w-9 h-9 px-2 rounded-lg text-xs font-semibold border transition ${
                          safeCurrentPage === page
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'border-slate-700/70 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-300'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                      disabled={safeCurrentPage === totalPages}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-700/70 text-xs font-medium text-slate-300 hover:border-cyan-400/60 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed"
                      aria-label="Next page"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
              )}
            </motion.div>
          )}

          {/* PRODUCT DETAILS */}
          {view === 'details' && activeProduct && (() => {
            const detailVariants = Array.isArray(activeProduct.variants) ? activeProduct.variants.filter(Boolean) : [];
            const currentVariant = detailVariant || detailVariants[0] || null;
            const currentStock = currentVariant?.stock ?? activeProduct.stock;
            const orgAccent = (Array.isArray(organizations) ? organizations : []).find((o) => o?.id === activeProduct.organizationId)?.hex || '#22D3EE';

            return (
            <motion.div
              key="details"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              <button
                onClick={() => setView('home')}
                className="inline-flex items-center gap-2 text-sm text-cyan-400 hover:underline"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Shop
              </button>

              <div className="glass-card rounded-2xl p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-5 space-y-3">
                  <ProductVisual
                    organizationId={activeProduct.organizationId}
                    category={activeProduct.category}
                    name={activeProduct.name}
                    variant={currentVariant}
                    className="h-80"
                  />
                  {/* Thumbnail gallery synced to selected color */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {(activeProduct.variants || []).map((v) => (
                      <button
                        key={v.sku}
                        type="button"
                        onClick={() => { setDetailVariant(v); setDetailQty(1); }}
                        className={`rounded-xl overflow-hidden border transition ${
                          currentVariant?.sku === v.sku ? 'border-cyan-400 ring-2 ring-cyan-400/40' : 'border-slate-700/60 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <ProductVisual
                          organizationId={activeProduct.organizationId}
                          category={activeProduct.category}
                          name={v.colorName}
                          variant={v}
                          className="h-20"
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lg:col-span-7 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                      {activeProduct.brand} • SKU: {currentVariant?.sku || activeProduct.sku}
                    </span>
                    <h1 className="mt-1 text-2xl md:text-3xl font-display font-bold">{activeProduct.name}</h1>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-400">
                      <span className="flex items-center gap-1 text-amber-400">
                        <Star className="w-4 h-4 fill-amber-400" /> {activeProduct.rating} ({activeProduct.reviews} reviews)
                      </span>
                      <span>
                        Stock:{' '}
                        <strong className={currentStock === 0 ? 'text-rose-400' : 'text-cyan-300'}>
                          {currentStock > 0 ? `${currentStock} in stock` : 'Out of stock'}
                        </strong>
                      </span>
                      {currentStock > 0 && currentStock <= 3 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-semibold animate-pulse">
                          Last {currentStock} left!
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex items-baseline gap-3">
                      <span className="text-3xl font-display font-bold text-cyan-300">
                        {formatPeso(activeProduct.price)}
                      </span>
                      {activeProduct.originalPrice && (
                        <span className="text-sm text-slate-500 line-through">
                          {formatPeso(activeProduct.originalPrice)}
                        </span>
                      )}
                    </div>

                    {/* Color Swatch Selector */}
                    {activeProduct.variants?.length > 0 && (
                      <div className="mt-5 p-4 rounded-xl bg-slate-900/50 border border-slate-700/60 space-y-2.5">
                        <div className="text-xs font-semibold text-slate-200">
                          Color: <span className="text-cyan-300">{currentVariant?.colorName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          {detailVariants.map((v) => {
                            const selected = currentVariant?.sku === v.sku;
                            return (
                              <button
                                key={v.sku}
                                type="button"
                                aria-label={v.colorName}
                                onClick={() => { setDetailVariant(v); setDetailQty(1); }}
                                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border transition focus:outline-none focus:ring-2 focus:ring-cyan-400"
                                style={{
                                  borderColor: selected ? orgAccent : 'rgba(71,85,105,0.6)',
                                  boxShadow: selected ? `0 0 12px ${orgAccent}55` : 'none',
                                }}
                              >
                                <span
                                  className="w-4 h-4 rounded-full border border-white/40"
                                  style={{ backgroundColor: v.hex }}
                                />
                                <span className="text-xs font-medium">{v.colorName}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <p className="mt-4 text-sm text-slate-300 leading-relaxed">{activeProduct.description}</p>

                    {activeProduct.compatibility && (
                      <div className="mt-4 p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 text-xs text-teal-300">
                        <strong>Compatibility:</strong> {activeProduct.compatibility}
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      {Object.entries(activeProduct.specs || {}).map(([k, v]) => (
                        <div key={k} className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-700/50 text-xs">
                          <div className="text-slate-400">{k}</div>
                          <div className="font-semibold mt-0.5">{v}</div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-400">
                      <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-cyan-400" /> {activeProduct.warranty}</span>
                      <span className="flex items-center gap-1.5"><Truck className="w-4 h-4 text-cyan-400" /> Est. Delivery: 2–4 Business Days</span>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-700/50 flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-700 rounded-xl px-2 py-1">
                      <button onClick={() => setDetailQty((q) => Math.max(1, q - 1))} className="p-1"><Minus className="w-4 h-4" /></button>
                      <span className="w-8 text-center text-sm font-semibold">{detailQty}</span>
                      <button onClick={() => setDetailQty((q) => Math.min(Math.max(1, currentStock), q + 1))} className="p-1"><Plus className="w-4 h-4" /></button>
                    </div>
                    <RippleButton
                      disabled={currentStock === 0}
                      onClick={() => addToCart(activeProduct, detailQty, currentVariant)}
                      className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sm font-semibold disabled:opacity-40"
                    >
                      {currentStock === 0 ? 'Out of stock' : 'Add to Cart'}
                    </RippleButton>
                    <RippleButton
                      disabled={currentStock === 0}
                      onClick={() => handleBuyNow(activeProduct, detailQty, currentVariant)}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white text-sm font-semibold disabled:opacity-40"
                    >
                      Buy Now
                    </RippleButton>
                  </div>
                </div>
              </div>

              {/* Other [Brand] models */}
              {(() => {
                const otherModels = activeProducts
                  .filter(
                    (p) =>
                      p.brand === activeProduct.brand &&
                      p.category === activeProduct.category &&
                      p.id !== activeProduct.id
                  )
                  .slice(0, 4);
                if (otherModels.length === 0) return null;
                return (
                  <div className="space-y-3">
                    <h2 className="text-lg font-display font-bold">
                      Other {activeProduct.brand} models
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {otherModels.map((m) => (
                        <div
                          key={m.id}
                          onClick={() => openDetails(m)}
                          className="glass-card rounded-2xl p-3.5 cursor-pointer hover:border-cyan-400/50 transition space-y-2"
                        >
                          <ProductVisual organizationId={m.organizationId} category={m.category} name={m.name} variant={m.variants?.[0]} className="h-28" />
                          <div className="text-xs font-semibold line-clamp-1">{m.name}</div>
                          <div className="text-sm font-bold text-cyan-300">{formatPeso(m.price)}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </motion.div>
            );
          })()}

          {/* SHOPPING CART */}
          {view === 'cart' && (
            <motion.div key="cart" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-display font-bold">Shopping Cart</h1>
                <button onClick={() => setView('home')} className="text-sm text-cyan-400 hover:underline">Continue Shopping</button>
              </div>

              {cart.length === 0 ? (
                <div className="glass-card rounded-2xl p-10 text-center">
                  <ShoppingCart className="w-12 h-12 text-slate-500 mx-auto" />
                  <p className="mt-3 text-slate-400">Your cart is empty.</p>
                  <RippleButton onClick={() => setView('home')} className="mt-4 px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm">
                    Browse Gadgets
                  </RippleButton>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-8 space-y-3">
                    {cart.map(({ product, variant, qty }) => {
                      const vSku = variant?.sku || product.sku;
                      return (
                      <div key={`${product.id}-${vSku}`} className="glass-card rounded-2xl p-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <ProductVisual
                            organizationId={product.organizationId}
                            category={product.category}
                            name={product.brand}
                            variant={variant}
                            className="w-20 h-20 shrink-0"
                          />
                          <div>
                            <h3 className="font-semibold text-sm">
                              {product.name}{variant?.colorName ? `, Color: ${variant.colorName}` : ''}
                            </h3>
                            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                              {variant?.hex && (
                                <span className="w-2.5 h-2.5 rounded-full border border-white/40 inline-block" style={{ backgroundColor: variant.hex }} />
                              )}
                              {formatPeso(product.price)} each • SKU: {vSku}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-700 rounded-xl px-2 py-1">
                            <button onClick={() => updateCartQty(product.id, vSku, qty - 1)} className="p-1"><Minus className="w-3.5 h-3.5" /></button>
                            <span className="w-6 text-center text-sm">{qty}</span>
                            <button onClick={() => updateCartQty(product.id, vSku, qty + 1)} className="p-1"><Plus className="w-3.5 h-3.5" /></button>
                          </div>
                          <div className="w-24 text-right font-semibold text-cyan-300 text-sm">
                            {formatPeso(product.price * qty)}
                          </div>
                          <button onClick={() => removeFromCart(product.id, vSku)} className="text-rose-400 hover:text-rose-300">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-4 glass-card rounded-2xl p-5 h-fit space-y-4">
                    <h2 className="font-display font-bold text-lg">Order Summary</h2>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Promo code (e.g. TECHDROP500)"
                        className="flex-1 px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-xs outline-none"
                      />
                      <button onClick={handleApplyPromo} className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-semibold border border-slate-600">
                        Apply
                      </button>
                    </div>
                    {promoError && <p className="text-xs text-rose-400">{promoError}</p>}
                    {appliedPromo && (
                      <p className="text-xs text-teal-400 flex items-center gap-1">
                        <Tag className="w-3.5 h-3.5" /> Applied {appliedPromo.code} (-{formatPeso(discountAmount)})
                      </p>
                    )}

                    <div className="space-y-2 text-sm border-t border-slate-700/50 pt-3">
                      <div className="flex justify-between text-slate-400"><span>Subtotal</span><span>{formatPeso(cartSubtotal)}</span></div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-teal-400"><span>Discount</span><span>-{formatPeso(discountAmount)}</span></div>
                      )}
                      <div className="flex justify-between font-bold text-base pt-2 border-t border-slate-700/50">
                        <span>Total</span><span className="text-cyan-300">{formatPeso(cartTotal)}</span>
                      </div>
                    </div>

                    <RippleButton
                      onClick={() => setView('checkout')}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-semibold text-sm"
                    >
                      Proceed to Checkout
                    </RippleButton>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* CHECKOUT */}
          {view === 'checkout' && (
            <motion.div key="checkout" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto space-y-6">
              <button onClick={() => setView('cart')} className="inline-flex items-center gap-2 text-sm text-cyan-400 hover:underline">
                <ArrowLeft className="w-4 h-4" /> Back to Cart
              </button>
              <form onSubmit={handlePlaceOrder} className="glass-card rounded-2xl p-6 space-y-4">
                <h1 className="text-2xl font-display font-bold">Checkout</h1>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Full Name</label>
                    <input
                      required
                      value={checkoutForm.name}
                      onChange={(e) => setCheckoutForm({ ...checkoutForm, name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Contact Number</label>
                    <input
                      required
                      value={checkoutForm.phone}
                      onChange={(e) => setCheckoutForm({ ...checkoutForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Delivery Address</label>
                  <input
                    required
                    value={checkoutForm.address}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, address: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900/50 border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-2">Payment Method</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    {['GCash', 'Cash on Delivery', 'Credit/Debit Card', 'Bank Transfer'].map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => setCheckoutForm({ ...checkoutForm, paymentMethod: m })}
                        className={`p-2.5 rounded-xl text-xs font-medium border transition ${
                          checkoutForm.paymentMethod === m
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                            : 'bg-slate-900/40 border-slate-700 text-slate-400'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-4 border-t border-slate-700/50 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-400">Total Amount</div>
                    <div className="text-2xl font-display font-bold text-cyan-300">{formatPeso(cartTotal)}</div>
                  </div>
                  {checkoutError && <p className="text-xs text-rose-300" role="alert">{checkoutError}</p>}
                  <RippleButton type="submit" disabled={checkoutSaving} className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-semibold disabled:opacity-50">
                    {checkoutSaving ? 'Submitting Order...' : 'Place Order'}
                  </RippleButton>
                </div>
              </form>
            </motion.div>
          )}

          {/* ORDER CONFIRMATION */}
          {view === 'confirmation' && (
            <motion.div key="confirmation" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="max-w-xl mx-auto glass-card rounded-2xl p-8 text-center space-y-4">
              <CheckCircle2 className="w-16 h-16 text-cyan-400 mx-auto" />
              <h1 className="text-2xl font-display font-bold">Order Confirmed!</h1>
              <p className="text-sm text-slate-400">
                Thank you for shopping at E-TechMart. Your order has been synced to the organization dashboard(s).
              </p>
              <div className="space-y-2 text-left">
                {confirmedOrders.map((o) => (
                  <div key={o.id} className="p-3 rounded-xl bg-slate-900/50 border border-slate-700/60 text-xs flex justify-between">
                    <div>
                      <div className="font-bold text-cyan-300">{o.id}</div>
                      <div className="text-slate-400">{o.paymentMethod} • Est. Delivery: 2–4 Days</div>
                    </div>
                    <div className="font-bold">{formatPeso(o.total)}</div>
                  </div>
                ))}
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <RippleButton onClick={showOrders} className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm">
                  Track Orders
                </RippleButton>
                <button onClick={() => setView('home')} className="px-5 py-2.5 rounded-xl glass-card text-sm">
                  Back to Shop
                </button>
              </div>
            </motion.div>
          )}

          {/* CUSTOMER ORDERS */}
          {view === 'orders' && (
            <motion.div key="orders" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <h1 className="text-2xl font-display font-bold">My Orders</h1>
              <button onClick={showOrders} className="text-sm text-cyan-400">Refresh tracking</button>
              <span role="status" className="ml-2 text-xs">{trackingMessage}</span>
              <div className="space-y-4">
                {myOrders.map((o) => {
                  const stage = trackingStatus(o);
                  const stepIdx = trackingSteps.indexOf(stage);
                  const pct = ((stepIdx + 1) / trackingSteps.length) * 100;
                  return (
                    <div key={o.id} className="glass-card rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-cyan-300">{o.id}</span>
                          <span className="ml-3 text-xs text-slate-400">{o.date} • {o.paymentMethod}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold">{formatPeso(o.total)}</span>
                          {o.status === 'Placed' && (
                            <button
                              onClick={() => updateOrderStatus(o.id, 'Cancelled')}
                              className="text-xs text-rose-400 hover:underline"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="text-xs text-slate-300 space-y-1">
                        {(Array.isArray(o.items) ? o.items : []).map((item, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            {item.hex && (
                              <span className="w-2.5 h-2.5 rounded-full border border-white/40 inline-block shrink-0" style={{ backgroundColor: item.hex }} />
                            )}
                            <span>
                              {item.qty}× {item.name}
                              {item.colorName ? ` (Color: ${item.colorName})` : ''} — {formatPeso(item.price * item.qty)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Water-fill Order Tracking Timeline */}
                      <div className="text-sm font-semibold" data-testid="order-status">{o.fulfillmentStatus === 'Unfulfilled' && stepIdx <= 1 && stepIdx >= 0 ? stage + ' · Unfulfilled' : stage}</div>
                      {stepIdx >= 0 ? (
                        <div className="pt-2">
                          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.8 }}
                              className="h-full bg-gradient-to-r from-cyan-400 to-indigo-500"
                            />
                          </div>
                          <div className="grid grid-cols-3 md:grid-cols-6 gap-2 text-[11px] mt-2 text-center">
                            {trackingSteps.map((s, i) => (
                              <span key={s} aria-current={i===stepIdx?"step":undefined} className={i <= stepIdx ? 'text-cyan-300 font-semibold' : 'text-slate-500'}>
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : (
                        null
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* WISHLIST */}
          {view === 'wishlist' && (
            <motion.div key="wishlist" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <h1 className="text-2xl font-display font-bold">My Wishlist</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeProducts
                  .filter((p) => wishlist.includes(p.id))
                  .map((p) => (
                    <div key={p.id} className="glass-card rounded-2xl p-4 space-y-3">
                      <ProductVisual organizationId={p.organizationId} category={p.category} name={p.brand} variant={p.variants?.[0]} className="h-32" />
                      <div className="font-semibold text-sm line-clamp-1">{p.name}</div>
                      <div className="text-cyan-300 font-bold">{formatPeso(p.price)}</div>
                      <div className="flex gap-2">
                        <RippleButton onClick={() => addToCart(p, 1, p.variants?.[0])} className="flex-1 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold">
                          Add to Cart
                        </RippleButton>
                        <button onClick={() => toggleWishlist(p.id)} className="px-3 py-2 rounded-xl bg-slate-800 text-xs text-rose-400">
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </motion.div>
          )}

          {/* PROFILE */}
          {view === 'profile' && (
            <motion.div key="profile" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto glass-card rounded-2xl p-6 space-y-4">
              <h1 className="text-2xl font-display font-bold">Customer Profile</h1>
              {profileSaved && (
                <div className="p-3 rounded-xl bg-cyan-500/15 text-cyan-300 text-xs">Profile preferences saved.</div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-xs text-slate-400">Name</label>
                  <input defaultValue={currentUser?.name} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700" />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Email</label>
                  <input defaultValue={currentUser?.email} disabled className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900/30 border border-slate-800 text-slate-400" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs text-slate-400">Saved Address</label>
                  <input defaultValue={currentUser?.address} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900/50 border border-slate-700" />
                </div>
              </div>
              <RippleButton onClick={() => setProfileSaved(true)} className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm">
                Save Changes
              </RippleButton>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
