import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaBrain, FaFire, FaInfoCircle, FaUsers } from 'react-icons/fa';
import { aiApi } from '../../services/aiApi';
import { useAuth } from '../../context/hooks';
import { resolveMlRecommendationsToCatalog } from '../../utils/productMedia';
import ProductCard from '../Products/ProductCard';
import { ErrorBanner, ProductGridSkeleton } from '../Common/States';

const MODES = [
  { id: 'hybrid', label: 'Hybrid Personalized', icon: FaBrain, desc: 'CF (60%) + Content (25%) + Popularity (15%)' },
  { id: 'collaborative', label: 'Collaborative Filtering', icon: FaUsers, desc: 'Sparse TF-IDF Item-KNN co-occurrence' },
  { id: 'popular', label: 'Trending & Popular', icon: FaFire, desc: 'Weighted views, cart additions & purchases' },
];

export default function RecommendationSection({ catalogProducts = [], title = 'AI Tech Recommendations' }) {
  const { user } = useAuth();
  const [mode, setMode] = useState('hybrid');
  const [mlUserId, setMlUserId] = useState(() => (user?.id ? String(user.id) : '0'));
  const [mlData, setMlData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user?.id) {
      setMlUserId(String(user.id));
    }
  }, [user?.id]);

  const fetchRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let resp;
      if (mode === 'popular') {
        resp = await aiApi.getPopularRecommendations(4);
      } else if (mode === 'collaborative') {
        resp = await aiApi.getCollaborativeRecommendations(mlUserId || '0', 4);
      } else {
        resp = await aiApi.getHybridRecommendations(mlUserId || '0', 4);
      }
      setMlData(resp);
    } catch (err) {
      setError(
        err.message ||
          'ML Recommendation Service (port 8001) is currently offline. Start shopmate-ml with uvicorn app.api:app --port 8001.'
      );
      setMlData(null);
    } finally {
      setLoading(false);
    }
  }, [mode, mlUserId]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  const resolvedItems = useMemo(
    () => resolveMlRecommendationsToCatalog(mlData, catalogProducts),
    [mlData, catalogProducts]
  );

  const activeModeMeta = MODES.find((m) => m.id === mode);

  return (
    <section className="py-14 bg-gradient-to-b from-indigo-50/60 to-transparent border-y border-slate-200/80">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100 px-3 py-1 rounded-full">
              <FaBrain /> Python ML Recommendation Engine
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">{title}</h2>
            <p className="text-sm text-slate-500 mt-1">{activeModeMeta?.desc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon /> {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* User ID selector for testing RetailRocket warm user vs cold-start fallback */}
        {mode !== 'popular' && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/90 rounded-2xl px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <FaInfoCircle className="text-indigo-600 shrink-0" />
              <span>
                Querying ML engine for user ID{' '}
                <strong className="text-slate-900">{mlUserId}</strong>
                {mlData?.fallback_used && ' (cold-start user → popularity fallback active)'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Test profile:</span>
              <button
                type="button"
                onClick={() => setMlUserId('0')}
                className={`px-2.5 py-1 rounded-lg border font-semibold ${
                  mlUserId === '0'
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                Sample Warm User (0)
              </button>
              {user?.id && (
                <button
                  type="button"
                  onClick={() => setMlUserId(String(user.id))}
                  className={`px-2.5 py-1 rounded-lg border font-semibold ${
                    mlUserId === String(user.id)
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  My User (#{user.id})
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <ProductGridSkeleton count={4} />
        ) : error ? (
          <ErrorBanner
            title="ML Recommendations Unavailable"
            message={error}
            onRetry={fetchRecommendations}
          />
        ) : resolvedItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
            ML service responded with {mlData?.recommendations?.length || 0} recommendations, but no
            catalog products are loaded from product-service yet to display them.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {resolvedItems.map(({ product, mlMeta }) => (
              <ProductCard
                key={`${mode}-${product.id}-${mlMeta.rawProductId}`}
                product={product}
                badge={
                  mode === 'popular'
                    ? 'Popular'
                    : mlMeta.fallback_used
                      ? 'Popular Pick'
                      : mode === 'collaborative'
                        ? 'CF Match'
                        : 'AI Pick'
                }
                mlMeta={mlMeta}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
