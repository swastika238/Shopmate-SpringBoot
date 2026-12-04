import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  FaCheckCircle,
  FaCreditCard,
  FaExclamationTriangle,
  FaLock,
  FaShoppingBag,
} from 'react-icons/fa';
import { useAuth, useCart, useToast } from '../context/hooks';
import { shopmateApi } from '../services/shopmateApi';
import { ErrorBanner, LoadingSpinner, StatusBadge } from '../components/Common/States';

const PAYMENT_METHODS = [
  { id: 'CARD', label: 'Credit / Debit Card', desc: 'Instant card authorization' },
  { id: 'KHALTI', label: 'Khalti Wallet', desc: 'Digital wallet payment' },
  { id: 'ESEWA', label: 'eSewa', desc: 'Mobile wallet checkout' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', desc: 'Direct bank settlement' },
];

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const existingOrderId = searchParams.get('orderId');

  const { user } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [paymentResult, setPaymentResult] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CARD');
  const [simulateFailure, setSimulateFailure] = useState(false);

  const [loadingOrder, setLoadingOrder] = useState(Boolean(existingOrderId));
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!existingOrderId) return;
    setLoadingOrder(true);
    setError(null);
    shopmateApi
      .getOrderById(existingOrderId)
      .then((data) => setOrder(data))
      .catch((err) => setError(err.message || 'Could not load order for payment'))
      .finally(() => setLoadingOrder(false));
  }, [existingOrderId]);

  const handlePlaceOrder = async () => {
    if (items.length === 0) return;
    setSubmittingOrder(true);
    setError(null);
    try {
      const created = await shopmateApi.placeOrder(items);
      setOrder(created);
      clearCart();
      showToast(`Order #${created.id} placed! Proceed to payment.`);
    } catch (err) {
      setError(err.message || 'Failed to place order');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    if (!order) return;
    setSubmittingPayment(true);
    setError(null);
    setPaymentResult(null);

    try {
      const payment = await shopmateApi.payOrder({
        orderId: order.id,
        method: paymentMethod,
        simulateFailure,
      });
      setPaymentResult(payment);
      const updatedOrder = await shopmateApi.getOrderById(order.id).catch(() => ({
        ...order,
        status: 'PAID',
      }));
      setOrder(updatedOrder);
      showToast(`Payment succeeded (${payment.transactionId})`);
    } catch (err) {
      // PaymentController returns 402 PaymentResponse when simulateFailure=true
      if (err.status === 402 && err.data) {
        setPaymentResult(err.data);
        setError(err.data.failureReason || 'Payment failed (402). You can retry below.');
      } else {
        setError(err.message || 'Payment processing failed');
      }
    } finally {
      setSubmittingPayment(false);
    }
  };

  if (loadingOrder) {
    return (
      <div className="max-w-[900px] mx-auto px-6 py-16">
        <LoadingSpinner label="Loading order details..." />
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-6 lg:px-10 py-10 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
          Secure Checkout · Spring Boot Order & Payment Services
        </span>
        <h1 className="text-3xl font-extrabold text-zinc-900 mt-1">
          {order ? `Complete Payment for Order #${order.id}` : 'Review & Place Order'}
        </h1>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-stone-200 text-xs sm:text-sm font-semibold">
        <div className={`flex items-center gap-2 ${!order ? 'text-orange-600' : 'text-emerald-600'}`}>
          <FaShoppingBag /> 1. Place Order
        </div>
        <div
          className={`flex items-center gap-2 ${
            order && paymentResult?.status !== 'SUCCESS'
              ? 'text-orange-600'
              : paymentResult?.status === 'SUCCESS'
                ? 'text-emerald-600'
                : 'text-zinc-400'
          }`}
        >
          <FaCreditCard /> 2. Payment
        </div>
        <div
          className={`flex items-center gap-2 ${
            paymentResult?.status === 'SUCCESS' ? 'text-emerald-600' : 'text-zinc-400'
          }`}
        >
          <FaCheckCircle /> 3. Confirmed
        </div>
      </div>

      {error && <ErrorBanner title="Checkout Notice" message={error} />}

      {/* Payment Completed View */}
      {paymentResult?.status === 'SUCCESS' && order ? (
        <div className="bg-white rounded-3xl border border-emerald-200 p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-3xl">
            <FaCheckCircle />
          </div>
          <h2 className="text-2xl font-extrabold text-zinc-900">Payment Successful!</h2>
          <p className="text-sm text-zinc-600 max-w-md mx-auto">
            Order <strong>#{order.id}</strong> is now <strong>{order.status}</strong>. Transaction ID:{' '}
            <code className="bg-stone-100 px-2 py-0.5 rounded font-mono text-xs">
              {paymentResult.transactionId}
            </code>
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-3">
            <Link
              to={`/orders/${order.id}`}
              className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition"
            >
              Track Order #{order.id}
            </Link>
            <Link
              to="/products"
              className="px-6 py-3 rounded-xl border border-stone-300 text-zinc-800 font-semibold text-sm hover:bg-stone-50 transition"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      ) : !order ? (
        /* Step 1: Place Order */
        items.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-4">
            <p className="font-semibold text-zinc-700">Your cart is empty.</p>
            <Link
              to="/products"
              className="inline-block px-6 py-3 rounded-full bg-orange-500 text-white font-bold text-sm"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-8">
            <div className="md:col-span-2 bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
              <div className="border-b border-stone-200 pb-4">
                <h2 className="font-bold text-lg text-zinc-900">Account Details</h2>
                <p className="text-sm text-zinc-600 mt-1">
                  Ordering as <strong>{user?.name}</strong> ({user?.email})
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Note: <code className="text-[11px]">order-service</code> accepts{' '}
                  <code className="text-[11px]">items: [&#123;productId, quantity&#125;]</code> and calculates totals & stock server-side.
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-sm uppercase text-zinc-500">Items in Order</h3>
                {items.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between py-2 border-b border-stone-100 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-zinc-900">{item.name}</p>
                      <p className="text-xs text-zinc-500">
                        Qty {item.quantity} × ${Number(item.price).toFixed(2)}
                      </p>
                    </div>
                    <p className="font-bold text-zinc-900">
                      ${(Number(item.price) * item.quantity).toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-stone-200 p-6 h-fit space-y-4">
              <h2 className="font-bold text-lg text-zinc-900">Order Total</h2>
              <div className="flex justify-between text-2xl font-extrabold text-orange-600">
                <span>Total</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <button
                type="button"
                disabled={submittingOrder}
                onClick={handlePlaceOrder}
                className="w-full py-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:bg-stone-300 text-white font-bold shadow-sm transition"
              >
                {submittingOrder ? 'Placing Order...' : 'Place Order & Continue to Pay'}
              </button>
            </div>
          </div>
        )
      ) : (
        /* Step 2: Payment Form */
        <div className="grid md:grid-cols-3 gap-8">
          <form
            onSubmit={handlePayment}
            className="md:col-span-2 bg-white rounded-2xl border border-stone-200 p-6 space-y-6"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h2 className="font-bold text-lg text-zinc-900">Select Payment Method</h2>
                <p className="text-xs text-zinc-500">
                  Order #{order.id} · Status: <StatusBadge status={order.status} />
                </p>
              </div>
              <FaLock className="text-emerald-600" />
            </div>

            {order.status !== 'PENDING' ? (
              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-sm text-zinc-700">
                This order is currently <strong>{order.status}</strong> and does not require
                payment.{' '}
                <button
                  type="button"
                  onClick={() => navigate(`/orders/${order.id}`)}
                  className="text-orange-600 font-semibold underline"
                >
                  View order details
                </button>
              </div>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  {PAYMENT_METHODS.map((m) => (
                    <label
                      key={m.id}
                      className={`p-4 rounded-2xl border cursor-pointer transition flex flex-col gap-1 ${
                        paymentMethod === m.id
                          ? 'border-orange-500 bg-orange-50/70'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-zinc-900">{m.label}</span>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={m.id}
                          checked={paymentMethod === m.id}
                          onChange={() => setPaymentMethod(m.id)}
                          className="text-orange-500 focus:ring-orange-500"
                        />
                      </div>
                      <span className="text-xs text-zinc-500">{m.desc}</span>
                    </label>
                  ))}
                </div>

                {/* Matches PaymentRequest.simulateFailure for testing 402 flow */}
                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => setSimulateFailure(e.target.checked)}
                    className="mt-0.5 rounded text-amber-600"
                  />
                  <span>
                    <strong>Test Failure Mode (simulateFailure):</strong> Triggers{' '}
                    <code>payment-service</code> HTTP 402 failure handling and retry workflow.
                  </span>
                </label>

                {paymentResult?.status === 'FAILED' && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                    <FaExclamationTriangle className="shrink-0" />
                    Last attempt failed: {paymentResult.failureReason} — uncheck test mode and retry.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 text-white font-bold shadow-sm transition"
                >
                  {submittingPayment
                    ? 'Processing Payment...'
                    : `Pay $${Number(order.totalAmount).toFixed(2)} via ${paymentMethod}`}
                </button>
              </>
            )}
          </form>

          <div className="bg-white rounded-2xl border border-stone-200 p-6 h-fit space-y-4">
            <h3 className="font-bold text-zinc-900">Order #{order.id} Summary</h3>
            <div className="space-y-2 text-sm border-b border-stone-200 pb-4">
              {order.items?.map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span className="text-zinc-600">
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-semibold">
                    ${(Number(item.price) * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xl font-extrabold text-orange-600">
              <span>Amount Due</span>
              <span>${Number(order.totalAmount).toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
