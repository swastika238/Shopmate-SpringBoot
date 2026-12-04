import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaMinus, FaPlus, FaShoppingBasket, FaTimes, FaTrash } from 'react-icons/fa';
import { useCart } from '../../context/hooks';
import { resolveProductImage } from '../../utils/productMedia';

export default function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, subtotal, totalItems } =
    useCart();
  const navigate = useNavigate();

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={closeDrawer}
      />

      {/* Drawer */}
      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="px-6 py-5 border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FaShoppingBasket className="text-orange-500 text-xl" />
            <h2 className="text-lg font-bold text-zinc-900">Your Cart ({totalItems})</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="p-2 rounded-full hover:bg-stone-100 text-zinc-500"
            aria-label="Close cart drawer"
          >
            <FaTimes />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto rounded-full bg-orange-50 text-orange-500 flex items-center justify-center text-2xl mb-4">
                <FaShoppingBasket />
              </div>
              <p className="font-semibold text-zinc-800">Your cart is empty</p>
              <p className="text-sm text-slate-500 mt-1">
                Explore flagship smartphones, developer laptops, ANC audio, and fast-charging gear.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate('/products');
                }}
                className="mt-5 px-5 py-2.5 rounded-full bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition"
              >
                Explore Electronics
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.productId}
                className="flex items-center gap-4 p-3 rounded-2xl border border-stone-200/80 bg-stone-50/60"
              >
                <img
                  src={resolveProductImage(item)}
                  alt={item.name}
                  className="w-16 h-16 object-contain rounded-xl bg-white p-1.5 border border-stone-100 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/products/${item.productId}`}
                    onClick={closeDrawer}
                    className="font-semibold text-sm text-zinc-900 hover:text-orange-600 truncate block"
                  >
                    {item.name}
                  </Link>
                  <p className="text-orange-600 font-bold text-sm mt-0.5">
                    ${Number(item.price).toFixed(2)}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                      className="w-7 h-7 rounded-lg bg-white border border-stone-300 flex items-center justify-center text-xs hover:bg-stone-100"
                      aria-label="Decrease quantity"
                    >
                      <FaMinus />
                    </button>
                    <span className="text-sm font-semibold w-6 text-center">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                      disabled={item.quantity >= item.stockQuantity}
                      className="w-7 h-7 rounded-lg bg-white border border-stone-300 flex items-center justify-center text-xs hover:bg-stone-100 disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <FaPlus />
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-zinc-900">
                    ${(Number(item.price) * item.quantity).toFixed(2)}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeItem(item.productId)}
                    className="mt-2 text-xs text-zinc-400 hover:text-red-500 p-1"
                    aria-label={`Remove ${item.name}`}
                  >
                    <FaTrash />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-stone-200 bg-stone-50 space-y-4">
            <div className="flex items-center justify-between text-base">
              <span className="text-zinc-600 font-medium">Subtotal</span>
              <span className="text-xl font-extrabold text-zinc-900">${subtotal.toFixed(2)}</span>
            </div>
            <p className="text-xs text-zinc-500">
              Cart stored locally; stock & order totals are verified live at checkout.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/cart"
                onClick={closeDrawer}
                className="text-center py-3 rounded-xl border border-stone-300 bg-white font-semibold text-sm text-zinc-800 hover:bg-stone-100 transition"
              >
                View Cart
              </Link>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate('/checkout');
                }}
                className="py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
