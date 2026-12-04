import React, { useCallback, useEffect, useState } from 'react';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { shopmateApi } from '../services/shopmateApi';
import { useToast } from '../context/hooks';
import { ErrorBanner, LoadingSpinner } from '../components/Common/States';

export default function AdminCatalogPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');

  const [prodForm, setProdForm] = useState({
    name: '',
    description: '',
    price: '',
    stockQuantity: '25',
    imageUrl: '',
    categorySlug: '',
    features: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, prods] = await Promise.all([
        shopmateApi.getCategories(),
        shopmateApi.getProducts(),
      ]);
      const catList = Array.isArray(cats) ? cats : [];
      setCategories(catList);
      setProducts(Array.isArray(prods) ? prods : []);
      if (catList.length > 0) {
        setProdForm((prev) => ({ ...prev, categorySlug: prev.categorySlug || catList[0].slug }));
      }
    } catch (err) {
      setError(err.message || 'Unable to load catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      const created = await shopmateApi.createCategory({
        name: catName.trim(),
        slug: catSlug.trim().toLowerCase(),
      });
      setCategories((prev) => [...prev, created]);
      setCatName('');
      setCatSlug('');
      showToast(`Category "${created.name}" created`);
    } catch (err) {
      showToast(err.message || 'Failed to create category', 'error');
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      const features = prodForm.features
        .split(',')
        .map((f) => f.trim().toLowerCase())
        .filter(Boolean);

      const created = await shopmateApi.createProduct({
        name: prodForm.name.trim(),
        description: prodForm.description.trim(),
        price: Number(prodForm.price),
        stockQuantity: Number(prodForm.stockQuantity),
        imageUrl: prodForm.imageUrl.trim() || null,
        categorySlug: prodForm.categorySlug,
        features,
      });
      setProducts((prev) => [...prev, created]);
      setProdForm((prev) => ({
        ...prev,
        name: '',
        description: '',
        price: '',
        stockQuantity: '25',
        imageUrl: '',
        features: '',
      }));
      showToast(`Product "${created.name}" added`);
    } catch (err) {
      showToast(err.message || 'Failed to create product', 'error');
    }
  };

  const handleDeleteProduct = async (id) => {
    try {
      await shopmateApi.deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      showToast('Product deleted');
    } catch (err) {
      showToast(err.message || 'Failed to delete product', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <LoadingSpinner label="Loading admin catalog..." />
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-6 lg:px-10 py-10 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Admin Catalog Management
        </span>
        <h1 className="text-3xl font-extrabold text-zinc-900 mt-1">Manage Products & Categories</h1>
      </div>

      {error && <ErrorBanner title="Catalog Error" message={error} onRetry={loadData} />}

      <div className="grid md:grid-cols-2 gap-8">
        {/* Create Category */}
        <form
          onSubmit={handleCreateCategory}
          className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4 h-fit"
        >
          <h2 className="font-bold text-lg text-zinc-900">Add Category</h2>
          <input
            type="text"
            required
            placeholder="Category Name (e.g. Tablets)"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Slug (e.g. tablets)"
            value={catSlug}
            onChange={(e) => setCatSlug(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition"
          >
            <FaPlus /> Create Category
          </button>
        </form>

        {/* Create Product */}
        <form
          onSubmit={handleCreateProduct}
          className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3"
        >
          <h2 className="font-bold text-lg text-zinc-900">Add Product</h2>
          <input
            type="text"
            required
            placeholder="Product Name"
            value={prodForm.name}
            onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
          <textarea
            placeholder="Description"
            value={prodForm.description}
            onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
            rows={2}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              min="0"
              step="0.01"
              placeholder="Price ($)"
              value={prodForm.price}
              onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
            <input
              type="number"
              required
              min="0"
              placeholder="Stock Quantity"
              value={prodForm.stockQuantity}
              onChange={(e) => setProdForm({ ...prodForm, stockQuantity: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
            />
          </div>
          <select
            required
            value={prodForm.categorySlug}
            onChange={(e) => setProdForm({ ...prodForm, categorySlug: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name} ({c.slug})
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Image URL (optional; leave blank for category image fallback)"
            value={prodForm.imageUrl}
            onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
          <input
            type="text"
            placeholder="Features (comma-separated, e.g. 5g, wireless, fast charging)"
            value={prodForm.features}
            onChange={(e) => setProdForm({ ...prodForm, features: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition"
          >
            <FaPlus /> Add Product
          </button>
        </form>
      </div>

      {/* Existing Products */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6">
        <h2 className="font-bold text-lg text-zinc-900 mb-4">
          Current Catalog ({products.length} products)
        </h2>
        <div className="divide-y divide-stone-100">
          {products.map((p) => (
            <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-bold text-zinc-900">
                  #{p.id} {p.name}
                </p>
                <p className="text-xs text-zinc-500">
                  {p.category} · ${Number(p.price).toFixed(2)} · Stock: {p.stockQuantity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteProduct(p.id)}
                className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                title="Delete product"
              >
                <FaTrash />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
