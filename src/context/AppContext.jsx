import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import organizationsData from '../data/organizations.json';
import usersData from '../data/users.json';
import productsData from '../data/products.json';
import operationsData from '../data/operations.json';

const AppContext = createContext(null);

async function readAllRows(table) {
  const data = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const page = await supabase.from(table).select('*').order('id', { ascending: true }).range(offset, offset + pageSize - 1);
    if (page.error) return { data: null, error: page.error };
    data.push(...(page.data || []));
    if ((page.data || []).length < pageSize) return { data, error: null };
  }
}

export const formatPeso = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount || 0);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState('dark');
  const [organizations, setOrganizations] = useState(organizationsData);
  const [users, setUsers] = useState(usersData);
  const [currentUser, setCurrentUser] = useState(null);
  const [products, setProducts] = useState(productsData);
  const [customers, setCustomers] = useState(operationsData.customers);
  const [orders, setOrders] = useState(operationsData.orders);
  const [suppliers, setSuppliers] = useState(operationsData.suppliers);
  const [promotions, setPromotions] = useState(operationsData.promotions);
  const [notifications, setNotifications] = useState(operationsData.notifications);
  const [auditLogs, setAuditLogs] = useState(operationsData.auditLogs);
  const [dbStatus, setDbStatus] = useState(isSupabaseConfigured ? 'connecting' : 'local-demo');

  // Sync initial data from Supabase when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;

    async function loadFromSupabase() {
      try {
        const [orgsRes, prodsRes, varsRes, ordersRes, itemsRes] = await Promise.all([
          supabase.from('organizations').select('*'),
          supabase.from('products').select('*').range(0, 4999),
          supabase.from('product_variants').select('*').range(0, 4999),
          readAllRows('orders'),
          readAllRows('order_items'),
        ]);

        if (cancelled) return;
        if (orgsRes.error || prodsRes.error || varsRes.error || ordersRes.error || itemsRes.error) {
          setDbStatus('local-demo');
          return;
        }

        if (orgsRes.data?.length) {
          setOrganizations(
            orgsRes.data.map((o) => ({
              id: o.id,
              name: o.name,
              shortName: o.short_name,
              manager: o.manager,
              accent: o.accent,
              hex: o.hex,
              description: o.description,
              dbNode: o.db_node,
              lastSynced: o.last_synced?.slice(0, 19).replace('T', ' ') || '',
            }))
          );
        }

        if (prodsRes.data?.length) {
          const varsByProduct = {};
          (varsRes.data || []).forEach((v) => {
            if (!varsByProduct[v.product_id]) varsByProduct[v.product_id] = [];
            varsByProduct[v.product_id].push({
              colorName: v.color_name,
              hex: v.hex,
              sku: v.sku,
              image: v.image,
              stock: v.stock,
              sold: v.sold,
            });
          });

          setProducts(
            prodsRes.data.map((p) => ({
              id: p.id,
              sku: p.sku,
              organizationId: p.organization_id,
              name: p.name,
              category: p.category,
              brand: p.brand,
              model: p.model,
              releaseOrder: p.release_order,
              price: Number(p.price),
              originalPrice: p.original_price ? Number(p.original_price) : undefined,
              discountPct: p.discount_pct || 0,
              stock: p.stock,
              sold: p.sold,
              restockLevel: p.restock_level,
              rating: Number(p.rating),
              reviews: p.reviews,
              status: p.status,
              featured: p.featured,
              isNew: p.is_new,
              warranty: p.warranty,
              description: p.description,
              specs: p.specs || {},
              variants: varsByProduct[p.id] || [],
            }))
          );
        }

        if (ordersRes.data) {
          const itemsByOrder = {};
          (itemsRes.data || []).forEach((it) => {
            if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
            itemsByOrder[it.order_id].push({
              productId: it.product_id,
              sku: it.variant_sku,
              name: it.product_name,
              colorName: it.color_name,
              hex: it.hex,
              qty: it.qty,
              price: Number(it.unit_price),
            });
          });
          setOrders(
            [...ordersRes.data].sort((a,b) => String(b.order_date).localeCompare(String(a.order_date)) || String(b.created_at).localeCompare(String(a.created_at))).map((o) => ({
              id: o.id,
              organizationId: o.organization_id,
              customerId: o.customer_id,
              customerName: o.customer_name,
              total: Number(o.total),
              paymentMethod: o.payment_method,
              paymentStatus: o.payment_status,
              historicalSource: o.id.startsWith('HIST-') ? 'generated' : 'existing',
              status: o.status,
              address: o.address,
              phone: o.phone,
              date: o.order_date,
              items: itemsByOrder[o.id] || [],
            }))
          );
        }

        setDbStatus('live');
      } catch {
        if (!cancelled) setDbStatus('local-demo');
      }
    }

    loadFromSupabase();
    return () => {
      cancelled = true;
    };
  }, []);

  // Customer-specific state
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState(['PRD-ST-001', 'PRD-CL-001']);
  const [cartSplash, setCartSplash] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const addAuditLog = (actor, role, organizationId, action) => {
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    setAuditLogs((prev) => [
      {
        id: `AUD-${String(prev.length + 1).padStart(3, '0')}`,
        actor,
        role,
        organizationId,
        action,
        timestamp: now,
      },
      ...prev,
    ]);
    if (organizationId && organizationId !== 'all') {
      setOrganizations((prev) =>
        prev.map((org) => (org.id === organizationId ? { ...org, lastSynced: now } : org))
      );
    }
  };

  const login = (email, password) => {
    const identifier = String(email || '').trim().toLowerCase();
    const found = users.find((u) => {
      const emailMatch = u.email?.toLowerCase() === identifier;
      const usernameMatch = u.username?.toLowerCase() === identifier
        || u.email?.split('@')[0]?.toLowerCase() === identifier;
      // Backward-compatible demo credential for the central Admin account.
      const adminDemoMatch = identifier === 'admin123' && u.role === 'super_admin' && password === 'password123';
      return (emailMatch || usernameMatch || adminDemoMatch) && (u.password === password || adminDemoMatch);
    });
    if (!found) return { ok: false, error: 'Invalid email/username or password.' };
    if (found.status !== 'Active') return { ok: false, error: 'Account is deactivated.' };
    setCurrentUser(found);
    return { ok: true, user: found };
  };

  const registerCustomer = ({ name, email, password, phone, address }) => {
    if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return { ok: false, error: 'Email is already registered.' };
    }
    const newUser = {
      id: `usr-cust-${Date.now()}`,
      name,
      email,
      password,
      role: 'customer',
      organizationId: null,
      phone: phone || '+63 917 000 0000',
      address: address || 'Metro Manila, Philippines',
      status: 'Active',
    };
    setUsers((prev) => [...prev, newUser]);
    setCustomers((prev) => [
      ...prev,
      {
        id: `CUST-${String(prev.length + 1).padStart(3, '0')}`,
        name,
        email,
        phone: newUser.phone,
        address: newUser.address,
        status: 'Active',
        joinedDate: new Date().toISOString().slice(0, 10),
      },
    ]);
    setCurrentUser(newUser);
    return { ok: true, user: newUser };
  };

  const logout = () => {
    setCurrentUser(null);
  };

  // Cart actions (variant-aware: same product in two colors = two separate cart lines)
  const addToCart = (product, qty = 1, variant = null) => {
    const selectedVariant = variant || product.variants?.[0] || {
      colorName: 'Default',
      hex: '#22D3EE',
      sku: product.sku,
      stock: product.stock,
    };
    const maxAvail = selectedVariant.stock ?? product.stock;
    if (maxAvail <= 0) return;

    setCart((prev) => {
      const existing = prev.find(
        (item) => item.product.id === product.id && item.variant?.sku === selectedVariant.sku
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id && item.variant?.sku === selectedVariant.sku
            ? { ...item, qty: Math.min(maxAvail, item.qty + qty) }
            : item
        );
      }
      return [...prev, { product, variant: selectedVariant, qty: Math.min(maxAvail, qty) }];
    });
    setCartSplash(true);
    setTimeout(() => setCartSplash(false), 600);
  };

  const updateCartQty = (productId, sku, qty) => {
    if (qty <= 0) {
      setCart((prev) =>
        prev.filter((item) => !(item.product.id === productId && (item.variant?.sku || item.product.sku) === sku))
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId && (item.variant?.sku || item.product.sku) === sku) {
          const maxAvail = item.variant?.stock ?? item.product.stock;
          return { ...item, qty: Math.min(maxAvail, qty) };
        }
        return item;
      })
    );
  };

  const removeFromCart = (productId, sku) => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && (item.variant?.sku || item.product.sku) === sku))
    );
  };

  const toggleWishlist = (productId) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  // Place Order (creates per-organization orders so each Org Admin & Super Admin sees accurate data)
  const placeOrder = ({ customerName, address, phone, paymentMethod, discount = 0 }) => {
    if (cart.length === 0) return null;
    const grouped = cart.reduce((acc, item) => {
      const orgId = item.product.organizationId;
      if (!acc[orgId]) acc[orgId] = [];
      acc[orgId].push(item);
      return acc;
    }, {});

    const createdOrders = [];
    const today = new Date().toISOString().slice(0, 10);

    Object.entries(grouped).forEach(([orgId, items], idx) => {
      const subtotal = items.reduce((s, i) => s + i.product.price * i.qty, 0);
      const orderDiscount = idx === 0 ? Math.min(discount, subtotal) : 0;
      const newOrder = {
        id: `ORD-2026-${Math.floor(9010 + Math.random() * 900)}`,
        organizationId: orgId,
        customerId: currentUser?.id || 'CUST-001',
        customerName: customerName || currentUser?.name || 'Juan Dela Cruz',
        items: items.map((i) => ({
          productId: i.product.id,
          name: i.product.name,
          qty: i.qty,
          price: i.product.price,
          colorName: i.variant?.colorName || 'Default',
          hex: i.variant?.hex || '#22D3EE',
          sku: i.variant?.sku || i.product.sku,
        })),
        total: subtotal - orderDiscount,
        paymentMethod,
        date: today,
        status: 'Placed',
        address,
        phone,
      };
      createdOrders.push(newOrder);

      // Update specific variant stock & total product stock + sold count
      setProducts((prev) =>
        prev.map((p) => {
          const boughtItems = items.filter((i) => i.product.id === p.id);
          if (boughtItems.length === 0) return p;

          let totalBoughtQty = 0;
          const updatedVariants = p.variants?.map((v) => {
            const match = boughtItems.find((b) => b.variant?.sku === v.sku);
            if (!match) return v;
            totalBoughtQty += match.qty;
            return {
              ...v,
              stock: Math.max(0, v.stock - match.qty),
              sold: (v.sold || 0) + match.qty,
            };
          });

          const newTotalStock = updatedVariants
            ? updatedVariants.reduce((s, v) => s + v.stock, 0)
            : Math.max(0, p.stock - boughtItems.reduce((s, b) => s + b.qty, 0));

          return {
            ...p,
            variants: updatedVariants || p.variants,
            stock: newTotalStock,
            sold: p.sold + (totalBoughtQty || boughtItems.reduce((s, b) => s + b.qty, 0)),
          };
        })
      );

      // Add notification for org admin
      setNotifications((prev) => [
        {
          id: `NOTIF-${Date.now()}-${idx}`,
          organizationId: orgId,
          type: 'new_order',
          title: `New Order ${newOrder.id}`,
          message: `${newOrder.customerName} placed an order worth ${formatPeso(newOrder.total)}.`,
          time: 'Just now',
          read: false,
        },
        ...prev,
      ]);

      addAuditLog(
        newOrder.customerName,
        'Customer',
        orgId,
        `Placed order ${newOrder.id} (${formatPeso(newOrder.total)})`
      );
    });

    setOrders((prev) => [...createdOrders, ...prev]);
    setCart([]);
    return createdOrders;
  };

  const updateOrderStatus = (orderId, status) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    const target = orders.find((o) => o.id === orderId);
    if (target && currentUser) {
      addAuditLog(
        currentUser.name,
        currentUser.role === 'super_admin' ? 'Super Admin' : 'Organization Admin',
        target.organizationId,
        `Updated order ${orderId} status to ${status}`
      );
    }
  };

  // Product CRUD shared by the central Admin seller workspace and organization admins.
  const saveProduct = async (productData) => {
    const id = productData.id || `PRD-${Date.now()}`;
    const normalized = { ...productData, id };
    if (isSupabaseConfigured && supabase) {
      const { error: productError } = await supabase.from('products').upsert({
        id,
        sku: normalized.sku,
        organization_id: normalized.organizationId,
        name: normalized.name,
        category: normalized.category,
        brand: normalized.brand,
        model: normalized.model,
        release_order: normalized.releaseOrder || 0,
        price: normalized.price,
        original_price: normalized.originalPrice ?? null,
        discount_pct: normalized.discountPct || 0,
        stock: normalized.stock || 0,
        sold: normalized.sold || 0,
        restock_level: normalized.restockLevel ?? 10,
        rating: normalized.rating ?? 4.8,
        reviews: normalized.reviews || 0,
        status: normalized.status || 'Active',
        featured: !!normalized.featured,
        is_new: !!normalized.isNew,
        warranty: normalized.warranty || null,
        description: normalized.description || null,
        specs: normalized.specs || {},
      }, { onConflict: 'id' });
      if (productError) throw productError;

      // Replace only this product's variants so renamed variant SKUs cannot leave stale rows.
      const { error: clearVariantsError } = await supabase.from('product_variants').delete().eq('product_id', id);
      if (clearVariantsError) throw clearVariantsError;
      if (normalized.variants?.length) {
        const variantRows = normalized.variants.map((variant) => ({
          product_id: id,
          color_name: variant.colorName,
          hex: variant.hex,
          sku: variant.sku,
          image: variant.image || null,
          stock: Number(variant.stock) || 0,
          sold: Number(variant.sold) || 0,
        }));
        const { error: variantsError } = await supabase.from('product_variants').insert(variantRows);
        if (variantsError) throw variantsError;
      }
    }

    if (productData.id) {
      setProducts((prev) => prev.map((p) => (p.id === id ? normalized : p)));
    } else {
      setProducts((prev) => [{ ...normalized, sold: 0, rating: 4.8, reviews: 0, isNew: true }, ...prev]);
    }
    if (currentUser) {
      addAuditLog(
        currentUser.name,
        currentUser.role === 'super_admin' ? 'Admin' : 'Organization Admin',
        normalized.organizationId,
        `${productData.id ? 'Updated' : 'Added'} product ${normalized.name}`
      );
    }
    return normalized;
  };

  const deleteProduct = async (productId) => {
    const target = products.find((p) => p.id === productId);
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) throw error;
    }
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    if (target && currentUser) {
      addAuditLog(
        currentUser.name,
        currentUser.role === 'super_admin' ? 'Admin' : 'Organization Admin',
        target.organizationId,
        `Removed product ${target.name}`
      );
    }
  };

  const toggleUserStatus = (userId) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, status: u.status === 'Active' ? 'Inactive' : 'Active' } : u
      )
    );
  };

  const addPromo = (promo) => {
    setPromotions((prev) => [{ ...promo, id: `PROMO-${Date.now()}` }, ...prev]);
  };

  const markNotificationRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  return (
    <AppContext.Provider
      value={{
        dbStatus,
        theme,
        toggleTheme,
        organizations,
        users,
        currentUser,
        login,
        registerCustomer,
        logout,
        products,
        saveProduct,
        deleteProduct,
        customers,
        orders,
        placeOrder,
        updateOrderStatus,
        suppliers,
        promotions,
        addPromo,
        notifications,
        markNotificationRead,
        auditLogs,
        addAuditLog,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        cartSplash,
        wishlist,
        toggleWishlist,
        toggleUserStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
