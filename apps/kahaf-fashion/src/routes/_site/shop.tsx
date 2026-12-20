import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { z } from 'zod';
import { useEffect, useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { productsQuery, type ShopSearch } from '../../lib/queries';
import { useSite } from '../_site';
import { ProductCard, ProductGridSkeleton } from '../../components/ProductCard';
import { cn } from '@project/components/lib/utils';

const searchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  availability: z.enum(['all', 'in', 'out']).optional(),
  featured: z.coerce.boolean().optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc', 'featured']).optional(),
  page: z.coerce.number().int().min(1).optional(),
});

export const Route = createFileRoute('/_site/shop')({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: 'Shop — Kahaf Fashion' },
      { name: 'description', content: 'Browse Kahaf Fashion: zari work, hand work, neckline designs, sleeve work and more. Prices in INR.' },
    ],
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.query(productsQuery(deps)),
  component: Shop,
});

const PRICES = [
  { label: 'Any price', min: undefined, max: undefined },
  { label: 'Under ₹1,000', min: undefined, max: 1000 },
  { label: '₹1,000 – ₹3,000', min: 1000, max: 3000 },
  { label: '₹3,000 – ₹6,000', min: 3000, max: 6000 },
  { label: 'Above ₹6,000', min: 6000, max: undefined },
];

function Shop() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/shop' });
  const { collections } = useSite();
  const { data, isFetching } = useQuery({ ...productsQuery(search), placeholderData: keepPreviousData });
  const [q, setQ] = useState(search.q ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => setQ(search.q ?? ''), [search.q]);

  const set = (patch: Partial<ShopSearch>) => navigate({ search: prev => ({ ...prev, ...patch, page: patch.page ?? undefined }) });
  const debounced = useDebouncedCallback((v: string) => set({ q: v.trim() || undefined }), 350);
  const activeCat = collections.find(c => c.slug === search.category);
  const hasFilters = Boolean(search.q || search.category || search.minPrice || search.maxPrice || (search.availability && search.availability !== 'all') || search.featured);

  return (
    <div className="container-x py-10 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-primary">Home</Link> / <span className="text-foreground">Shop</span>
      </nav>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{activeCat ? 'Collection' : 'The catalogue'}</p>
          <h1 className="mt-2 font-display text-4xl font-bold text-deep sm:text-6xl">{activeCat?.name ?? 'Shop all'}</h1>
          {activeCat?.description && <p className="mt-2 max-w-xl text-muted-foreground">{activeCat.description}</p>}
        </div>
        <p className="text-sm text-muted-foreground">{data ? `${data.total} piece${data.total === 1 ? '' : 's'}` : ''}</p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={e => { setQ(e.target.value); debounced(e.target.value); }} placeholder="Search by name, code or tag" aria-label="Search products" className="h-12 w-full rounded-full border border-input bg-white pl-11 pr-4 text-base outline-none focus:border-primary sm:text-sm" />
        </div>
        <select aria-label="Sort" value={search.sort ?? 'newest'} onChange={e => set({ sort: e.target.value as ShopSearch['sort'] })} className="h-12 rounded-full border border-input bg-white px-4 text-sm">
          <option value="newest">Newest first</option>
          <option value="featured">Featured first</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
        <button onClick={() => setFiltersOpen(o => !o)} className="btn-outline h-12 lg:hidden"><SlidersHorizontal className="h-4 w-4" /> Filters</button>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className={cn('space-y-8', !filtersOpen && 'hidden lg:block')}>
          <FilterGroup title="Category">
            <Chip active={!search.category} onClick={() => set({ category: undefined })}>All</Chip>
            {collections.map(c => <Chip key={c.id} active={search.category === c.slug} onClick={() => set({ category: c.slug })}>{c.name}</Chip>)}
          </FilterGroup>
          <FilterGroup title="Price">
            {PRICES.map(p => <Chip key={p.label} active={search.minPrice === p.min && search.maxPrice === p.max} onClick={() => set({ minPrice: p.min, maxPrice: p.max })}>{p.label}</Chip>)}
          </FilterGroup>
          <FilterGroup title="Availability">
            {([['all', 'All'], ['in', 'In stock'], ['out', 'Sold out']] as const).map(([v, l]) => (
              <Chip key={v} active={(search.availability ?? 'all') === v} onClick={() => set({ availability: v === 'all' ? undefined : v })}>{l}</Chip>
            ))}
          </FilterGroup>
          <FilterGroup title="Highlights">
            <Chip active={!!search.featured} onClick={() => set({ featured: search.featured ? undefined : true })}>Featured only</Chip>
          </FilterGroup>
          {hasFilters && <button onClick={() => navigate({ search: {} })} className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><X className="h-4 w-4" /> Clear all</button>}
        </aside>

        <div className={cn('transition-opacity', isFetching && 'opacity-60')}>
          {!data ? (
            <ProductGridSkeleton />
          ) : data.products.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-accent bg-secondary/50 px-6 py-20 text-center">
              <p className="font-display text-xl font-semibold text-deep">No pieces match your search.</p>
              <p className="mt-2 text-sm text-muted-foreground">Try a different word or clear the filters.</p>
              {hasFilters && <button onClick={() => navigate({ search: {} })} className="btn-primary mt-6">Clear filters</button>}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3">
                {data.products.map((p, i) => <ProductCard key={p.id} product={p} collections={collections} index={i} />)}
              </div>
              {data.pageCount > 1 && (
                <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
                  {Array.from({ length: data.pageCount }).map((_, i) => (
                    <button key={i} onClick={() => { set({ page: i + 1 }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className={cn('h-10 w-10 rounded-full text-sm font-semibold', data.page === i + 1 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-deep hover:bg-accent/40')}>
                      {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 font-display text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{title}</h2>
      <div className="flex flex-wrap gap-2 lg:flex-col lg:items-start">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn('rounded-full px-3.5 py-1.5 text-sm transition', active ? 'bg-deep text-white' : 'bg-secondary text-deep hover:bg-accent/40')}>
      {children}
    </button>
  );
}
