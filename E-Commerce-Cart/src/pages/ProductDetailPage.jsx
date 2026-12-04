import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  FaArrowLeft,
  FaCartPlus,
  FaCheckCircle,
  FaInfoCircle,
  FaMinus,
  FaPlus,
  FaStar,
} from 'react-icons/fa';
import { shopmateApi } from '../services/shopmateApi';
import { aiApi } from '../services/aiApi';
import { useCart, useToast } from '../context/hooks';
import {
  resolveMlRecommendationsToCatalog,
  resolveProductImage,
} from '../utils/productMedia';
import ProductCard from '../components/Products/ProductCard';
import { ErrorBanner, LoadingSpinner } from '../components/Common/States';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem, openDrawer } = useCart();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [similarMl, setSimilarMl] = useState(null);
  const [mlError, setMlError] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError(null);
    setMlError(null);
    try {
      const [prod, allProds] = await Promise.all([
        shopmateApi.getProductById(id),
        shopmateApi.getProducts().catch(() => []),
      ]);
      setProduct(prod);
      setCatalog(Array.isArray(allProds) ? allProds : []);
      setQty(1);

      try {
        const mlResp = await aiApi.getSimilarRecommendations(id, 4);
        setSimilarMl(mlResp);
      } catch (err) {
        setMlError(err.message || 'ML similarity endpoint unreachable');
        setSimilarMl(null);
      }
    } catch (err) {
      setError(err.message || 'Unable to load product details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const similarProducts = useMemo(() => {
    const others = catalog.filter((p) => String(p.id) !== String(id));
    if (similarMl?.recommendations?.length > 0) {
      return resolveMlRecommendationsToCatalog(similarMl, others);
    }
    if (!product) return [];
    return others
      .filter((p) => p.category && p.category === product.category)
      .slice(0, 4)
      .map((p) => ({ product: p, mlMeta: null }));
  }, [similarMl, catalog, id, product]);

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-16">
        <LoadingSpinner label="Loading product details..." />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-[1000px] mx-auto px-6 py-16 space-y-4">
        <Link to="/products" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600">
          <FaArrowLeft /> Back to Products
        </Link>
        <ErrorBanner title="Product Not Found" message={error} onRetry={loadProduct} />
      </div>
    );
  }

  const stock = product.stockQuantity ?? product.stock ?? 0;
  const outOfStock = stock <= 0;
  const features = Array.isArray(product.features) ? product.features : [];

  return (
    <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-10 space-y-14">
      <Link
        to="/products"
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition"
      >
        <FaArrowLeft /> Back to Electronics Catalog
      </Link>

      {/* Main Product Panel */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-10 grid md:grid-cols-2 gap-10 items-center shadow-sm">
        <div className="bg-slate-50 rounded-2xl p-8 flex items-center justify-center min-h-[340px]">
          <img
            src={resolveProductImage(product)}
            alt={product.name}
            className="max-h-72 object-contain"
          />
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              {product.category || 'electronics'}
            </span>
            {product.brand && (
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                {product.brand}
              </span>
            )}
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                outOfStock ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {outOfStock ? 'Out of Stock' : `${stock} units available`}
            </span>
            {product.rating != null && (
              <span className="inline-flex items-center gap-1 text-xs font-bold bg-amber-50 text-amber-700 px-3 py-1 rounded-full">
                <FaStar className="text-amber-400" /> {Number(product.rating).toFixed(1)} / 5.0
              </span>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900">{product.name}</h1>

          <p className="text-3xl font-extrabold text-indigo-600">
            ${Number(product.price).toFixed(2)}
          </p>

          <p className="text-slate-600 leading-relaxed">
            {product.description || 'No description provided for this item.'}
          </p>

          {features.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Key Specifications & Features
              </h3>
              <div className="flex flex-wrap gap-2">
                {features.map((feat) => (
                  <span
                    key={feat}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700"
                  >
                    <FaCheckCircle className="text-indigo-600" /> {feat}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Quantity + Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-4">
            <div className="flex items-center border border-slate-300 rounded-xl bg-slate-50">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-3 text-slate-700 hover:bg-slate-200 rounded-l-xl"
                aria-label="Decrease quantity"
              >
                <FaMinus size={12} />
              </button>
              <span className="px-4 font-bold text-sm">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                disabled={outOfStock || qty >= stock}
                className="px-3.5 py-3 text-slate-700 hover:bg-slate-200 rounded-r-xl disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <FaPlus size={12} />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                addItem(product, qty);
                showToast(`Added ${qty} × ${product.name} to cart`);
                openDrawer();
              }}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold py-3.5 px-6 rounded-xl shadow-sm transition"
            >
              <FaCartPlus /> {outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                addItem(product, qty);
                navigate('/checkout');
              }}
              className="py-3.5 px-6 rounded-xl border border-slate-900 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:border-slate-300 text-white font-bold transition"
            >
              Buy Now
            </button>
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <FaInfoCircle className="text-indigo-600 mt-0.5 shrink-0" />
            <span>
              Product rating is served from <code className="text-[11px]">product-service</code>.
              Customer review submission & wishlist persistence endpoints are not implemented in
              the backend.
            </span>
          </div>
        </div>
      </div>

      {/* Similar Products (Content-Based ML + Category Fallback) */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">Related Electronics</h2>
            <p className="text-sm text-slate-500">
              {similarMl?.recommendations?.length
                ? 'Powered by shopmate-ml Content-Based Filtering (/recommendations/similar)'
                : `Related items in "${product.category}"`}
            </p>
          </div>
          {mlError && (
            <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full">
              ML Service offline — showing category matches
            </span>
          )}
        </div>

        {similarProducts.length === 0 ? (
          <p className="text-sm text-slate-500">No similar products found in catalog yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similarProducts.map(({ product: simProd, mlMeta }) => (
              <ProductCard
                key={simProd.id}
                product={simProd}
                badge={mlMeta ? 'Similar (ML)' : 'Same Category'}
                mlMeta={mlMeta}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
