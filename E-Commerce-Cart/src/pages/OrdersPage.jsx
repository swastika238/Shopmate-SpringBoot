import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBoxOpen, FaCreditCard, FaTimesCircle } from 'react-icons/fa';
import { shopmateApi } from '../services/shopmateApi';
import { useToast } from '../context/hooks';
import { EmptyState, ErrorBanner, LoadingSpinner, StatusBadge } from '../components/Common/States';

const STATUS_TABS = ['ALL', 'PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

export default function OrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await shopmateApi.getMyOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancel = async (orderId) => {
    setCancellingId(orderId);
    try {
      const updated = await shopmateApi.cancelOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(`Order #${orderId} cancelled and stock restored.`);
    } catch (err) {
      showToast(err.message || 'Failed to cancel order', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const filtered =
    activeTab === 'ALL' ? orders : orders.filter((o) => String(o.status) === activeTab);

  return (
    <div className="max-w-[1200px] mx-auto px-6 lg:px-10 py-10 space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
          Live Order Management
        </span>
        <h1 className="text-3xl font-extrabold text-zinc-900 mt-1">Order History & Tracking</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setActiveTab(status)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition ${
              activeTab === status
                ? 'bg-orange-500 text-white'
                : 'bg-white border border-stone-200 text-zinc-700 hover:bg-stone-100'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Fetching your orders..." />
      ) : error ? (
        <ErrorBanner title="Could not load orders" message={error} onRetry={loadOrders} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FaBoxOpen}
          title="No orders found"
          description={
            activeTab === 'ALL'
              ? "You haven't placed any orders yet."
              : `No orders with status ${activeTab}.`
          }
          action={
            <Link
              to="/products"
              className="inline-block px-6 py-3 rounded-full bg-orange-500 text-white font-bold text-sm"
            >
              Start Shopping
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-2xl border border-stone-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <Link
                    to={`/orders/${order.id}`}
                    className="text-lg font-extrabold text-zinc-900 hover:text-orange-600"
                  >
                    Order #{order.id}
                  </Link>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-xs text-zinc-500">
                  Placed:{' '}
                  {order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Unknown'}
                </p>
                <p className="text-sm text-zinc-700">
                  {order.items?.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xl font-extrabold text-orange-600 mr-2">
                  ${Number(order.totalAmount).toFixed(2)}
                </p>

                {order.status === 'PENDING' && (
                  <>
                    <Link
                      to={`/checkout?orderId=${order.id}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                    >
                      <FaCreditCard /> Pay Now
                    </Link>
                    <button
                      type="button"
                      disabled={cancellingId === order.id}
                      onClick={() => handleCancel(order.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold transition disabled:opacity-50"
                    >
                      <FaTimesCircle /> {cancellingId === order.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  </>
                )}

                <Link
                  to={`/orders/${order.id}`}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-zinc-800 hover:bg-stone-50 text-xs font-bold transition"
                >
                  View Tracking
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
