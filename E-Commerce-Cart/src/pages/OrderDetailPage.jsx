import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FaArrowLeft,
  FaBell,
  FaCheck,
  FaCreditCard,
  FaTimesCircle,
} from 'react-icons/fa';
import { shopmateApi } from '../services/shopmateApi';
import { useToast } from '../context/hooks';
import { ErrorBanner, LoadingSpinner, StatusBadge } from '../components/Common/States';

const STEPS = ['PENDING', 'PAID', 'SHIPPED', 'DELIVERED'];

export default function OrderDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [order, setOrder] = useState(null);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ord, pays, notifs] = await Promise.all([
        shopmateApi.getOrderById(id),
        shopmateApi.getPaymentsForOrder(id).catch(() => []),
        shopmateApi.getNotificationsForOrder(id).catch(() => []),
      ]);
      setOrder(ord);
      setPayments(Array.isArray(pays) ? pays : []);
      setNotifications(Array.isArray(notifs) ? notifs : []);
    } catch (err) {
      setError(err.message || 'Could not load order details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const updated = await shopmateApi.cancelOrder(order.id);
      setOrder(updated);
      showToast(`Order #${order.id} cancelled.`);
      loadOrder();
    } catch (err) {
      showToast(err.message || 'Cannot cancel order', 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1100px] mx-auto px-6 py-16">
        <LoadingSpinner label="Loading order tracking..." />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-[1000px] mx-auto px-6 py-16 space-y-4">
        <Link to="/orders" className="inline-flex items-center gap-2 text-sm font-semibold text-orange-600">
          <FaArrowLeft /> Back to Orders
        </Link>
        <ErrorBanner title="Order Not Found" message={error} onRetry={loadOrder} />
      </div>
    );
  }

  const currentIdx = STEPS.indexOf(order.status);

  return (
    <div className="max-w-[1100px] mx-auto px-6 lg:px-10 py-10 space-y-8">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 hover:text-orange-600"
      >
        <FaArrowLeft /> Back to My Orders
      </Link>

      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900">
                Order #{order.id}
              </h1>
              <StatusBadge status={order.status} />
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Created {order.createdAt ? new Date(order.createdAt).toLocaleString() : ''}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {order.status === 'PENDING' && (
              <>
                <Link
                  to={`/checkout?orderId=${order.id}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition"
                >
                  <FaCreditCard /> Pay Now
                </Link>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-sm font-bold transition"
                >
                  <FaTimesCircle /> {cancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status Stepper */}
        {order.status === 'CANCELLED' ? (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold">
            This order was cancelled and inventory has been restored.
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:gap-4 pt-2">
            {STEPS.map((step, idx) => {
              const reached = currentIdx >= idx;
              return (
                <div key={step} className="flex flex-col items-center text-center gap-2">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${
                      reached
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-100 text-zinc-400 border border-stone-200'
                    }`}
                  >
                    {reached ? <FaCheck /> : idx + 1}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      reached ? 'text-zinc-900' : 'text-zinc-400'
                    }`}
                  >
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Items */}
        <div className="space-y-3 pt-4 border-t border-stone-200">
          <h2 className="font-bold text-sm uppercase text-zinc-500">Order Items</h2>
          {order.items?.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between py-2.5 border-b border-stone-100 text-sm"
            >
              <div>
                <Link
                  to={`/products/${item.productId}`}
                  className="font-bold text-zinc-900 hover:text-orange-600"
                >
                  {item.productName}
                </Link>
                <p className="text-xs text-zinc-500">
                  Qty {item.quantity} × ${Number(item.price).toFixed(2)}
                </p>
              </div>
              <p className="font-extrabold text-zinc-900">
                ${(Number(item.price) * item.quantity).toFixed(2)}
              </p>
            </div>
          ))}
          <div className="flex justify-between pt-2 text-lg font-extrabold text-orange-600">
            <span>Total</span>
            <span>${Number(order.totalAmount).toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Payments & Notifications */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
          <h2 className="font-bold text-zinc-900 flex items-center gap-2">
            <FaCreditCard className="text-emerald-600" /> Payment Records
          </h2>
          {payments.length === 0 ? (
            <p className="text-sm text-zinc-500">No payment attempts yet.</p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-sm">
                <div className="flex justify-between items-center">
                  <span className="font-bold">{p.method}</span>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-xs text-zinc-500 mt-1 font-mono">
                  {p.transactionId || p.failureReason || 'Initiated'}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
          <h2 className="font-bold text-zinc-900 flex items-center gap-2">
            <FaBell className="text-orange-500" /> Order Notifications
          </h2>
          {notifications.length === 0 ? (
            <p className="text-sm text-zinc-500">No notifications recorded for this order.</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-sm">
                <p className="font-bold text-zinc-900">{n.subject}</p>
                <p className="text-xs text-zinc-600 mt-0.5">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
