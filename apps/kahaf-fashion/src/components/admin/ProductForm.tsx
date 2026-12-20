import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { Loader2, X } from 'lucide-react';
import { Switch } from '@project/components/ui/switch';
import { adminCreateProduct, adminUpdateProduct } from '../../lib/admin.functions';
import { adminCollectionsQuery } from '../../lib/admin-queries';
import type { Product } from '../../lib/site';
import { ImageManager } from './Images';

const schema = z.object({
  name: z.string().trim().min(2, { error: 'Name is required' }),
  code: z.string().trim().min(1, { error: 'Product code is required' }),
  price: z.number({ error: 'Enter a valid price' }).min(0, { error: 'Price cannot be negative' }),
  originalPrice: z.number().min(0).nullable(),
  category: z.string().min(1, { error: 'Choose a category' }),
  stock: z.number({ error: 'Enter stock' }).int({ error: 'Whole numbers only' }).min(0, { error: 'Stock cannot be negative' }),
});

type State = {
  name: string; code: string; price: string; originalPrice: string; category: string; description: string; stock: string;
  images: string[]; image: string; featured: boolean; isActive: boolean; tags: string[]; seoTitle: string; seoDescription: string;
};

const toState = (p?: Product | null): State => ({
  name: p?.name ?? '', code: p?.code ?? '', price: p ? String(p.price) : '', originalPrice: p?.originalPrice ? String(p.originalPrice) : '',
  category: p?.category ?? '', description: p?.description ?? '', stock: p ? String(p.stock) : '1', images: p?.images ?? [], image: p?.image ?? '',
  featured: p?.featured ?? false, isActive: p?.isActive ?? true, tags: p?.tags ?? [], seoTitle: p?.seoTitle ?? '', seoDescription: p?.seoDescription ?? '',
});

export function ProductForm({ product }: { product?: Product | null }) {
  const [s, setS] = useState<State>(() => toState(product));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tag, setTag] = useState('');
  const cols = useQuery(adminCollectionsQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const set = <K extends keyof State>(k: K, v: State[K]) => setS(p => ({ ...p, [k]: v }));

  const save = useMutation({
    mutationFn: async (status: 'draft' | 'published') => {
      const payload = {
        name: s.name, code: s.code, price: Number(s.price), originalPrice: s.originalPrice ? Number(s.originalPrice) : null, category: s.category,
        description: s.description, stock: Number(s.stock), images: s.images, image: s.image, featured: s.featured, isActive: s.isActive,
        status, tags: s.tags, seoTitle: s.seoTitle, seoDescription: s.seoDescription,
      };
      return product ? adminUpdateProduct({ data: { ...payload, id: product.id } }) : adminCreateProduct({ data: payload });
    },
    onSuccess: async (_r, status) => {
      await qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(status === 'draft' ? 'Draft saved' : product ? 'Product updated' : 'Product published — it is now live on your website');
      navigate({ to: '/admin/products' });
    },
    onError: e => toast.error(e.message),
  });

  const submit = (status: 'draft' | 'published') => {
    const r = schema.safeParse({
      name: s.name, code: s.code, price: s.price === '' ? NaN : Number(s.price), originalPrice: s.originalPrice ? Number(s.originalPrice) : null,
      category: s.category, stock: s.stock === '' ? NaN : Number(s.stock),
    });
    const errs: Record<string, string> = {};
    if (!r.success) for (const i of r.error.issues) errs[String(i.path[0])] ??= i.message;
    if (s.originalPrice && Number(s.originalPrice) > 0 && Number(s.originalPrice) < Number(s.price)) errs.originalPrice = 'Should be higher than the price';
    if (status === 'published' && s.images.length === 0) errs.images = 'Add at least one image to publish';
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error('Please fix the highlighted fields');
    save.mutate(status);
  };

  const addTag = () => {
    const t = tag.trim().replace(/,/g, '');
    if (t && !s.tags.includes(t)) set('tags', [...s.tags, t]);
    setTag('');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Card title="Basic details">
          <F label="Product name" err={errors.name}><input className={inp} value={s.name} onChange={e => set('name', e.target.value)} /></F>
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Product code / SKU" err={errors.code}><input className={inp} value={s.code} onChange={e => set('code', e.target.value)} placeholder="KF-001" /></F>
            <F label="Category" err={errors.category}>
              <select className={inp} value={s.category} onChange={e => set('category', e.target.value)}>
                <option value="">Choose…</option>
                {(cols.data ?? []).map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
            </F>
          </div>
          <F label="Description"><textarea className={inp} rows={6} value={s.description} onChange={e => set('description', e.target.value)} /></F>
        </Card>
        <Card title="Images">
          <ImageManager images={s.images} cover={s.image} onChange={(images, image) => setS(p => ({ ...p, images, image }))} />
          {errors.images && <p className="text-xs text-destructive">{errors.images}</p>}
        </Card>
        <Card title="Pricing & stock">
          <div className="grid gap-4 sm:grid-cols-3">
            <F label="Price (₹)" err={errors.price}><input className={inp} type="number" min={0} inputMode="decimal" value={s.price} onChange={e => set('price', e.target.value)} /></F>
            <F label="Original price (₹, optional)" err={errors.originalPrice}><input className={inp} type="number" min={0} value={s.originalPrice} onChange={e => set('originalPrice', e.target.value)} /></F>
            <F label="Stock quantity" err={errors.stock}><input className={inp} type="number" min={0} step={1} value={s.stock} onChange={e => set('stock', e.target.value)} /></F>
          </div>
        </Card>
        <Card title="Search engine (optional)">
          <F label={`SEO title (${s.seoTitle.length}/70)`}><input className={inp} maxLength={70} value={s.seoTitle} onChange={e => set('seoTitle', e.target.value)} /></F>
          <F label={`SEO description (${s.seoDescription.length}/170)`}><textarea className={inp} rows={2} maxLength={170} value={s.seoDescription} onChange={e => set('seoDescription', e.target.value)} /></F>
        </Card>
      </div>
      <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <Card title="Visibility">
          <Toggle label="Active" hint="Inactive products are hidden from the website" checked={s.isActive} onChange={v => set('isActive', v)} />
          <Toggle label="Featured" hint="Show on the homepage" checked={s.featured} onChange={v => set('featured', v)} />
        </Card>
        <Card title="Tags">
          <div className="flex gap-2">
            <input className={inp} value={tag} onChange={e => setTag(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }} placeholder="e.g. bridal" />
            <button type="button" className="btn-outline px-4" onClick={addTag}>Add</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {s.tags.map(t => <span key={t} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs">{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => set('tags', s.tags.filter(x => x !== t))}><X className="h-3 w-3" /></button></span>)}
          </div>
        </Card>
        <div className="space-y-2 rounded-2xl border border-border bg-card p-5">
          <button type="button" disabled={save.isPending} onClick={() => submit('published')} className="btn-primary w-full">{save.isPending && save.variables === 'published' && <Loader2 className="h-4 w-4 animate-spin" />}{product?.status === 'published' ? 'Save & keep live' : 'Publish product'}</button>
          <button type="button" disabled={save.isPending} onClick={() => submit('draft')} className="btn-outline w-full">{save.isPending && save.variables === 'draft' && <Loader2 className="h-4 w-4 animate-spin" />}{product?.status === 'published' ? 'Unpublish (save as draft)' : 'Save as draft'}</button>
        </div>
      </div>
    </div>
  );
}

const inp = 'w-full rounded-xl border border-input bg-white px-3 py-2.5 text-base outline-none focus:border-primary sm:text-sm';

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-2xl border border-border bg-card p-5"><h2 className="font-display font-semibold">{title}</h2>{children}</section>;
}
function F({ label, err, children }: { label: string; err?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-medium">{label}</span>{children}{err && <span className="mt-1 block text-xs text-destructive">{err}</span>}</label>;
}
function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted-foreground">{hint}</p></div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
