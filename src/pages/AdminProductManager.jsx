import React, { useMemo, useState } from 'react';
import { Plus, Search, Edit3, Trash2, X, Package, Filter, Save } from 'lucide-react';
import { useApp, formatPeso } from '../context/AppContext';
import { sortProductsCanonical } from '../utils/ordering';
import { WaterLevelGauge } from '../components/WaterfallUI';

const blankVariant = (index, baseSku = 'NEW') => ({
  colorName: ['Black', 'Silver', 'Blue'][index],
  hex: ['#1E293B', '#CBD5E1', '#38BDF8'][index],
  sku: `${baseSku}-C${index + 1}`,
  stock: 0,
  sold: 0,
  image: '',
});

const emptyProduct = (organizationId) => ({
  organizationId,
  sku: '',
  name: '',
  category: '',
  brand: '',
  model: '',
  price: '',
  originalPrice: '',
  discountPct: 0,
  restockLevel: 10,
  status: 'Active',
  description: '',
  warranty: '1 Year Official Warranty',
  featured: false,
  isNew: true,
  variants: [0, 1, 2].map((i) => blankVariant(i)),
});

export function AdminProductManager() {
  const { products, organizations, saveProduct, deleteProduct, dbStatus } = useApp();
  const [query, setQuery] = useState('');
  const [orgFilter, setOrgFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const visibleProducts = useMemo(() => sortProductsCanonical(products).filter((p) => {
    const needle = query.trim().toLowerCase();
    const matchesQuery = !needle || [p.name, p.sku, p.brand, p.model, p.category].some((v) => String(v || '').toLowerCase().includes(needle));
    const matchesOrg = orgFilter === 'all' || p.organizationId === orgFilter;
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchesQuery && matchesOrg && matchesStatus;
  }), [products, query, orgFilter, statusFilter]);

  const openNew = () => {
    setEditing(null);
    setForm(emptyProduct(organizations[0]?.id || ''));
    setError('');
    setNotice('');
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      ...emptyProduct(product.organizationId),
      ...product,
      variants: [0, 1, 2].map((i) => ({ ...blankVariant(i, product.sku), ...(product.variants?.[i] || {}) })),
    });
    setError('');
    setNotice('');
  };

  const handleVariantImageUpload = async (index, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image is too large. Choose an image under 10 MB.');
      return;
    }
    setError('');
    try {
      const imageUrl = await new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
          const maxDimension = 1200;
          const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Your browser could not process this image.'));
            return;
          }
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Could not process this image.'));
              return;
            }
            if (blob.size > 900 * 1024) {
              reject(new Error('Compressed image is still too large. Please choose a smaller image.'));
              return;
            }
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Could not read the selected image.'));
            reader.readAsDataURL(blob);
          }, 'image/webp', 0.78);
        };
        image.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Could not open this image file.'));
        };
        image.src = objectUrl;
      });
      updateVariant(index, 'image', imageUrl);
    } catch (err) {
      setError(err?.message || 'Image upload failed.');
    }
  };

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));
  const updateVariant = (index, field, value) => setForm((prev) => ({
    ...prev,
    variants: prev.variants.map((variant, i) => i === index ? { ...variant, [field]: value } : variant),
  }));

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (!form.organizationId || !form.name.trim() || !form.sku.trim() || !form.price || Number(form.price) < 0) {
        throw new Error('Complete the organization, product name, SKU, and a valid price.');
      }
      const variants = form.variants.map((v, i) => ({
        ...v,
        colorName: String(v.colorName || '').trim(),
        sku: String(v.sku || '').trim(),
        stock: Math.max(0, Number(v.stock) || 0),
        sold: Math.max(0, Number(v.sold) || 0),
        image: String(v.image || '').trim(),
        hex: v.hex || ['#1E293B', '#CBD5E1', '#38BDF8'][i],
      }));
      if (variants.some((v) => !v.colorName || !v.sku)) throw new Error('Each of the three color variants needs a name and unique SKU.');
      const payload = {
        ...form,
        id: editing?.id,
        organizationId: form.organizationId,
        name: form.name.trim(),
        sku: form.sku.trim(),
        price: Number(form.price),
        originalPrice: form.originalPrice === '' ? undefined : Number(form.originalPrice),
        discountPct: Number(form.discountPct) || 0,
        restockLevel: Number(form.restockLevel) || 0,
        stock: variants.reduce((sum, v) => sum + v.stock, 0),
        variants,
        specs: editing?.specs || {},
      };
      await saveProduct(payload);
      setNotice(editing ? 'Product updated successfully.' : 'Product added successfully.');
      setForm(null);
    } catch (err) {
      setError(err?.message || 'Unable to save this product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    const confirmed = window.confirm(`Delete "${product.name}"? This also removes its color variants. This action cannot be undone.`);
    if (!confirmed) return;
    setError('');
    try {
      await deleteProduct(product.id);
      setNotice(`Deleted ${product.name}.`);
    } catch (err) {
      setError(err?.message || 'Unable to delete this product.');
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold uppercase tracking-wider"><Package className="w-4 h-4" /> Seller workspace</div>
          <h1 className="text-2xl font-display font-bold mt-1">Product Management</h1>
          <p className="text-xs text-slate-400 mt-1">Manage products, pricing, stock, variants, and availability across all organizations.</p>
        </div>
        <button onClick={openNew} className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-2"><Plus className="w-4 h-4" /> Add Product</button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-card rounded-xl p-4"><div className="text-xs text-slate-400">Total Products</div><div className="text-2xl font-bold mt-1">{products.length}</div></div>
        <div className="glass-card rounded-xl p-4"><div className="text-xs text-slate-400">Active</div><div className="text-2xl font-bold text-emerald-400 mt-1">{products.filter((p) => p.status === 'Active').length}</div></div>
        <div className="glass-card rounded-xl p-4"><div className="text-xs text-slate-400">Low Stock</div><div className="text-2xl font-bold text-amber-400 mt-1">{products.filter((p) => p.stock <= p.restockLevel).length}</div></div>
        <div className="glass-card rounded-xl p-4"><div className="text-xs text-slate-400">Organizations</div><div className="text-2xl font-bold mt-1">{organizations.length}</div></div>
      </div>

      {dbStatus !== 'live' && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">Database is in local demo mode. Product changes will remain in this browser session and will not be saved to Supabase until the database connection is active.</div>}
      {notice && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</div>}
      {error && !form && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

      <div className="flex flex-col lg:flex-row gap-2">
        <div className="relative flex-1"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, SKU, brand, model, or category..." className="w-full pl-9 pr-3 py-2.5 rounded-xl glass-card text-xs outline-none" /></div>
        <select value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)} className="px-3 py-2.5 rounded-xl glass-card text-xs outline-none"><option value="all">All Organizations</option>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2.5 rounded-xl glass-card text-xs outline-none"><option value="all">All Statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select>
      </div>

      <div className="glass-card rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[980px]">
          <thead className="border-b border-slate-700/60 text-slate-400"><tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Organization</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Variants</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-slate-800/60">
            {visibleProducts.map((product) => (
              <tr key={product.id} className="hover:bg-slate-800/30">
                <td className="p-3"><div className="font-semibold">{product.name}</div><div className="text-[10px] text-slate-400">{product.brand} · {product.model}</div></td>
                <td className="p-3 font-mono text-slate-400">{product.sku}</td>
                <td className="p-3 text-slate-400">{organizations.find((o) => o.id === product.organizationId)?.shortName || product.organizationId}</td>
                <td className="p-3 font-semibold text-cyan-300">{formatPeso(product.price)}</td>
                <td className="p-3"><WaterLevelGauge stock={product.stock} restockLevel={product.restockLevel} /></td>
                <td className="p-3">{product.variants?.length || 0}</td>
                <td className="p-3"><span className={product.status === 'Active' ? 'text-emerald-400' : 'text-slate-400'}>{product.status}</span></td>
                <td className="p-3"><div className="flex justify-end gap-2"><button onClick={() => openEdit(product)} title="Edit product" className="p-2 rounded-lg bg-slate-800 hover:bg-cyan-500/20 text-cyan-300"><Edit3 className="w-3.5 h-3.5" /></button><button onClick={() => handleDelete(product)} title="Delete product" className="p-2 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-rose-300"><Trash2 className="w-3.5 h-3.5" /></button></div></td>
              </tr>
            ))}
            {!visibleProducts.length && <tr><td colSpan="8" className="p-8 text-center text-slate-400">No products match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="text-[11px] text-slate-500">Showing {visibleProducts.length} of {products.length} products · No pagination limit</div>

      {form && (
        <div className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm overflow-y-auto p-3 md:p-6">
          <form onSubmit={handleSave} className="max-w-5xl mx-auto my-4 glass-card rounded-2xl border border-slate-700 p-5 md:p-7 space-y-5">
            <div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-display font-bold">{editing ? 'Edit Product' : 'Add New Product'}</h2><p className="text-xs text-slate-400 mt-1">Update the product record and its three color variants.</p></div><button type="button" onClick={() => setForm(null)} className="p-2 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button></div>
            {error && <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300">{error}</div>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="text-xs text-slate-400 md:col-span-2">Product name<input required value={form.name} onChange={(e) => updateField('name', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Organization<select required value={form.organizationId} onChange={(e) => updateField('organizationId', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100">{organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
              <label className="text-xs text-slate-400">Product SKU<input required value={form.sku} onChange={(e) => updateField('sku', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Brand<input required value={form.brand} onChange={(e) => updateField('brand', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Model<input required value={form.model} onChange={(e) => updateField('model', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Category<input required value={form.category} onChange={(e) => updateField('category', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Selling price (₱)<input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => updateField('price', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Original price (₱)<input type="number" min="0" step="0.01" value={form.originalPrice ?? ''} onChange={(e) => updateField('originalPrice', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Discount (%)<input type="number" min="0" max="100" value={form.discountPct ?? 0} onChange={(e) => updateField('discountPct', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Restock alert level<input type="number" min="0" value={form.restockLevel ?? 10} onChange={(e) => updateField('restockLevel', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Warranty<input value={form.warranty || ''} onChange={(e) => updateField('warranty', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="text-xs text-slate-400">Status<select value={form.status || 'Active'} onChange={(e) => updateField('status', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"><option>Active</option><option>Inactive</option></select></label>
              <label className="md:col-span-3 text-xs text-slate-400">Description<textarea rows="2" value={form.description || ''} onChange={(e) => updateField('description', e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100" /></label>
              <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!form.featured} onChange={(e) => updateField('featured', e.target.checked)} /> Featured product</label>
              <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!form.isNew} onChange={(e) => updateField('isNew', e.target.checked)} /> Mark as new</label>
            </div>
            <div className="border-t border-slate-700 pt-4 space-y-3"><div className="font-semibold text-sm">Product variants & images</div>{form.variants.map((variant, index) => (
              <div key={index} className="grid grid-cols-1 md:grid-cols-5 gap-2 rounded-xl bg-slate-900/50 p-3">
                <label className="text-[11px] text-slate-400">Color name<input required value={variant.colorName} onChange={(e) => updateVariant(index, 'colorName', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100" /></label>
                <label className="text-[11px] text-slate-400">Color<input type="color" value={variant.hex} onChange={(e) => updateVariant(index, 'hex', e.target.value)} className="mt-1 w-full h-9 rounded-lg bg-slate-950 border border-slate-700" /></label>
                <label className="text-[11px] text-slate-400">Variant SKU<input required value={variant.sku} onChange={(e) => updateVariant(index, 'sku', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100" /></label>
                <label className="text-[11px] text-slate-400">Stock<input required type="number" min="0" value={variant.stock} onChange={(e) => updateVariant(index, 'stock', e.target.value)} className="mt-1 w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100" /></label>
                <div className="text-[11px] text-slate-400 md:col-span-5">
                  <div className="flex flex-wrap items-center gap-3">
                    {variant.image && <img src={variant.image} alt={`${variant.colorName} product preview`} className="w-20 h-20 rounded-lg object-contain bg-white p-1 border border-slate-700" />}
                    <div className="flex-1 min-w-[220px]">
                      <label className="block">Upload product picture
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => handleVariantImageUpload(index, e.target.files?.[0])} className="mt-1 block w-full text-[11px] text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-500 file:px-3 file:py-2 file:text-slate-950 file:font-semibold" />
                      </label>
                      <div className="text-[10px] text-slate-500 mt-1">JPG, PNG, or WebP · max 10 MB · optimized before saving</div>
                    </div>
                    {variant.image && <button type="button" onClick={() => updateVariant(index, 'image', '')} className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-300">Remove picture</button>}
                  </div>
                  <label className="block mt-2">Or use an image URL
                    <input value={variant.image || ''} onChange={(e) => updateVariant(index, 'image', e.target.value)} placeholder="https://..." className="mt-1 w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100" />
                  </label>
                </div>
              </div>
            ))}</div>
            <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setForm(null)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold">Cancel</button><button disabled={saving} type="submit" className="px-4 py-2.5 rounded-xl bg-cyan-500 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2"><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save Product'}</button></div>
          </form>
        </div>
      )}
    </section>
  );
}
