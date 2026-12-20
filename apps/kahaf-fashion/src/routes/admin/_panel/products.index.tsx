import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowUpDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Switch } from '@project/components/ui/switch';
import { adminDeleteProduct, adminQuickUpdateProduct } from '../../../lib/admin.functions';
import { adminCollectionsQuery, adminProductsQuery } from '../../../lib/admin-queries';
import { inr, type Product } from '../../../lib/site';
import { PageHead } from '../_panel';
import { ConfirmDelete } from '../../../components/admin/ConfirmDelete';
import { cn } from '@project/components/lib/utils';

export const Route = createFileRoute('/admin/_panel/products/')({
  loader: ({ context }) => context.queryClient.query(adminProductsQuery),
  component: Products,
});

type SortKey = 'name' | 'price' | 'stock' | 'createdAt';
const PAGE = 20;

function Products() {
  const { data } = useSuspenseQuery(adminProductsQuery);
  const cols = useQuery(adminCollectionsQuery);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'createdAt', dir: -1 });
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const t = q.toLowerCase();
    return data
      .filter(p => !t || p.name.toLowerCase().includes(t) || p.code.toLowerCase().includes(t))
      .filter(p => !cat || p.category === cat)
      .filter(p => !status || (status === 'draft' ? p.status === 'draft' : status === 'inactive' ? !p.isActive : status === 'out' ? p.stock <= 0 : status === 'featured' ? p.featured : p.status === 'published' && p.isActive))
      .sort((a, b) => {
        const va = a[sort.k] ?? '', vb = b[sort.k] ?? '';
        return (va > vb ? 1 : va < vb ? -1 : 0) * sort.dir;
      });
  }, [data, q, cat, status, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const sortBy = (k: SortKey) => setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : 1 }));
  const catName = (slug: string) => cols.data?.find(c => c.slug === slug)?.name ?? slug;

  return (
    <>
      <PageHead title="Products" subtitle={`${data.length} products`} action={<Link to="/admin/products/new" className="btn-primary"><Plus className="h-4 w-4" /> Add product</Link>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="Search name or code" className="h-10 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-sm" />
        </div>
        <select value={cat} onChange={e => { setCat(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-input bg-white px-3 text-sm">
          <option value="">All categories</option>
          {(cols.data ?? []).map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} className="h-10 rounded-xl border border-input bg-white px-3 text-sm">
          <option value="">All statuses</option>
          <option value="live">Live</option>
          <option value="draft">Drafts</option>
          <option value="inactive">Inactive</option>
          <option value="out">Out of stock</option>
          <option value="featured">Featured</option>
        </select>
      </div>
      {data.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-accent bg-secondary/40 py-16 text-center">
          <p className="font-display text-lg font-semibold">No products yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Add your first product and it will appear on the website right away.</p>
          <Link to="/admin/products/new" className="btn-primary mt-5">Add product</Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <Th onClick={() => sortBy('name')}>Product</Th>
                <th className="p-3">Category</th>
                <Th onClick={() => sortBy('price')}>Price</Th>
                <Th onClick={() => sortBy('stock')}>Stock</Th>
                <th className="p-3">Status</th>
                <th className="p-3">Featured</th>
                <th className="p-3">Active</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {shown.map(p => <Row key={p.id} p={p} catName={catName(p.category)} />)}
              {shown.length === 0 && <tr><td colSpan={8} className="p-10 text-center text-muted-foreground">No products match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="btn-outline px-4 py-2">Prev</button>
          <span>{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(p => p + 1)} className="btn-outline px-4 py-2">Next</button>
        </div>
      )}
    </>
  );
}

function Th({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <th className="p-3"><button onClick={onClick} className="inline-flex items-center gap-1 uppercase">{children}<ArrowUpDown className="h-3 w-3" /></button></th>;
}

function Row({ p, catName }: { p: Product; catName: string }) {
  const qc = useQueryClient();
  const quick = useMutation({
    mutationFn: (patch: { featured?: boolean; isActive?: boolean; stock?: number }) => adminQuickUpdateProduct({ data: { id: p.id, ...patch } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
    onError: e => toast.error(e.message),
  });
  const v = quick.isPending ? quick.variables : undefined;
  const [stock, setStock] = useState(String(p.stock));
  return (
    <tr className="border-b border-border last:border-0 hover:bg-secondary/40">
      <td className="p-3">
        <Link to="/admin/products/$id" params={{ id: p.id }} className="flex items-center gap-3">
          <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-secondary">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</div>
          <div className="min-w-0"><p className="max-w-[220px] truncate font-semibold">{p.name}</p><p className="text-xs text-muted-foreground">{p.code}</p></div>
        </Link>
      </td>
      <td className="p-3 text-muted-foreground">{catName || '—'}</td>
      <td className="p-3 font-semibold">{inr(p.price)}</td>
      <td className="p-3">
        <input
          type="number" min={0} value={stock} aria-label="Stock"
          onChange={e => setStock(e.target.value)}
          onBlur={() => { const n = Number(stock); if (Number.isInteger(n) && n >= 0 && n !== p.stock) quick.mutate({ stock: n }); else setStock(String(p.stock)); }}
          className={cn('h-8 w-20 rounded-lg border border-input px-2', p.stock <= 0 && 'border-destructive text-destructive')}
        />
      </td>
      <td className="p-3"><span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', p.status === 'draft' ? 'bg-muted text-muted-foreground' : 'bg-secondary text-primary')}>{p.status === 'draft' ? 'Draft' : 'Published'}</span></td>
      <td className="p-3"><Switch checked={v?.featured ?? p.featured} onCheckedChange={c => quick.mutate({ featured: c })} aria-label="Featured" /></td>
      <td className="p-3"><Switch checked={v?.isActive ?? p.isActive} onCheckedChange={c => quick.mutate({ isActive: c })} aria-label="Active" /></td>
      <td className="p-3">
        <div className="flex justify-end gap-1">
          <Link to="/admin/products/$id" params={{ id: p.id }} aria-label="Edit" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-secondary"><Pencil className="h-4 w-4" /></Link>
          <ConfirmDelete
            title={`Delete "${p.name}"?`}
            description="This permanently removes the product from your store. Its images stay in the media library."
            onConfirm={async () => {
              try { await adminDeleteProduct({ data: { id: p.id } }); await qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Product deleted'); }
              catch (e) { toast.error((e as Error).message); }
            }}
            trigger={<button aria-label="Delete" className="grid h-8 w-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>}
          />
        </div>
      </td>
    </tr>
  );
}
