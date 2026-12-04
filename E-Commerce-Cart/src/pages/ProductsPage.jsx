import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaFilter, FaSearch, FaTimes } from 'react-icons/fa';
import { shopmateApi } from '../services/shopmateApi';
import ProductCard from '../components/Products/ProductCard';
import { EmptyState, ErrorBanner, ProductGridSkeleton } from '../components/Common/States';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [keyword, setKeyword] = useState(() => searchParams.get('keyword') || '');
  const [debouncedKeyword, setDebouncedKeyword] = useState(() => searchParams.get('keyword') || '');
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get('category') || '');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [debouncedPrices, setDebouncedPrices] = useState({ min: '', max: '' });
  const [featureInput, setFeatureInput] = useState('');
  const [debouncedFeatures, setDebouncedFeatures] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  useEffect(() => {
    const kw = searchParams.get('keyword') || '';
    setKeyword(kw);
    setDebouncedKeyword(kw);
    setSelectedCategory(searchParams.get('category') || '');
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword);
      setDebouncedPrices({ min: minPrice, max: maxPrice });
      setDebouncedFeatures(featureInput);
    }, 250);
    return () => clearTimeout(timer);
  }, [keyword, minPrice, maxPrice, featureInput]);

  useEffect(() => {
    shopmateApi
      .getCategories()
      .then((cats) => setCategories(Array.isArray(cats) ? cats : []))
      .catch(() => {});
  }, []);

  const fetchFilteredProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const features = debouncedFeatures
        .split(',')
        .map((f) => f.trim().toLowerCase())
        .filter(Boolean);

      const hasFilters =
        Boolean(debouncedKeyword.trim()) ||
        Boolean(selectedCategory) ||
        debouncedPrices.min !== '' ||
        debouncedPrices.max !== '' ||
        features.length > 0;

      const data = hasFilters
        ? await shopmateApi.searchProducts({
            keyword: debouncedKeyword.trim() || null,
            category: selectedCategory || null,
            minPrice: debouncedPrices.min !== '' ? Number(debouncedPrices.min) : null,
            maxPrice: debouncedPrices.max !== '' ? Number(debouncedPrices.max) : null,
            features: features.length > 0 ? features : null,
          })
        : await shopmateApi.getProducts();

      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load products from product-service');
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, selectedCategory, debouncedPrices, debouncedFeatures]);

  useEffect(() => {
    fetchFilteredProducts();
  }, [fetchFilteredProducts]);

  const sortedProducts = useMemo(() => {
    let list = [...products];
    if (inStockOnly) {
      list = list.filter((p) => (p.stockQuantity ?? p.stock ?? 0) > 0);
    }
    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => Number(a.price) - Number(b.price));
        break;
      case 'price-desc':
        list.sort((a, b) => Number(b.price) - Number(a.price));
        break;
      case 'rating-desc':
        list.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
        break;
      case 'name-asc':
        list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
        break;
      default:
        break;
    }
    return list;
  }, [products, sortBy, inStockOnly]);

  const clearFilters = () => {
    setKeyword('');
    setDebouncedKeyword('');
    setSelectedCategory('');
    setMinPrice('');
    setMaxPrice('');
    setDebouncedPrices({ min: '', max: '' });
    setFeatureInput('');
    setDebouncedFeatures('');
    setInStockOnly(false);
    setSortBy('featured');
    setSearchParams({});
  };

  return (
    <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Live Electronics Catalog
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 mt-1">Shop Electronics</h1>
          <p className="text-sm text-slate-500 mt-1">
            Powered by Spring Boot <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">/api/products/search</code>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-500">Sort by:</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium focus:outline-none focus:border-indigo-500"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating-desc">Highest Rated</option>
            <option value="name-asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Filters */}
        <aside className="bg-white rounded-2xl border border-slate-200 p-6 h-fit space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <FaFilter className="text-indigo-600" /> Filters
            </h2>
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1"
            >
              <FaTimes size={10} /> Reset
            </button>
          </div>

          {/* Keyword */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
              Keyword / Model Search
            </label>
            <div className="relative">
              <FaSearch className="absolute left-3 top-3 text-slate-400 text-xs" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Phone, laptop, ANC..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
              Category
            </label>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition ${
                  selectedCategory === ''
                    ? 'bg-indigo-50 text-indigo-700 font-semibold'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition ${
                    selectedCategory === cat.slug
                      ? 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
              Price Range ($)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Features */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
              Features (comma-separated)
            </label>
            <input
              type="text"
              value={featureInput}
              onChange={(e) => setFeatureInput(e.target.value)}
              placeholder="e.g. 5g, wireless, fast charging"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Stock */}
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            In-stock items only
          </label>
        </aside>

        {/* Results */}
        <div className="lg:col-span-3">
          {loading ? (
            <ProductGridSkeleton count={6} />
          ) : error ? (
            <ErrorBanner
              title="Catalog Search Failed"
              message={error}
              onRetry={fetchFilteredProducts}
            />
          ) : sortedProducts.length === 0 ? (
            <EmptyState
              title="No matching electronics found"
              description="Adjust your price range, category, or search keywords to see more items."
              action={
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-5 py-2.5 rounded-full bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <>
              <p className="text-xs text-slate-500 font-medium mb-4">
                Showing {sortedProducts.length} product{sortedProducts.length === 1 ? '' : 's'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {sortedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
