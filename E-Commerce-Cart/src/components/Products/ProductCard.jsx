import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FaCartPlus, FaStar } from 'react-icons/fa';
import { useCart, useToast } from '../../context/hooks';
import { resolveProductImage } from '../../utils/productMedia';

const FALLBACK_TECH_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="20" fill="#eef2ff"/><rect x="34" y="24" width="52" height="72" rx="8" stroke="#4f46e5" stroke-width="5"/><circle cx="60" cy="82" r="4" fill="#4f46e5"/></svg>'
  );

const ProductCard = ({ product, badge = null, mlMeta = null }) => {
  const { addItem, openDrawer } = useCart();
  const { showToast } = useToast();
  const [imgFailed, setImgFailed] = useState(false);

  const stock = typeof product.stockQuantity === 'number' ? product.stockQuantity : product.stock ?? 0;
  const outOfStock = stock <= 0;
  const rating = product.rating != null ? Number(product.rating).toFixed(1) : null;
  const imgSrc = imgFailed ? FALLBACK_TECH_SVG : resolveProductImage(product);

  const handleAddToCart = (e) => {
    e.preventDefault();
    if (outOfStock) return;
    addItem(product, 1);
    showToast(`${product.name} added to cart`);
    openDrawer();
  };

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-col justify-between hover:shadow-xl hover:border-indigo-300 transition-all duration-300 relative">
      {/* Top badges */}
      <div className="flex items-center justify-between gap-2 mb-2 min-h-[24px]">
        <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 truncate">
          {product.category || 'electronics'}
        </span>
        {badge ? (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200 shrink-0">
            {badge}
          </span>
        ) : (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
              outOfStock
                ? 'bg-red-50 text-red-600'
                : stock <= 10
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            {outOfStock ? 'Out of stock' : `${stock} in stock`}
          </span>
        )}
      </div>

      {/* Product Image */}
      <Link
        to={`/products/${product.id}`}
        className="block rounded-xl bg-slate-50 p-4 my-1 flex items-center justify-center h-44 overflow-hidden"
      >
        <img
          src={imgSrc}
          alt={product.name}
          onError={() => setImgFailed(true)}
          className="h-36 w-36 object-contain group-hover:scale-105 transition-transform duration-300"
        />
      </Link>

      {/* Content */}
      <div className="mt-3 flex-1 flex flex-col">
        <Link
          to={`/products/${product.id}`}
          className="text-base font-bold text-slate-900 hover:text-indigo-600 transition line-clamp-1"
        >
          {product.name}
        </Link>

        {product.brand && (
          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
            Brand: {product.brand}
          </p>
        )}

        {product.description && (
          <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[32px]">
            {product.description}
          </p>
        )}

        <div className="flex items-center justify-between mt-3">
          <p className="text-lg font-extrabold text-indigo-600">
            ${Number(product.price || 0).toFixed(2)}
          </p>
          {rating && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
              <FaStar className="text-amber-400" /> {rating}
            </span>
          )}
        </div>

        {mlMeta && (
          <p className="text-[11px] text-cyan-800 bg-cyan-50/80 rounded-lg px-2 py-1 mt-2 truncate">
            ML {mlMeta.algorithm} score: {(Number(mlMeta.score) || 0).toFixed(2)}
            {!mlMeta.directMatch ? ` (item #${mlMeta.rawProductId})` : ''}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 mt-4">
          <Link
            to={`/products/${product.id}`}
            className="text-center py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            View Details
          </Link>
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAddToCart}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-semibold transition"
          >
            <FaCartPlus /> {outOfStock ? 'Sold Out' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
