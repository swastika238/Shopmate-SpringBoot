import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight } from 'react-icons/fa';
import Heading from '../Heading/Heading';
import ProductCard from './ProductCard';
import { shopmateApi } from '../../services/shopmateApi';
import { EmptyState, ErrorBanner, ProductGridSkeleton } from '../Common/States';

const Products = ({
  preloadedProducts = null,
  preloadedCategories = null,
  preloadedLoading = false,
  preloadedError = null,
  onRetry = null,
}) => {
  const [products, setProducts] = useState(preloadedProducts || []);
  const [categories, setCategories] = useState(preloadedCategories || []);
  const [activeTab, setActiveTab] = useState('All');
  const [loading, setLoading] = useState(preloadedProducts === null ? true : preloadedLoading);
  const [error, setError] = useState(preloadedError);

  const loadCatalog = useCallback(async () => {
    if (onRetry) {
      onRetry();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        shopmateApi.getProducts(),
        shopmateApi.getCategories(),
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (err) {
      setError(err.message || 'Unable to connect to product-service');
    } finally {
      setLoading(false);
    }
  }, [onRetry]);

  useEffect(() => {
    if (preloadedProducts !== null && preloadedCategories !== null) {
      setProducts(preloadedProducts);
      setCategories(preloadedCategories);
      setLoading(preloadedLoading);
      setError(preloadedError);
      return;
    }
    loadCatalog();
  }, [preloadedProducts, preloadedCategories, preloadedLoading, preloadedError, loadCatalog]);

  const filteredProducts =
    activeTab === 'All'
      ? products
      : products.filter((p) => String(p.category || '').toLowerCase() === activeTab.toLowerCase());

  return (
    <section className="py-16">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="md:text-left">
            <Heading highlight="Featured" heading="Electronics" />
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-700 self-center md:self-auto"
          >
            View Full Catalog & Filters <FaArrowRight />
          </Link>
        </div>

        {/* Category Tabs */}
        {categories.length > 0 && (
          <div className="flex flex-wrap justify-center md:justify-start gap-3 mt-8">
            <button
              type="button"
              onClick={() => setActiveTab('All')}
              className={`px-5 py-2 text-sm font-semibold rounded-full transition ${
                activeTab === 'All'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => {
              const isActive = activeTab.toLowerCase() === cat.slug.toLowerCase();
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.slug)}
                  className={`px-5 py-2 text-sm font-semibold rounded-full transition ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Products Grid */}
        <div className="mt-10">
          {loading ? (
            <ProductGridSkeleton count={4} />
          ) : error ? (
            <ErrorBanner
              title="Failed to load store products"
              message={error}
              onRetry={loadCatalog}
            />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title="No products in this category"
              description="Try selecting another category or view the full electronics catalog."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.slice(0, 8).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Products;
