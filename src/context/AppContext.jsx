import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import organizationsData from '../data/organizations.json';
import usersData from '../data/users.json';
import productsData from '../data/products.json';
import operationsData from '../data/operations.json';

const AppContext = createContext(null);

async function readAllRows(table) {
  const data = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const page = await supabase.from(table).select('*').order('id', { ascending: true }).range(offset, offset + size - 1);
    if (page.error) return { data: null, error: page.error };
    const rows = page.data || [];
    data.push(...rows);
    if (rows.length < size) return { data, error: null };
  }
}

export const formatPeso = (amount) =>
  new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount || 0);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'dark';
    try {
      const savedTheme = window.localStorage.getItem('e-tech-mart-theme');
      if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
      return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [organizations, setOrganizations] = useState(organizationsData);
  const [users, setUsers] = useState(usersData);
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [products, setProducts] = useState(productsData);
  const [customers, setCustomers] = useState(operationsData.customers);
  const [orders, setOrders] = useState(operationsData.orders);
  const [suppliers, setSuppliers] = useState(operationsData.suppliers);
  const [promotions, setPromotions] = useState(operationsData.promotions);
  const [notifications, setNotifications] = useState(operationsData.notifications);
  const [auditLogs, setAuditLogs] = useState(operationsData.auditLogs);
  const [dbStatus, setDbStatus] = useState(isSupabaseConfigured ? 'connecting' : 'local-demo');

  // Restore the authenticated Supabase session whenever the app starts or auth changes.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let active = true;
    const restoreUser = async (session) => {
      if (!session?.user) {
        if (active) setCurrentUser(null);
        return;
      }

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id, name, email, role, organization_id, phone, address, status')
        .eq('id', session.user.id)
        .single();

      if (!active) return;
      if (error || !profile || profile.status !== 'Active') {
        setCurrentUser(null);
        if (error) console.error('Unable to load account profile:', error.message);
        return;
      }

      setCurrentUser({
        id: profile.id,
        name: profile.name,
        email: profile.email,
        role: profile.role,
        organizationId: profile.organization_id,
        phone: profile.phone || '',
        address: profile.address || '',
        status: profile.status,
        authUserId: session.user.id,
      });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Defer the profile query until Supabase finishes its auth-state callback.
        setTimeout(() => {
          void restoreUser(session)
            .catch((error) => console.error('Session restoration failed:', error))
            .finally(() => {
              if (active) setAuthReady(true);
            });
        }, 0);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Sync initial data from Supabase when configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;
    setOrders([]);
    setDbStatus('connecting');

    async function loadFromSupabase() {
      try {
        const [orgsRes, prodsRes, varsRes, ordersRes, itemsRes] = await Promise.all([
          supabase.from('organizations').select('*'),
          supabase.from('products').select('*').range(0, 4999),
          supabase.from('product_variants').select('*').range(0, 4999),
          currentUser?.authUserId ? readAllRows('orders') : Promise.resolve({ data: [], error: null }),
          currentUser?.authUserId ? readAllRows('order_items') : Promise.resolve({ data: [], error: null }),
        ]);

        if (cancelled) return;
        if (orgsRes.error || prodsRes.error || varsRes.error || ordersRes.error || itemsRes.error) {
          setOrders([]);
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
              historicalSource: o.id.startsWith('HIST-') ? 'generated' : 'existing',
              status: o.status,
              address: o.address,
              phone: o.phone,
              date: o.order_date,
              paymentStatus: o.payment_status || (String(o.payment_method || '').toLowerCase().includes('cash on delivery') ? 'Pending Collection' : 'Pending Verification'),
              paymentReference: o.payment_reference || '',
              paymentProofUrl: o.payment_proof_url || '',
              paymentVerifiedAt: o.payment_verified_at || '',
              paymentNotes: o.payment_notes || '',
              fulfillmentStatus: o.fulfillment_status || 'Unfulfilled',
              courier: o.courier || '',
              trackingNumber: o.tracking_number || '',
              shippedAt: o.shipped_at || '',
              deliveredAt: o.delivered_at || '',
              returnStatus: o.return_status || 'None',
              returnReason: o.return_reason || '',
              returnResolution: o.return_resolution || '',
              refundAmount: o.refund_amount == null ? '' : Number(o.refund_amount),
              refundStatus: o.refund_status || 'Not Requested',
              refundReference: o.refund_reference || '',
              adminNotes: o.admin_notes || '',
              items: itemsByOrder[o.id] || [],
            }))
          );
        }

        setDbStatus('live');
      } catch {
        if (!cancelled) { setOrders([]); setDbStatus('local-demo'); }
      }
    }

    loadFromSupabase();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.authUserId, authReady]);

  // Customer-specific state
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState(['PRD-ST-001', 'PRD-CL-001']);
  const [cartSplash, setCartSplash] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light', theme === 'light');
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try {
      window.localStorage.setItem('e-tech-mart-theme', theme);
    } catch {
      // Theme still works for this session when browser storage is unavailable.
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

  const loadAuthenticatedProfile = async (authUser) => {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('id, name, email, role, organization_id, phone, address, status')
      .eq('id', authUser.id)
      .single();

    if (error || !profile) {
      return { ok: false, error: 'Your account profile could not be loaded. Please contact the administrator.' };
    }
    if (profile.status !== 'Active') return { ok: false, error: 'Account is deactivated.' };

    const user = {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role,
      organizationId: profile.organization_id,
      phone: profile.phone || '',
      address: profile.address || '',
      status: profile.status,
      authUserId: authUser.id,
    };
    setCurrentUser(user);
    return { ok: true, user };
  };

  const toAuthEmail = (identifier) => {
    const value = identifier.trim().toLowerCase();
    // Keep compatibility with accounts created before username-only registration.
    if (value.includes('@')) return value;
    return `${value}@accounts.etechmart.invalid`;
  };

  const login = async (username, password) => {
    const normalizedUsername = username.trim().toLowerCase();
    const demoUser = usersData.find((u) => u.email.toLowerCase() === normalizedUsername);
    if (demoUser) {
      if (demoUser.password !== password) return { ok: false, error: 'Invalid username or password.' };
      if (demoUser.status !== 'Active') return { ok: false, error: 'Account is deactivated.' };
      setCurrentUser(demoUser);
      return { ok: true, user: demoUser, demo: true };
    }

    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Account authentication is unavailable. Please try again later.' };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: toAuthEmail(normalizedUsername),
      password,
    });
    if (error) return { ok: false, error: 'Invalid username or password.' };
    if (!data.user) return { ok: false, error: 'Sign in could not be completed.' };
    return loadAuthenticatedProfile(data.user);
  };

  const registerCustomer = async ({ name, username, email, password, phone, address }) => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Registration is unavailable because the database connection is not configured.' };
    }

    const normalizedUsername = (username || email || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(normalizedUsername)) {
      return { ok: false, error: 'Username must be 3–30 characters and use only letters, numbers, dots, underscores, or hyphens.' };
    }

    const authEmail = toAuthEmail(normalizedUsername);
    const { data, error } = await supabase.auth.signUp({
      email: authEmail,
      password,
      options: {
        data: {
          name: name.trim(),
          username: normalizedUsername,
          phone: phone.trim(),
          address: address.trim(),
        },
      },
    });

    if (error) {
      const message = error.message.toLowerCase().includes('already')
        ? 'That username is already taken.'
        : error.message;
      return { ok: false, error: message };
    }
    if (!data.session || !data.user) {
      return { ok: false, error: 'Instant account creation is not enabled yet. Please disable email confirmation in Supabase Authentication settings, then try again.' };
    }

    return loadAuthenticatedProfile(data.user);
  };

  const logout = async () => {
    const wasAuthenticated = Boolean(currentUser?.authUserId);
    setCurrentUser(null);
    if (wasAuthenticated && supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) console.error('Sign out failed:', error.message);
    }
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

  // Create persistent per-organization orders so the central Admin can approve and manage them.
  const placeOrder = async ({ customerName, address, phone, paymentMethod, discount = 0 }) => {
    if (!cart.length) return null;
    const grouped = cart.reduce((acc, item) => {
      const orgId = item.product.organizationId;
      if (!acc[orgId]) acc[orgId] = [];
      acc[orgId].push(item);
      return acc;
    }, {});
    const today = new Date().toISOString().slice(0, 10);
    const createdOrders = Object.entries(grouped).map(([orgId, items], idx) => {
      const subtotal = items.reduce((sum, item) => sum + item.product.price * item.qty, 0);
      const orderDiscount = idx === 0 ? Math.min(discount, subtotal) : 0;
      return {
        id: `ORD-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
        organizationId: orgId,
        customerId: currentUser?.id || null,
        customerName: customerName || currentUser?.name || 'Customer',
        items: items.map((item) => ({
          productId: item.product.id,
          name: item.product.name,
          qty: item.qty,
          price: item.product.price,
          colorName: item.variant?.colorName || 'Default',
          hex: item.variant?.hex || '#22D3EE',
          sku: item.variant?.sku || item.product.sku,
        })),
        total: subtotal - orderDiscount,
        paymentMethod,
        date: today,
        status: 'Pending Approval',
        address,
        phone,
        paymentStatus: String(paymentMethod || '').toLowerCase().includes('cash on delivery') ? 'Pending Collection' : 'Pending Verification',
        paymentReference: '',
        paymentProofUrl: '',
        paymentNotes: '',
        fulfillmentStatus: 'Unfulfilled',
        courier: '',
        trackingNumber: '',
        returnStatus: 'None',
        returnReason: '',
        returnResolution: '',
        refundAmount: '',
        refundStatus: 'Not Requested',
        refundReference: '',
        adminNotes: '',
      };
    });

    if (isSupabaseConfigured && supabase) {
      const orderRows = createdOrders.map((order) => ({
        id: order.id,
        organization_id: order.organizationId,
        customer_id: order.customerId,
        customer_name: order.customerName,
        total: order.total,
        payment_method: order.paymentMethod,
        status: order.status,
        address: order.address,
        phone: order.phone,
        order_date: order.date,
        payment_status: order.paymentStatus,
        payment_reference: order.paymentReference || null,
        payment_proof_url: order.paymentProofUrl || null,
        payment_notes: order.paymentNotes || null,
        fulfillment_status: order.fulfillmentStatus,
        courier: order.courier || null,
        tracking_number: order.trackingNumber || null,
        return_status: order.returnStatus,
        return_reason: order.returnReason || null,
        return_resolution: order.returnResolution || null,
        refund_amount: order.refundAmount === '' ? null : Number(order.refundAmount),
        refund_status: order.refundStatus,
        refund_reference: order.refundReference || null,
        admin_notes: order.adminNotes || null,
      }));
      const { error: orderError } = await supabase.from('orders').insert(orderRows);
      if (orderError) throw new Error(`Could not save your order: ${orderError.message}`);

      const itemRows = createdOrders.flatMap((order) => order.items.map((item) => ({
        order_id: order.id,
        product_id: item.productId,
        variant_sku: item.sku || 'DEFAULT',
        product_name: item.name,
        color_name: item.colorName || 'Default',
        hex: item.hex || '#22D3EE',
        qty: item.qty,
        unit_price: item.price,
      })));
      const { error: itemError } = await supabase.from('order_items').insert(itemRows);
      if (itemError) {
        await supabase.from('orders').delete().in('id', createdOrders.map((order) => order.id));
        throw new Error(`Could not save order items: ${itemError.message}`);
      }
    }

    const updatedProducts = products.map((product) => {
      const boughtItems = cart.filter((item) => item.product.id === product.id);
      if (!boughtItems.length) return product;
      const updatedVariants = Array.isArray(product.variants) ? product.variants.map((variant) => {
        const purchased = boughtItems.filter((item) => (item.variant?.sku || item.product.sku) === variant.sku);
        const qty = purchased.reduce((sum, item) => sum + item.qty, 0);
        return qty ? { ...variant, stock: Math.max(0, Number(variant.stock || 0) - qty), sold: Number(variant.sold || 0) + qty } : variant;
      }) : [];
      const qtyBought = boughtItems.reduce((sum, item) => sum + item.qty, 0);
      const stock = updatedVariants.length
        ? updatedVariants.reduce((sum, variant) => sum + Number(variant.stock || 0), 0)
        : Math.max(0, Number(product.stock || 0) - qtyBought);
      return { ...product, variants: updatedVariants.length ? updatedVariants : product.variants, stock, sold: Number(product.sold || 0) + qtyBought };
    });
    setProducts(updatedProducts);
    if (isSupabaseConfigured && supabase) {
      for (const product of updatedProducts) {
        const previous = products.find((item) => item.id === product.id);
        if (!previous || previous.stock === product.stock) continue;
        const { error: stockError } = await supabase.from('products').update({ stock: product.stock, sold: product.sold }).eq('id', product.id);
        if (stockError) console.error('Order saved, but product stock sync failed:', stockError.message);
        for (const variant of product.variants || []) {
          const oldVariant = (previous.variants || []).find((item) => item.sku === variant.sku);
          if (oldVariant && (oldVariant.stock !== variant.stock || oldVariant.sold !== variant.sold)) {
            const { error: variantError } = await supabase.from('product_variants').update({ stock: variant.stock, sold: variant.sold }).eq('product_id', product.id).eq('sku', variant.sku);
            if (variantError) console.error('Order saved, but variant stock sync failed:', variantError.message);
          }
        }
      }
    }
    setOrders((prev) => [...createdOrders, ...prev]);
    setCart([]);
    createdOrders.forEach((order, idx) => {
      setNotifications((prev) => [{
        id: `NOTIF-${Date.now()}-${idx}`,
        organizationId: order.organizationId,
        type: 'new_order',
        title: `New Order ${order.id}`,
        message: `${order.customerName} placed an order worth ${formatPeso(order.total)}.`,
        time: 'Just now',
        read: false,
      }, ...prev]);
      addAuditLog(order.customerName, 'Customer', order.organizationId, `Placed order ${order.id} (${formatPeso(order.total)})`);
    });
    return createdOrders;
  };

  const updateOrderStatus = async (orderId, status) => {
    const target = orders.find((order) => order.id === orderId);
    if (!target) throw new Error('Transaction not found.');
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
      if (error) throw new Error(`Could not update transaction: ${error.message}`);
    }
    setOrders((prev) => prev.map((order) => order.id === orderId ? { ...order, status } : order));
    if (currentUser) addAuditLog(currentUser.name, 'Administrator', target.organizationId, `Updated order ${orderId} status to ${status}`);
    return true;
  };

  const updateOrderDetails = async (orderId, changes) => {
    const target = orders.find((order) => order.id === orderId);
    if (!target) throw new Error('Transaction not found.');
    const allowed = {
      customer_name: changes.customerName,
      payment_method: changes.paymentMethod,
      total: changes.total === undefined ? undefined : Number(changes.total),
      address: changes.address,
      phone: changes.phone,
      status: changes.status,
      payment_status: changes.paymentStatus,
      payment_reference: changes.paymentReference,
      payment_proof_url: changes.paymentProofUrl,
      payment_verified_at: changes.paymentVerifiedAt,
      payment_notes: changes.paymentNotes,
      fulfillment_status: changes.fulfillmentStatus,
      courier: changes.courier,
      tracking_number: changes.trackingNumber,
      shipped_at: changes.shippedAt,
      delivered_at: changes.deliveredAt,
      return_status: changes.returnStatus,
      return_reason: changes.returnReason,
      return_resolution: changes.returnResolution,
      refund_amount: changes.refundAmount === undefined ? undefined : (changes.refundAmount === '' || changes.refundAmount === null ? null : Number(changes.refundAmount)),
      refund_status: changes.refundStatus,
      refund_reference: changes.refundReference,
      admin_notes: changes.adminNotes,
    };
    Object.keys(allowed).forEach((key) => allowed[key] === undefined && delete allowed[key]);
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('orders').update(allowed).eq('id', orderId);
      if (error) throw new Error(`Could not save transaction changes: ${error.message}`);
    }
    const updated = {
      ...target,
      customerName: changes.customerName ?? target.customerName,
      paymentMethod: changes.paymentMethod ?? target.paymentMethod,
      total: changes.total === undefined ? target.total : Number(changes.total),
      address: changes.address ?? target.address,
      phone: changes.phone ?? target.phone,
      status: changes.status ?? target.status,
      paymentStatus: changes.paymentStatus ?? target.paymentStatus ?? 'Pending Verification',
      paymentReference: changes.paymentReference ?? target.paymentReference ?? '',
      paymentProofUrl: changes.paymentProofUrl ?? target.paymentProofUrl ?? '',
      paymentVerifiedAt: changes.paymentVerifiedAt ?? target.paymentVerifiedAt ?? '',
      paymentNotes: changes.paymentNotes ?? target.paymentNotes ?? '',
      fulfillmentStatus: changes.fulfillmentStatus ?? target.fulfillmentStatus ?? 'Unfulfilled',
      courier: changes.courier ?? target.courier ?? '',
      trackingNumber: changes.trackingNumber ?? target.trackingNumber ?? '',
      shippedAt: changes.shippedAt ?? target.shippedAt ?? '',
      deliveredAt: changes.deliveredAt ?? target.deliveredAt ?? '',
      returnStatus: changes.returnStatus ?? target.returnStatus ?? 'None',
      returnReason: changes.returnReason ?? target.returnReason ?? '',
      returnResolution: changes.returnResolution ?? target.returnResolution ?? '',
      refundAmount: changes.refundAmount === undefined ? (target.refundAmount ?? '') : changes.refundAmount,
      refundStatus: changes.refundStatus ?? target.refundStatus ?? 'Not Requested',
      refundReference: changes.refundReference ?? target.refundReference ?? '',
      adminNotes: changes.adminNotes ?? target.adminNotes ?? '',
    };
    setOrders((prev) => prev.map((order) => order.id === orderId ? updated : order));
    if (currentUser) addAuditLog(currentUser.name, 'Administrator', target.organizationId, `Modified transaction ${orderId}`);
    return updated;
  };

  // Shared product CRUD for central Admin and organization admins.
  const saveProduct = async (productData) => {
    const isNew = !productData.id;
    const id = productData.id || `PRD-${Date.now()}`;
    const normalized = {
      ...productData,
      id,
      sold: productData.sold || 0,
      rating: productData.rating ?? 4.8,
      reviews: productData.reviews || 0,
      isNew: isNew ? true : !!productData.isNew,
      variants: (productData.variants || []).map((variant) => ({ ...variant, stock: Number(variant.stock) || 0, sold: Number(variant.sold) || 0 })),
    };

    if (isSupabaseConfigured && supabase) {
      const productRow = {
        id,
        sku: normalized.sku,
        organization_id: normalized.organizationId,
        name: normalized.name,
        category: normalized.category,
        brand: normalized.brand,
        model: normalized.model,
        release_order: Number(normalized.releaseOrder) || 0,
        price: Number(normalized.price) || 0,
        original_price: normalized.originalPrice == null ? null : Number(normalized.originalPrice),
        discount_pct: Number(normalized.discountPct) || 0,
        stock: Number(normalized.stock) || normalized.variants.reduce((sum, v) => sum + v.stock, 0),
        sold: Number(normalized.sold) || 0,
        restock_level: Number(normalized.restockLevel) || 10,
        rating: Number(normalized.rating) || 4.8,
        reviews: Number(normalized.reviews) || 0,
        status: normalized.status || 'Active',
        featured: !!normalized.featured,
        is_new: !!normalized.isNew,
        warranty: normalized.warranty || null,
        description: normalized.description || null,
        specs: normalized.specs || {},
      };
      const { error: productError } = await supabase.from('products').upsert(productRow, { onConflict: 'id' });
      if (productError) throw productError;

      const { error: clearError } = await supabase.from('product_variants').delete().eq('product_id', id);
      if (clearError) throw clearError;
      if (normalized.variants.length) {
        const rows = normalized.variants.map((v) => ({
          product_id: id,
          color_name: v.colorName || 'Default',
          hex: v.hex || '#64748b',
          sku: v.sku || normalized.sku,
          image: v.image || null,
          stock: v.stock,
          sold: v.sold,
        }));
        const { error: variantError } = await supabase.from('product_variants').insert(rows);
        if (variantError) throw variantError;
      }
    }

    setProducts((prev) => isNew
      ? [{ ...normalized }, ...prev]
      : prev.map((product) => product.id === id ? { ...normalized } : product)
    );
    if (currentUser) {
      addAuditLog(currentUser.name, currentUser.role === 'admin' ? 'Administrator' : 'Organization Admin',
        normalized.organizationId, `${isNew ? 'Added' : 'Updated'} product ${normalized.name}`);
    }
    return normalized;
  };

  const deleteProduct = async (productId) => {
    const target = products.find((product) => product.id === productId);
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) throw error;
    }
    setProducts((prev) => prev.filter((product) => product.id !== productId));
    if (target && currentUser) {
      addAuditLog(currentUser.name, currentUser.role === 'admin' ? 'Administrator' : 'Organization Admin',
        target.organizationId, `Removed product ${target.name}`);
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
        authReady,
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
        updateOrderDetails,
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
