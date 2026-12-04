import React, { useEffect, useMemo, useState } from 'react';
import { CartContext } from './hooks';

const CART_STORAGE_KEY = 'shopmate_cart_items';

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = (product, quantity = 1) => {
    if (!product || product.id == null) return;
    const maxStock = typeof product.stockQuantity === 'number' ? product.stockQuantity : 99;
    if (maxStock <= 0) return;

    setItems((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + quantity, maxStock);
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                name: product.name,
                price: Number(product.price),
                stockQuantity: maxStock,
                imageUrl: product.imageUrl ?? item.imageUrl,
                category: product.category ?? item.category,
                quantity: nextQty,
              }
            : item
        );
      }

      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: Number(product.price),
          stockQuantity: maxStock,
          imageUrl: product.imageUrl || null,
          category: product.category || 'electronics',
          quantity: Math.min(Math.max(1, quantity), maxStock),
        },
      ];
    });
  };

  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const maxStock = typeof item.stockQuantity === 'number' ? item.stockQuantity : 99;
        return { ...item, quantity: Math.min(quantity, maxStock) };
      })
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCart = () => setItems([]);

  const summary = useMemo(() => {
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    return { totalItems, subtotal };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        isDrawerOpen,
        openDrawer: () => setIsDrawerOpen(true),
        closeDrawer: () => setIsDrawerOpen(false),
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        totalItems: summary.totalItems,
        subtotal: summary.subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
