import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { Heart, Minus, Plus, MessageCircle, ShoppingBag } from 'lucide-react';
import { productQuery } from '../../lib/queries';
import { useShop } from '../../lib/cart';
import { inr, waLink } from '../../lib/site';
import { useSite } from '../_site';
import { ProductCard } from '../../components/ProductCard';
import { cn } from '@project/components/lib/utils';

export const Route = createFileRoute('/_site/product/$id')({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.query(productQuery(params.id));
    if (!data) throw notFound();
    return { product: data.product };
  },
  head: ({ loaderData }) => {
    const p = loaderData?.product;
    if (!p) return {};
    const title = p.seoTitle || `${p.name} — Kahaf Fashion`;
    const desc = p.seoDescription || p.description.slice(0, 155) || `${p.name} from Kahaf Fashion.`;
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      sku: p.code,
      image: p.images,
      description: p.description,
      brand: { '@type': 'Brand', name: 'Kahaf Fashion' },
      offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.price, availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
    };
    return {
      meta: [
        { title },
        { name: 'description', content: desc },
        { property: 'og:title', content: title },
        { property: 'og:description', content: desc },
        { property: 'og:type', content: 'product' },
        ...(p.image ? [{ property: 'og:image', content: p.image }] : []),
      ],
      scripts: [{ type: 'application/ld+json', children: JSON.stringify(ld) }],
    };
  },
  component: ProductPage,
});

function ProductPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(id));
  const { settings, collections } = useSite();
  const { addToCart, toggleWishlist, wishlist } = useShop();
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  if (!data) return null;
  const { product: p, related } = data;
  const cat = collections.find(c => c.slug === p.category);
  const inStock = p.stock > 0;
  const saved = wishlist.includes(p.id);
  const images = p.images.length ? p.images : p.image ? [p.image] : [];
  const orderLink = () =>
    waLink(
      settings.whatsappNumber,
      `Hello ${settings.brandName}! I'd like to order:\n\nProduct: ${p.name}\nCode: ${p.code}\nPrice: ${inr(p.price)}\nQuantity: ${qty}\nTotal: ${inr(p.price * qty)}\n\n${window.location.origin}/product/${p.id}`,
    );

  return (
    <div className="container-x py-8 lg:py-12">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary">Home</Link> / <Link to="/shop" className="hover:text-primary">Shop</Link>
        {cat && <> / <Link to="/shop" search={{ category: cat.slug }} className="hover:text-primary">{cat.name}</Link></>} / <span className="text-foreground">{p.name}</span>
      </nav>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto sm:w-20 sm:flex-col">
              {images.map((src, i) => (
                <button key={src + i} onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} className={cn('aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-xl border-2 sm:w-full', active === i ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100')}>
                  <img src={src} alt={`${p.name} thumbnail ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className="relative aspect-[3/4] flex-1 overflow-hidden rounded-[2rem] bg-secondary">
            <AnimatePresence mode="wait">
              {images[active] && (
                <motion.img key={images[active]} src={images[active]} alt={`${p.name} image ${active + 1}`} initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="absolute inset-0 h-full w-full object-cover" />
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          {cat && <p className="eyebrow">{cat.name}</p>}
          <h1 className="mt-3 font-display text-3xl font-bold text-deep sm:text-5xl">{p.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Product code: <span className="font-semibold text-foreground">{p.code}</span></p>
          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-display text-3xl font-semibold text-primary">{inr(p.price)}</span>
            {p.originalPrice && p.originalPrice > p.price && <span className="text-lg text-muted-foreground line-through">{inr(p.originalPrice)}</span>}
          </div>
          <p className={cn('mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold', inStock ? 'bg-secondary text-deep' : 'bg-destructive/10 text-destructive')}>
            {inStock ? (p.stock <= 3 ? `Only ${p.stock} left` : 'In stock') : 'Out of stock'}
          </p>
          {p.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-muted-foreground">{p.description}</p>}

          {inStock && (
            <div className="mt-8 flex items-center gap-4">
              <span className="text-sm font-semibold">Quantity</span>
              <div className="inline-flex items-center rounded-full border border-border">
                <button aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(q => q - 1)} className="grid h-11 w-11 place-items-center disabled:opacity-40"><Minus className="h-4 w-4" /></button>
                <span className="w-8 text-center font-semibold">{qty}</span>
                <button aria-label="Increase quantity" disabled={qty >= p.stock} onClick={() => setQty(q => q + 1)} className="grid h-11 w-11 place-items-center disabled:opacity-40"><Plus className="h-4 w-4" /></button>
              </div>
            </div>
          )}
          <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto]">
            <button disabled={!inStock} onClick={() => addToCart(p.id, qty, p.stock)} className="btn-primary h-12"><ShoppingBag className="h-4 w-4" /> {inStock ? 'Add to bag' : 'Sold out'}</button>
            <button onClick={() => toggleWishlist(p.id)} aria-label="Wishlist" className="btn-outline h-12"><Heart className={cn('h-4 w-4', saved && 'fill-primary text-primary')} /> {saved ? 'Saved' : 'Wishlist'}</button>
          </div>
          <button onClick={() => window.open(orderLink(), '_blank', 'noopener,noreferrer')} className="btn-outline mt-3 h-12 w-full border-primary text-primary">
            <MessageCircle className="h-4 w-4" /> {inStock ? 'Order on WhatsApp' : 'Ask about this piece on WhatsApp'}
          </button>
          {p.tags.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {p.tags.map(t => <Link key={t} to="/shop" search={{ q: t }} className="rounded-full bg-secondary px-3 py-1 text-xs text-deep hover:bg-accent/40">#{t}</Link>)}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-24">
          <p className="eyebrow">You may also like</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-deep">Related pieces</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
            {related.map((r, i) => <ProductCard key={r.id} product={r} collections={collections} index={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}
