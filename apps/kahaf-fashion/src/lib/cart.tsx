import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

export type CartLine = { id: string; qty: number };
type ShopState = {
  cart: CartLine[];
  wishlist: string[];
  cartOpen: boolean;
  setCartOpen: (o: boolean) => void;
  addToCart: (id: string, qty?: number, maxStock?: number) => void;
  setQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  toggleWishlist: (id: string) => void;
  cartCount: number;
};

const Ctx = createContext<ShopState | null>(null);
const CART_KEY = 'kahaf.cart.v1';
const WISH_KEY = 'kahaf.wishlist.v1';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setCart(read(CART_KEY, []));
    setWishlist(read(WISH_KEY, []));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, loaded]);
  useEffect(() => {
    if (loaded) localStorage.setItem(WISH_KEY, JSON.stringify(wishlist));
  }, [wishlist, loaded]);

  const addToCart = useCallback((id: string, qty = 1, maxStock?: number) => {
    if (maxStock !== undefined && maxStock <= 0) {
      toast.error('This piece is currently out of stock');
      return;
    }
    setCart(prev => {
      const existing = prev.find(l => l.id === id);
      const next = Math.min((existing?.qty ?? 0) + qty, maxStock ?? 99);
      return existing ? prev.map(l => (l.id === id ? { ...l, qty: next } : l)) : [...prev, { id, qty: next }];
    });
    toast.success('Added to your bag');
    setCartOpen(true);
  }, []);

  const value = useMemo<ShopState>(
    () => ({
      cart,
      wishlist,
      cartOpen,
      setCartOpen,
      addToCart,
      setQty: (id, qty) => setCart(prev => prev.map(l => (l.id === id ? { ...l, qty: Math.max(1, qty) } : l))),
      removeFromCart: id => setCart(prev => prev.filter(l => l.id !== id)),
      clearCart: () => setCart([]),
      toggleWishlist: id =>
        setWishlist(prev => {
          const has = prev.includes(id);
          toast(has ? 'Removed from wishlist' : 'Saved to wishlist');
          return has ? prev.filter(x => x !== id) : [...prev, id];
        }),
      cartCount: cart.reduce((n, l) => n + l.qty, 0),
    }),
    [cart, wishlist, cartOpen, addToCart],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShop() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useShop outside ShopProvider');
  return ctx;
}
