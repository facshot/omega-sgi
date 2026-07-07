'use client';

import { createContext, useContext, useMemo, useState } from 'react';

export type CartLine = {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
};

type CartContextValue = {
  lines: CartLine[];
  totalCents: number;
  totalItems: number;
  addToCart: (item: { menuItemId: string; name: string; price: number }, quantity: number) => void;
  setQuantity: (menuItemId: string, quantity: number) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);

  const addToCart: CartContextValue['addToCart'] = (item, quantity) => {
    setLines((current) => {
      const existing = current.find((line) => line.menuItemId === item.menuItemId);
      if (existing) {
        return current.map((line) =>
          line.menuItemId === item.menuItemId
            ? { ...line, quantity: line.quantity + quantity }
            : line,
        );
      }
      return [...current, { ...item, quantity }];
    });
  };

  const setQuantity: CartContextValue['setQuantity'] = (menuItemId, quantity) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.menuItemId !== menuItemId)
        : current.map((line) => (line.menuItemId === menuItemId ? { ...line, quantity } : line)),
    );
  };

  const totalCents = useMemo(
    () => lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
    [lines],
  );
  const totalItems = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);

  return (
    <CartContext.Provider value={{ lines, totalCents, totalItems, addToCart, setQuantity }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de CartProvider');
  return context;
}
