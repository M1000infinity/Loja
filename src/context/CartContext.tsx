"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  variant?: string;
  imageUrl?: string | null;
  unitPriceCents: number;
  quantity: number;
};

type CartContextValue = {
  /** true depois de ler o localStorage (evita "flash" de carrinho vazio) */
  ready: boolean;
  items: CartItem[];
  totalCents: number;
  itemCount: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (productId: string, variant?: string) => void;
  updateQuantity: (
    productId: string,
    quantity: number,
    variant?: string,
  ) => void;
  clearCart: () => void;
};

const STORAGE_KEY = "loja_cart_v1";
const CartContext = createContext<CartContextValue | null>(null);

const same = (a: CartItem, productId: string, variant?: string) =>
  a.productId === productId && (a.variant ?? "") === (variant ?? "");

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const addItem = useCallback<CartContextValue["addItem"]>(
    (item, quantity = 1) => {
      setItems((prev) => {
        const found = prev.find((i) => same(i, item.productId, item.variant));
        if (found)
          return prev.map((i) =>
            i === found ? { ...i, quantity: i.quantity + quantity } : i,
          );
        return [...prev, { ...item, quantity }];
      });
    },
    [],
  );

  const removeItem = useCallback<CartContextValue["removeItem"]>(
    (productId, variant) =>
      setItems((prev) => prev.filter((i) => !same(i, productId, variant))),
    [],
  );

  const updateQuantity = useCallback<CartContextValue["updateQuantity"]>(
    (productId, quantity, variant) =>
      setItems((prev) =>
        quantity <= 0
          ? prev.filter((i) => !same(i, productId, variant))
          : prev.map((i) =>
              same(i, productId, variant) ? { ...i, quantity } : i,
            ),
      ),
    [],
  );

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      ready: hydrated,
      items,
      totalCents: items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0),
      itemCount: items.reduce((s, i) => s + i.quantity, 0),
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    }),
    [items, hydrated, isOpen, addItem, removeItem, updateQuantity, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart deve ser usado dentro de CartProvider");
  return ctx;
}
