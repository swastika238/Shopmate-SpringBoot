import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight } from 'react-icons/fa';
import Heading from '../Heading/Heading';
import { shopmateApi } from '../../services/shopmateApi';
import { resolveCategoryImage } from '../../utils/productMedia';
import { ErrorBanner } from '../Common/States';

const Section = ({
  preloadedCategories = null,
  preloadedLoading = false,
  preloadedError = null,
  onRetry = null,
}) => {
  const [categories, setCategories] = useState(preloadedCategories || []);
  const [loading, setLoading] = useState(preloadedCategories === null ? true : preloadedLoading);
  const [error, setError] = useState(preloadedError);

  const loadCategories = useCallback(async () => {
    if (onRetry) {
      onRetry();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await shopmateApi.getCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Could not load categories from product-service');
    } finally {
      setLoading(false);
    }
  }, [onRetry]);

  useEffect(() => {
    if (preloadedCategories !== null) {
      setCategories(preloadedCategories);
      setLoading(preloadedLoading);
      setError(preloadedError);
      return;
    }
    loadCategories();
  }, [preloadedCategories, preloadedLoading, preloadedError, loadCategories]);

  return (
    <section className="py-16">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
        <Heading highlight="Shop" heading="by Category" />

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-10">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 animate-pulse h-56" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-8">
            <ErrorBanner
              title="Categories unavailable"
              message={error}
              onRetry={loadCategories}
            />
          </div>
        ) : categories.length === 0 ? (
          <p className="text-center text-slate-500 mt-8">No categories found in catalog.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-10">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className="group bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-indigo-300 transition-all flex flex-col items-center text-center"
              >
                <div className="w-32 h-32 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center p-4 mb-4">
                  <img
                    src={resolveCategoryImage(cat)}
                    alt={cat.name}
                    className="w-24 h-24 object-contain group-hover:scale-105 transition-transform"
                  />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{cat.name}</h3>
                <p className="text-xs text-slate-500 mt-1">/{cat.slug}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 group-hover:gap-2.5 transition-all">
                  Browse {cat.name} <FaArrowRight size={12} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Section;
