"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  variant?: string;
  imageUrl?: string | null;
  unitPriceCents: number;
  /** Preço anterior no momento da adição, para exibir o De/Por no carrinho. */
  compareAtPriceCents?: number | null;
  quantity: number;
  /** Estoque conhecido no momento em que o item foi adicionado. */
  stockQuantity?: number;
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
  couponCode: string | null;
  setCouponCode: (code: string | null) => void;
};

const STORAGE_KEY = "loja_cart_v1";
const EMPTY: CartItem[] = [];

/* ------------------------------------------------------------------
 * Mini store externa (localStorage) lida via useSyncExternalStore.
 *
 * Antes, o carrinho era lido num useEffect com setState síncrono. Isso
 * dispara renderizações em cascata (e o aviso react-hooks/set-state-in-effect)
 * e contribuía para a sensação de página travando. Com useSyncExternalStore
 * o React lê o storage de forma segura na hidratação, sem setState em efeito.
 * ------------------------------------------------------------------ */
let items: CartItem[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) items = parsed;
    }
  } catch {
    /* storage indisponível/ corrompido: começa vazio */
  }
}

function emit() {
  for (const l of listeners) l();
}

const COUPON_KEY = "loja_coupon_v1";
let couponCode: string | null = null;
let couponLoaded = false;
const couponListeners = new Set<() => void>();

function loadCoupon() {
  if (couponLoaded || typeof window === "undefined") return;
  couponLoaded = true;
  try {
    couponCode = localStorage.getItem(COUPON_KEY);
  } catch {
    couponCode = null;
  }
}

function setCoupon(value: string | null) {
  couponCode = value;
  try {
    if (value) localStorage.setItem(COUPON_KEY, value);
    else localStorage.removeItem(COUPON_KEY);
  } catch {
    /* ignore */
  }
  for (const l of couponListeners) l();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setItems(next: CartItem[]) {
  items = next;
  persist();
  emit();
}

const same = (a: CartItem, productId: string, variant?: string) =>
  a.productId === productId && (a.variant ?? "") === (variant ?? "");

function maxFor(item: { stockQuantity?: number }) {
  const stock = Number(item.stockQuantity);
  if (!Number.isFinite(stock)) return 99;
  return Math.max(0, Math.min(99, Math.floor(stock)));
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  const cartItems = useSyncExternalStore(
    subscribe,
    () => {
      load();
      return items;
    },
    () => EMPTY,
  );
  const ready = useSyncExternalStore(
    subscribe,
    () => {
      load();
      return true;
    },
    () => false,
  );

  const addItem = useCallback<CartContextValue["addItem"]>(
(item, quantity = 1) => {
      load();
      const max = maxFor(item);
      if (max <= 0) return;
      const found = items.find((i) => same(i, item.productId, item.variant));
      setItems(
        found
          ? items.map((i) =>
              i === found
                ? {
                    ...i,
                    stockQuantity: item.stockQuantity,
                    quantity: Math.min(max, i.quantity + quantity),
                  }
                : i,
            )
          : [...items, { ...item, quantity: Math.min(max, quantity) }],
      );
    },
    [],
  );

  const removeItem = useCallback<CartContextValue["removeItem"]>(
    (productId, variant) => {
      load();
      setItems(items.filter((i) => !same(i, productId, variant)));
    },
    [],
  );

  const updateQuantity = useCallback<CartContextValue["updateQuantity"]>(
    (productId, quantity, variant) => {
      load();
setItems(
        quantity <= 0
          ? items.filter((i) => !same(i, productId, variant))
          : items.map((i) => {
              if (!same(i, productId, variant)) return i;
              const max = maxFor(i);
              return { ...i, quantity: Math.min(max, quantity) };
            }),
      );
    },
    [],
  );

  const clearCart = useCallback(() => {
    setItems(EMPTY);
    setCoupon(null);
  }, []);

  const coupon = useSyncExternalStore(
    (listener) => {
      couponListeners.add(listener);
      return () => couponListeners.delete(listener);
    },
    () => {
      loadCoupon();
      return couponCode;
    },
    () => null,
  );

  const value = useMemo<CartContextValue>(
    () => ({
      ready,
      items: cartItems,
      totalCents: cartItems.reduce(
        (s, i) => s + i.unitPriceCents * i.quantity,
        0,
      ),
      itemCount: cartItems.reduce((s, i) => s + i.quantity, 0),
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      couponCode: coupon,
      setCouponCode: setCoupon,
    }),
    [cartItems, ready, isOpen, addItem, removeItem, updateQuantity, clearCart, coupon],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart deve ser usado dentro de CartProvider");
  return ctx;
}