import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useShop } from '../lib/cart';
import { productsByIdsQuery } from '../lib/queries';
import { inr, waLink, type Product, type Settings } from '../lib/site';

export function useCartProducts() {
  const { cart } = useShop();
  const ids = cart.map(l => l.id);
  const q = useQuery({ ...productsByIdsQuery(ids), enabled: ids.length > 0 });
  const products = q.data ?? [];
  const lines = cart
    .map(l => ({ ...l, product: products.find(p => p.id === l.id) }))
    .filter((l): l is { id: string; qty: number; product: Product } => Boolean(l.product));
  const subtotal = lines.reduce((s, l) => s + l.product.price * Math.min(l.qty, Math.max(l.product.stock, 0)), 0);
  return { lines, subtotal, isLoading: q.isLoading && ids.length > 0 };
}

export function cartWhatsApp(settings: Settings, lines: { qty: number; product: Product }[], subtotal: number) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const body = lines
    .filter(l => l.product.stock > 0)
    .map((l, i) => `${i + 1}. ${l.product.name} (Code: ${l.product.code})\n   Price: ${inr(l.product.price)} × ${l.qty}\n   ${origin}/product/${l.product.id}`)
    .join('\n\n');
  return waLink(settings.whatsappNumber, `Hello ${settings.brandName}! I'd like to order:\n\n${body}\n\nSubtotal: ${inr(subtotal)}`);
}

export function CartLines({ lines }: { lines: { id: string; qty: number; product: Product }[] }) {
  const { setQty, removeFromCart, setCartOpen } = useShop();
  return (
    <ul className="divide-y divide-border">
      {lines.map(({ id, qty, product }) => {
        const out = product.stock <= 0;
        return (
          <li key={id} className="flex gap-4 py-4">
            <Link to="/product/$id" params={{ id }} onClick={() => setCartOpen(false)} className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
              {product.image && <img src={product.image} alt={product.name} className="h-full w-full object-cover" />}
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display font-semibold">{product.name}</p>
              <p className="text-xs text-muted-foreground">Code {product.code}</p>
              <p className="mt-1 text-sm font-semibold text-deep">{inr(product.price)}</p>
              {out ? (
                <p className="mt-2 text-xs font-semibold text-destructive">Out of stock — not included in your order</p>
              ) : (
                <div className="mt-2 inline-flex items-center rounded-full border border-border">
                  <button aria-label="Decrease" className="grid h-8 w-8 place-items-center disabled:opacity-40" disabled={qty <= 1} onClick={() => setQty(id, qty - 1)}>
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-sm">{qty}</span>
                  <button aria-label="Increase" className="grid h-8 w-8 place-items-center disabled:opacity-40" disabled={qty >= product.stock} onClick={() => setQty(id, qty + 1)}>
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
            <button aria-label="Remove" onClick={() => removeFromCart(id)} className="self-start p-1 text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function CartDrawer({ settings }: { settings: Settings }) {
  const { cartOpen, setCartOpen } = useShop();
  const { lines, subtotal, isLoading } = useCartProducts();
  return (
    <AnimatePresence>
      {cartOpen && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-deep/40 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCartOpen(false)} />
          <motion.aside
            role="dialog"
            aria-label="Shopping bag"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-background shadow-2xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="font-display text-lg font-semibold">Your bag</h2>
              <button aria-label="Close" onClick={() => setCartOpen(false)} className="p-1"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5">
              {isLoading ? (
                <p className="py-10 text-center text-sm text-muted-foreground">Loading your bag…</p>
              ) : lines.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                  <ShoppingBag className="h-10 w-10 text-accent" />
                  <p className="text-muted-foreground">Your bag is empty.</p>
                  <Link to="/shop" onClick={() => setCartOpen(false)} className="btn-primary">Start shopping</Link>
                </div>
              ) : (
                <CartLines lines={lines} />
              )}
            </div>
            {lines.length > 0 && (
              <div className="space-y-3 border-t border-border p-5">
                <div className="flex justify-between font-display text-lg font-semibold"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
                <p className="text-xs text-muted-foreground">Orders are confirmed with you on WhatsApp. No payment is taken on this website.</p>
                <a href={cartWhatsApp(settings, lines, subtotal)} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">Order on WhatsApp</a>
                <Link to="/cart" onClick={() => setCartOpen(false)} className="btn-outline w-full">View full bag</Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
