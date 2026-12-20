import { createFileRoute, Link } from '@tanstack/react-router';
import { ShoppingBag } from 'lucide-react';
import { useShop } from '../../lib/cart';
import { inr } from '../../lib/site';
import { useSite } from '../_site';
import { CartLines, cartWhatsApp, useCartProducts } from '../../components/Cart';

export const Route = createFileRoute('/_site/cart')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Your bag — Kahaf Fashion' }, { name: 'robots', content: 'noindex' }] }),
  component: CartPage,
});

function CartPage() {
  const { settings } = useSite();
  const { clearCart } = useShop();
  const { lines, subtotal, isLoading } = useCartProducts();
  const hasOut = lines.some(l => l.product.stock <= 0);
  return (
    <div className="container-x py-12">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-deep sm:text-5xl">Your bag</h1>
      {isLoading ? (
        <p className="mt-10 text-muted-foreground">Loading your bag…</p>
      ) : lines.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-4 rounded-3xl bg-secondary/60 px-6 py-20 text-center">
          <ShoppingBag className="h-10 w-10 text-primary" />
          <p className="text-muted-foreground">Your bag is empty.</p>
          <Link to="/shop" className="btn-primary">Start shopping</Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
          <div>
            <CartLines lines={lines} />
            <button onClick={clearCart} className="mt-4 text-sm font-semibold text-muted-foreground hover:text-destructive">Clear bag</button>
          </div>
          <div className="h-fit space-y-4 rounded-3xl bg-secondary/60 p-6">
            <div className="flex justify-between font-display text-xl font-semibold"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
            {hasOut && <p className="text-sm text-destructive">Out-of-stock items are left out of your order.</p>}
            <p className="text-sm text-muted-foreground">Send your order to us on WhatsApp. We'll confirm availability, delivery and payment with you directly.</p>
            <a href={cartWhatsApp(settings, lines, subtotal)} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">Order on WhatsApp</a>
            <Link to="/shop" className="btn-outline w-full">Continue shopping</Link>
          </div>
        </div>
      )}
    </div>
  );
}
