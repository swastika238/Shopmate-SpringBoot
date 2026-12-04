import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBell } from 'react-icons/fa';
import { shopmateApi } from '../services/shopmateApi';
import { EmptyState, ErrorBanner, LoadingSpinner, StatusBadge } from '../components/Common/States';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await shopmateApi.getMyNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to fetch notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  return (
    <div className="max-w-[1000px] mx-auto px-6 lg:px-10 py-10 space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
          Notification Service
        </span>
        <h1 className="text-3xl font-extrabold text-zinc-900 mt-1">Notifications</h1>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : error ? (
        <ErrorBanner title="Failed to load notifications" message={error} onRetry={loadNotifications} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={FaBell}
          title="No notifications yet"
          description="Order confirmations, cancellations, and payment updates will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-orange-50 text-orange-700">
                    {n.type}
                  </span>
                  <StatusBadge status={n.status} />
                </div>
                <h3 className="font-bold text-zinc-900">{n.subject}</h3>
                <p className="text-sm text-zinc-600">{n.message}</p>
                <p className="text-xs text-zinc-400">
                  {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                </p>
              </div>
              {n.orderId && (
                <Link
                  to={`/orders/${n.orderId}`}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-bold text-zinc-800 hover:bg-stone-50 shrink-0"
                >
                  View Order #{n.orderId}
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
