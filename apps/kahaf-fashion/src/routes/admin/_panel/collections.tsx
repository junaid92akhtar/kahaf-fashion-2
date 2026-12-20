import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Switch } from '@project/components/ui/switch';
import { adminDeleteCollection, adminReorderCollections, adminSaveCollection } from '../../../lib/admin.functions';
import { adminCollectionsQuery } from '../../../lib/admin-queries';
import { slugify, type Collection } from '../../../lib/site';
import { PageHead } from '../_panel';
import { ConfirmDelete } from '../../../components/admin/ConfirmDelete';
import { ImageManager } from '../../../components/admin/Images';

export const Route = createFileRoute('/admin/_panel/collections')({
  loader: ({ context }) => context.queryClient.query(adminCollectionsQuery),
  component: Collections,
});

type Row = Collection & { productCount: number };

function Collections() {
  const { data } = useSuspenseQuery(adminCollectionsQuery);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const reorder = useMutation({
    mutationFn: (ids: string[]) => adminReorderCollections({ data: { ids } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collections'] }).then(() => qc.invalidateQueries({ queryKey: ['siteSettings'] })),
    onError: e => toast.error(e.message),
  });
  const order = reorder.isPending && reorder.variables ? reorder.variables.map(id => data.find(c => c.id === id)!).filter(Boolean) : data;
  const move = (i: number, d: -1 | 1) => {
    const ids = order.map(c => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    reorder.mutate(ids);
  };
  return (
    <>
      <PageHead title="Collections" subtitle="Categories shown in the shop, homepage and filters." action={<button onClick={() => setEditing({ isActive: true, sortOrder: data.length + 1 })} className="btn-primary"><Plus className="h-4 w-4" /> New collection</button>} />
      <div className="space-y-3">
        {order.map((c, i) => (
          <div key={c.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-3">
            <div className="flex flex-col">
              <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
              <button aria-label="Move down" disabled={i === order.length - 1} onClick={() => move(i, 1)} className="p-1 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
            </div>
            <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-secondary">{c.coverImage && <img src={c.coverImage} alt="" className="h-full w-full object-cover" />}</div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{c.name} {!c.isActive && <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Hidden</span>}</p>
              <p className="truncate text-xs text-muted-foreground">/{c.slug} · {c.productCount} product{c.productCount === 1 ? '' : 's'}</p>
            </div>
            <button onClick={() => setEditing(c)} className="btn-outline px-4 py-2"><Pencil className="h-4 w-4" /> Edit</button>
            <ConfirmDelete
              title={`Delete "${c.name}"?`}
              description={c.productCount > 0 ? <>⚠️ {c.productCount} product(s) use this collection. They will stay in your store but without a category until you reassign them.</> : 'This collection will be removed.'}
              onConfirm={async () => {
                try { await adminDeleteCollection({ data: { id: c.id } }); await qc.invalidateQueries({ queryKey: ['collections'] }); qc.invalidateQueries({ queryKey: ['siteSettings'] }); toast.success('Collection deleted'); }
                catch (e) { toast.error((e as Error).message); }
              }}
              trigger={<button aria-label="Delete" className="grid h-9 w-9 place-items-center rounded-lg text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>}
            />
          </div>
        ))}
        {data.length === 0 && <p className="rounded-2xl border border-dashed border-accent py-14 text-center text-muted-foreground">No collections yet.</p>}
      </div>
      <Dialog open={!!editing} onOpenChange={o => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing?.id ? 'Edit collection' : 'New collection'}</DialogTitle></DialogHeader>
          {editing && <CollectionForm initial={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CollectionForm({ initial, onDone }: { initial: Partial<Row>; onDone: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: initial.name ?? '', slug: initial.slug ?? '', description: initial.description ?? '', coverImage: initial.coverImage ?? '', isActive: initial.isActive ?? true });
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const save = useMutation({
    mutationFn: () => adminSaveCollection({ data: { ...f, id: initial.id, sortOrder: initial.sortOrder ?? 99 } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['collections'] });
      qc.invalidateQueries({ queryKey: ['siteSettings'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Collection saved');
      onDone();
    },
    onError: e => toast.error(e.message),
  });
  const inp = 'w-full rounded-xl border border-input px-3 py-2.5 text-base sm:text-sm';
  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (f.name.trim().length < 2) return toast.error('Name is required'); save.mutate(); }}>
      <label className="block"><span className="mb-1 block text-sm font-medium">Name</span><input className={inp} value={f.name} onChange={e => setF(p => ({ ...p, name: e.target.value, slug: slugTouched ? p.slug : slugify(e.target.value) }))} /></label>
      <label className="block"><span className="mb-1 block text-sm font-medium">Slug (web address)</span><input className={inp} value={f.slug} onChange={e => { setSlugTouched(true); setF(p => ({ ...p, slug: slugify(e.target.value) })); }} /></label>
      <label className="block"><span className="mb-1 block text-sm font-medium">Description</span><textarea className={inp} rows={3} value={f.description} onChange={e => setF(p => ({ ...p, description: e.target.value }))} /></label>
      <div><span className="mb-1 block text-sm font-medium">Cover image</span><ImageManager single images={f.coverImage ? [f.coverImage] : []} onChange={imgs => setF(p => ({ ...p, coverImage: imgs[0] ?? '' }))} /></div>
      <div className="flex items-center justify-between"><span className="text-sm font-medium">Show on website</span><Switch checked={f.isActive} onCheckedChange={v => setF(p => ({ ...p, isActive: v }))} /></div>
      <button disabled={save.isPending} className="btn-primary w-full">{save.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Save collection</button>
    </form>
  );
}
