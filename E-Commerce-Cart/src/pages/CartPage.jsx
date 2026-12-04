import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaArrowRight, FaMinus, FaPlus, FaShoppingBasket, FaTrash } from 'react-icons/fa';
import { useCart } from '../context/hooks';
import { resolveProductImage } from '../utils/productMedia';
import { EmptyState } from '../components/Common/States';

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, subtotal, totalItems } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="max-w-[900px] mx-auto px-6 py-16">
        <EmptyState
          icon={FaShoppingBasket}
          title="Your shopping cart is empty"
          description="Explore smartphones, laptops, audio, and accessories and add them to your cart."
          action={
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 transition"
            >
              Browse Electronics <FaArrowRight />
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1300px] mx-auto px-6 lg:px-10 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-zinc-900">Shopping Cart</h1>
          <p className="text-sm text-zinc-500 mt-1">{totalItems} item(s) ready for checkout</p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="text-sm font-semibold text-red-600 hover:underline"
        >
          Clear Cart
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <div
              key={item.productId}
              className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col sm:flex-row sm:items-center gap-5"
            >
              <img
                src={resolveProductImage(item)}
                alt={item.name}
                className="w-20 h-20 object-contain rounded-xl bg-stone-50 p-2 border border-stone-100 shrink-0"
              />
              <div className="flex-1">
                <Link
                  to={`/products/${item.productId}`}
                  className="text-lg font-bold text-zinc-900 hover:text-orange-600"
                >
                  {item.name}
                </Link>
                <p className="text-xs text-zinc-500 uppercase mt-0.5">{item.category}</p>
                <p className="text-orange-600 font-extrabold mt-1">
                  ${Number(item.price).toFixed(2)} each
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center border border-stone-300 rounded-xl bg-stone-50">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                    className="p-2.5 hover:bg-stone-200 rounded-l-xl"
                    aria-label="Decrease quantity"
                  >
                    <FaMinus size={11} />
                  </button>
                  <span className="px-4 font-bold text-sm">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    disabled={item.quantity >= item.stockQuantity}
                    className="p-2.5 hover:bg-stone-200 rounded-r-xl disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <FaPlus size={11} />
                  </button>
                </div>

                <p className="w-24 text-right font-extrabold text-zinc-900">
                  ${(Number(item.price) * item.quantity).toFixed(2)}
                </p>

                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  className="p-2 text-zinc-400 hover:text-red-600"
                  aria-label={`Remove ${item.name}`}
                >
                  <FaTrash />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 h-fit space-y-5">
          <h2 className="text-xl font-bold text-zinc-900">Order Summary</h2>
          <div className="space-y-3 text-sm border-b border-stone-200 pb-4">
            <div className="flex justify-between text-zinc-600">
              <span>Items ({totalItems})</span>
              <span className="font-semibold text-zinc-900">${subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>Backend Stock Validation</span>
              <span className="text-emerald-600 font-semibold">Live on Order</span>
            </div>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-bold text-zinc-900">Estimated Total</span>
            <span className="text-2xl font-extrabold text-orange-600">${subtotal.toFixed(2)}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="w-full py-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold shadow-sm transition flex items-center justify-center gap-2"
          >
            Proceed to Checkout <FaArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}
