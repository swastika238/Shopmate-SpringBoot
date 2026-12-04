import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaBell,
  FaBoxOpen,
  FaCreditCard,
  FaInfoCircle,
  FaUserCircle,
} from 'react-icons/fa';
import { useAuth } from '../context/hooks';
import { shopmateApi } from '../services/shopmateApi';
import { ErrorBanner, LoadingSpinner, StatusBadge } from '../components/Common/States';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [, ordList, payList, notifList] = await Promise.all([
        refreshUser(),
        shopmateApi.getMyOrders().catch(() => []),
        shopmateApi.getMyPayments().catch(() => []),
        shopmateApi.getMyNotifications().catch(() => []),
      ]);
      setOrders(Array.isArray(ordList) ? ordList : []);
      setPayments(Array.isArray(payList) ? payList : []);
      setNotifications(Array.isArray(notifList) ? notifList : []);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [refreshUser]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-6 py-16">
        <LoadingSpinner label="Loading your profile & dashboard..." />
      </div>
    );
  }

  const totalSpent = payments
    .filter((p) => p.status === 'SUCCESS')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="max-w-[1200px] mx-auto px-6 lg:px-10 py-10 space-y-8">
      {error && <ErrorBanner title="Dashboard Error" message={error} onRetry={loadDashboard} />}

      {/* Profile Header */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center text-3xl">
            <FaUserCircle />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-zinc-900">{user?.name}</h1>
              <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {user?.role}
              </span>
            </div>
            <p className="text-sm text-zinc-500 mt-0.5">{user?.email}</p>
            <p className="text-xs text-zinc-400 mt-0.5">User ID: #{user?.id}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/orders"
            className="px-4 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition"
          >
            View All Orders
          </Link>
          <Link
            to="/products"
            className="px-4 py-2.5 rounded-xl border border-stone-300 text-zinc-800 text-sm font-semibold hover:bg-stone-50 transition"
          >
            Continue Shopping
          </Link>
        </div>
      </div>

      <div className="flex items-start gap-2.5 text-xs text-zinc-500 bg-white border border-stone-200 rounded-2xl p-4">
        <FaInfoCircle className="text-orange-500 mt-0.5 shrink-0" />
        <span>
          Account details are fetched live from <code>GET /api/auth/me</code>. Profile editing
          and saved shipping address endpoints are not implemented in <code>auth-service</code>.
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-stone-200 p-6">
          <div className="flex items-center justify-between text-zinc-500 text-sm font-semibold">
            <span>Total Orders</span>
            <FaBoxOpen className="text-orange-500" />
          </div>
          <p className="text-3xl font-extrabold text-zinc-900 mt-2">{orders.length}</p>
          <Link to="/orders" className="text-xs font-semibold text-orange-600 hover:underline mt-2 inline-block">
            Track orders →
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-6">
          <div className="flex items-center justify-between text-zinc-500 text-sm font-semibold">
            <span>Total Paid</span>
            <FaCreditCard className="text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-zinc-900 mt-2">${totalSpent.toFixed(2)}</p>
          <p className="text-xs text-zinc-400 mt-2">
            {payments.filter((p) => p.status === 'SUCCESS').length} successful transaction(s)
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-6">
          <div className="flex items-center justify-between text-zinc-500 text-sm font-semibold">
            <span>Notifications</span>
            <FaBell className="text-amber-500" />
          </div>
          <p className="text-3xl font-extrabold text-zinc-900 mt-2">{notifications.length}</p>
          <Link to="/notifications" className="text-xs font-semibold text-orange-600 hover:underline mt-2 inline-block">
            View inbox →
          </Link>
        </div>
      </div>

      {/* Recent Orders & Payments */}
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-zinc-900">Recent Orders</h2>
            <Link to="/orders" className="text-xs font-bold text-orange-600 hover:underline">
              See all
            </Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">No orders placed yet.</p>
          ) : (
            <div className="space-y-3">
              {orders.slice(0, 5).map((ord) => (
                <Link
                  key={ord.id}
                  to={`/orders/${ord.id}`}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-stone-200/80 hover:border-orange-300 transition"
                >
                  <div>
                    <p className="font-bold text-sm text-zinc-900">Order #{ord.id}</p>
                    <p className="text-xs text-zinc-500">
                      {ord.items?.length || 0} item(s) ·{' '}
                      {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : ''}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-bold text-sm text-zinc-900">
                      ${Number(ord.totalAmount).toFixed(2)}
                    </p>
                    <StatusBadge status={ord.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
          <h2 className="font-bold text-lg text-zinc-900">Payment History</h2>
          {payments.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">No payments recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {payments.slice(0, 5).map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-stone-200/80"
                >
                  <div>
                    <p className="font-bold text-sm text-zinc-900">
                      Order #{pay.orderId} · {pay.method}
                    </p>
                    <p className="text-xs text-zinc-500 font-mono">
                      {pay.transactionId || pay.failureReason || 'No reference'}
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-bold text-sm text-zinc-900">
                      ${Number(pay.amount).toFixed(2)}
                    </p>
                    <StatusBadge status={pay.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
