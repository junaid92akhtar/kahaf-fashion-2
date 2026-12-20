import { Link } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useShop } from '../lib/cart';
import { inr, type Collection, type Product } from '../lib/site';
import { cn } from '@project/components/lib/utils';

export function ProductCard({ product, collections, index = 0 }: { product: Product; collections?: Collection[]; index?: number }) {
  const { wishlist, toggleWishlist } = useShop();
  const saved = wishlist.includes(product.id);
  const cat = collections?.find(c => c.slug === product.category)?.name ?? product.category;
  const inStock = product.stock > 0;
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: (index % 4) * 0.06 }}
      className="group relative"
    >
      <Link to="/product/$id" params={{ id: product.id }} className="block overflow-hidden rounded-2xl bg-secondary">
        <div className="relative aspect-[3/4]">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">No image</div>
          )}
          {product.images[1] && (
            <img
              src={product.images[1]}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-700 group-hover:opacity-100"
            />
          )}
          <span
            className={cn(
              'absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur',
              inStock ? 'bg-white/85 text-deep' : 'bg-deep/85 text-white',
            )}
          >
            {inStock ? 'In stock' : 'Sold out'}
          </span>
        </div>
      </Link>
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={() => toggleWishlist(product.id)}
        aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-deep shadow-sm backdrop-blur transition hover:text-primary"
      >
        <Heart className={cn('h-4 w-4', saved && 'fill-primary text-primary')} />
      </motion.button>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{cat || 'Kahaf'}</p>
          <Link to="/product/$id" params={{ id: product.id }} className="mt-0.5 block truncate font-display font-semibold text-foreground hover:text-primary">
            {product.name}
          </Link>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display font-semibold text-deep">{inr(product.price)}</p>
          {product.originalPrice && product.originalPrice > product.price && (
            <p className="text-xs text-muted-foreground line-through">{inr(product.originalPrice)}</p>
          )}
        </div>
      </div>
      <Link to="/product/$id" params={{ id: product.id }} className="mt-2 inline-block text-xs font-semibold uppercase tracking-[0.16em] text-primary hover:underline">
        View product →
      </Link>
    </motion.article>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[3/4] animate-pulse rounded-2xl bg-secondary" />
          <div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-secondary" />
          <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-secondary" />
        </div>
      ))}
    </div>
  );
}
