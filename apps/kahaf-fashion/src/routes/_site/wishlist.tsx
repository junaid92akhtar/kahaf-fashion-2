import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { useShop } from '../../lib/cart';
import { productsByIdsQuery } from '../../lib/queries';
import { useSite } from '../_site';
import { ProductCard, ProductGridSkeleton } from '../../components/ProductCard';

export const Route = createFileRoute('/_site/wishlist')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Wishlist — Kahaf Fashion' }, { name: 'robots', content: 'noindex' }] }),
  component: Wishlist,
});

function Wishlist() {
  const { wishlist } = useShop();
  const { collections } = useSite();
  const q = useQuery({ ...productsByIdsQuery(wishlist), enabled: wishlist.length > 0 });
  return (
    <div className="container-x py-12">
      <p className="eyebrow">Saved for later</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-deep sm:text-5xl">Wishlist</h1>
      <div className="mt-10">
        {wishlist.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl bg-secondary/60 px-6 py-20 text-center">
            <Heart className="h-10 w-10 text-primary" />
            <p className="text-muted-foreground">You haven't saved anything yet. Tap the heart on any piece to keep it here.</p>
            <Link to="/shop" className="btn-primary">Browse the shop</Link>
          </div>
        ) : q.isLoading ? (
          <ProductGridSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {(q.data ?? []).map((p, i) => <ProductCard key={p.id} product={p} collections={collections} index={i} />)}
          </div>
        )}
      </div>
    </div>
  );
}
