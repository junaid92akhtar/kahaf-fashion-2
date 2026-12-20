import { createFileRoute, Link } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useSite } from '../_site';

export const Route = createFileRoute('/_site/collections')({
  head: () => ({
    meta: [
      { title: 'Collections — Kahaf Fashion' },
      { name: 'description', content: 'Explore Kahaf Fashion collections: Zari Work, Hand Work, Neckline Design, Sleeve Work and Custom Designs.' },
    ],
  }),
  component: Collections,
});

function Collections() {
  const { collections } = useSite();
  return (
    <div className="container-x py-12 lg:py-16">
      <p className="eyebrow">Collections</p>
      <h1 className="mt-2 max-w-3xl font-display text-4xl font-bold text-deep sm:text-6xl">
        Crafts that <span className="font-serif font-medium italic text-primary">define</span> every piece.
      </h1>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {collections.map((c, i) => (
          <motion.div key={c.id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className={i === 0 ? 'md:col-span-2' : ''}>
            <Link to="/shop" search={{ category: c.slug }} className="group relative block overflow-hidden rounded-[2rem] bg-deep">
              <div className={i === 0 ? 'aspect-[4/3] sm:aspect-[21/9]' : 'aspect-[4/3]'}>
                {c.coverImage && <img src={c.coverImage} alt={c.name} loading="lazy" className="h-full w-full object-cover opacity-85 transition duration-700 group-hover:scale-105" />}
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-deep/90 via-deep/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 text-white sm:p-8">
                <div className="min-w-0">
                  <span className="font-display text-sm text-accent">{String(i + 1).padStart(2, '0')}</span>
                  <h2 className="font-display text-2xl font-bold sm:text-4xl">{c.name}</h2>
                  {c.description && <p className="mt-1 max-w-md text-sm text-white/80">{c.description}</p>}
                </div>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-deep transition group-hover:bg-accent"><ArrowUpRight className="h-5 w-5" /></span>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
      {collections.length === 0 && <p className="mt-10 text-muted-foreground">Collections are coming soon.</p>}
    </div>
  );
}
