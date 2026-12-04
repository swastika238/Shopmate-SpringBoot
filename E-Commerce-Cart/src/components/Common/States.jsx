import React from 'react';
import { FaExclamationTriangle, FaInbox, FaRedo } from 'react-icons/fa';

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-zinc-500">
      <div className="w-9 h-9 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="bg-white rounded-2xl p-5 border border-stone-200/80 animate-pulse">
          <div className="h-44 bg-stone-200 rounded-xl mb-4" />
          <div className="h-3 w-20 bg-stone-200 rounded mb-2" />
          <div className="h-5 w-3/4 bg-stone-200 rounded mb-3" />
          <div className="flex justify-between items-center mt-4">
            <div className="h-6 w-16 bg-stone-200 rounded" />
            <div className="h-9 w-24 bg-stone-200 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50/90 p-5 text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <FaExclamationTriangle className="text-red-500 text-xl mt-0.5 shrink-0" />
        <div>
          <h4 className="font-semibold text-sm">{title}</h4>
          {message && <p className="text-sm text-red-700 mt-0.5">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition shrink-0"
        >
          <FaRedo size={12} /> Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }) {
  const IconComp = icon || FaInbox;
  return (
    <div className="text-center py-14 px-6 bg-white rounded-2xl border border-stone-200/80">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 text-orange-500 flex items-center justify-center text-2xl mb-4">
        <IconComp />
      </div>
      <h3 className="text-lg font-bold text-zinc-800">{title}</h3>
      {description && <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StatusBadge({ status }) {
  const normalized = String(status || '').toUpperCase();
  const styles = {
    PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
    PAID: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    SHIPPED: 'bg-blue-100 text-blue-800 border-blue-200',
    DELIVERED: 'bg-green-100 text-green-800 border-green-200',
    CANCELLED: 'bg-red-100 text-red-800 border-red-200',
    SUCCESS: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    FAILED: 'bg-red-100 text-red-800 border-red-200',
    INITIATED: 'bg-stone-100 text-stone-700 border-stone-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[normalized] || 'bg-stone-100 text-stone-700 border-stone-200'
      }`}
    >
      {normalized || 'UNKNOWN'}
    </span>
  );
}
