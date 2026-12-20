import { useState } from 'react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { useUpload } from 'zitejs/upload';
import { toast } from 'sonner';
import { Check, Copy, ImagePlus, Library, Loader2, Star, Trash2, UploadCloud, X } from 'lucide-react';
import { adminAddMedia } from '../../lib/admin.functions';
import { mediaQuery } from '../../lib/admin-queries';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { cn } from '@project/components/lib/utils';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MAX = 10 * 1024 * 1024;
type Job = { name: string; state: 'uploading' | 'done' | 'error'; error?: string };

const dims = (file: File) =>
  new Promise<{ width: number; height: number }>(res => {
    const img = new Image();
    const u = URL.createObjectURL(file);
    img.onload = () => { res({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(u); };
    img.onerror = () => res({ width: 0, height: 0 });
    img.src = u;
  });

export function useMediaUploader() {
  const { upload } = useUpload();
  const qc = useQueryClient();
  const [jobs, setJobs] = useState<Job[]>([]);
  const busy = jobs.some(j => j.state === 'uploading');

  async function uploadFiles(files: File[]): Promise<string[]> {
    const valid: File[] = [];
    for (const f of files) {
      if (!TYPES.includes(f.type as (typeof TYPES)[number])) toast.error(`${f.name}: only JPG, PNG or WEBP allowed`);
      else if (f.size > MAX) toast.error(`${f.name}: larger than 10 MB`);
      else valid.push(f);
    }
    if (!valid.length) return [];
    setJobs(valid.map(f => ({ name: f.name, state: 'uploading' })));
    const results = await Promise.all(
      valid.map(async (f, i) => {
        try {
          const [{ url }, d] = await Promise.all([upload(f), dims(f)]);
          await adminAddMedia({ data: { url, fileName: f.name, mimeType: f.type as (typeof TYPES)[number], size: f.size, ...d } });
          setJobs(js => js.map((j, k) => (k === i ? { ...j, state: 'done' } : j)));
          return url;
        } catch (e) {
          setJobs(js => js.map((j, k) => (k === i ? { ...j, state: 'error', error: (e as Error).message } : j)));
          return null;
        }
      }),
    );
    const urls = results.filter((u): u is string => Boolean(u));
    if (urls.length) toast.success(`${urls.length} image${urls.length > 1 ? 's' : ''} uploaded`);
    if (urls.length < valid.length) toast.error('Some images failed to upload');
    qc.invalidateQueries({ queryKey: ['media'] });
    setTimeout(() => setJobs(js => js.filter(j => j.state !== 'done')), 2500);
    return urls;
  }
  return { uploadFiles, jobs, busy };
}

export function DropZone({ onFiles, busy, compact }: { onFiles: (f: File[]) => void; busy: boolean; compact?: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); }}
      className={cn('flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed text-center transition', compact ? 'p-4' : 'p-8', over ? 'border-primary bg-secondary' : 'border-accent/60 bg-secondary/40 hover:border-primary')}
    >
      {busy ? <Loader2 className="h-7 w-7 animate-spin text-primary" /> : <UploadCloud className="h-7 w-7 text-primary" />}
      <span className="text-sm font-semibold">Drag & drop images or <span className="text-primary underline">browse</span></span>
      <span className="text-xs text-muted-foreground">JPG, JPEG, PNG or WEBP · up to 10 MB each · multiple allowed</span>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
    </label>
  );
}

export function UploadJobs({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) return null;
  return (
    <ul className="space-y-1.5">
      {jobs.map((j, i) => (
        <li key={i} className="flex items-center gap-2 rounded-lg bg-secondary/60 px-3 py-2 text-xs">
          {j.state === 'uploading' ? <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" /> : j.state === 'done' ? <Check className="h-3.5 w-3.5 text-primary" /> : <X className="h-3.5 w-3.5 text-destructive" />}
          <span className="min-w-0 flex-1 truncate">{j.name}</span>
          <span className="text-muted-foreground">{j.state === 'uploading' ? 'Uploading…' : j.state === 'done' ? 'Done' : j.error ?? 'Failed'}</span>
        </li>
      ))}
    </ul>
  );
}

export const copyUrl = (u: string) => navigator.clipboard.writeText(u).then(() => toast.success('Image URL copied'));

export function MediaPicker({ open, onOpenChange, onPick, multiple = true }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (urls: string[]) => void; multiple?: boolean }) {
  const q = useQuery({ ...mediaQuery, enabled: open });
  const [sel, setSel] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const items = (q.data ?? []).filter(m => m.fileName.toLowerCase().includes(search.toLowerCase()));
  const toggle = (u: string) => setSel(s => (s.includes(u) ? s.filter(x => x !== u) : multiple ? [...s, u] : [u]));
  return (
    <Dialog open={open} onOpenChange={o => { onOpenChange(o); if (!o) setSel([]); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader><DialogTitle>Choose from media library</DialogTitle></DialogHeader>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by file name" className="h-10 w-full rounded-xl border border-input px-3 text-sm" />
        <div className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
          {q.isLoading && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">Loading…</p>}
          {!q.isLoading && items.length === 0 && <p className="col-span-full py-8 text-center text-sm text-muted-foreground">No images yet. Upload some first.</p>}
          {items.map(m => (
            <button key={m.id} type="button" onClick={() => toggle(m.url)} className={cn('relative aspect-square overflow-hidden rounded-xl border-2', sel.includes(m.url) ? 'border-primary' : 'border-transparent')}>
              <img src={m.url} alt={m.fileName} loading="lazy" className="h-full w-full object-cover" />
              {sel.includes(m.url) && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-primary text-white"><Check className="h-3.5 w-3.5" /></span>}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={() => onOpenChange(false)}>Cancel</button>
          <button type="button" className="btn-primary" disabled={!sel.length} onClick={() => { onPick(sel); setSel([]); onOpenChange(false); }}>Add {sel.length || ''} image{sel.length === 1 ? '' : 's'}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Manage an ordered list of image URLs with a chosen cover. */
export function ImageManager({ images, cover, onChange, max = 15, single }: { images: string[]; cover?: string; onChange: (images: string[], cover: string) => void; max?: number; single?: boolean }) {
  const { uploadFiles, jobs, busy } = useMediaUploader();
  const [picker, setPicker] = useState(false);
  const currentCover = cover && images.includes(cover) ? cover : images[0] ?? '';
  const add = (urls: string[]) => {
    const next = single ? urls.slice(0, 1) : [...images, ...urls.filter(u => !images.includes(u))].slice(0, max);
    onChange(next, single ? next[0] ?? '' : currentCover || next[0] || '');
  };
  const remove = (u: string) => {
    const next = images.filter(x => x !== u);
    onChange(next, u === currentCover ? next[0] ?? '' : currentCover);
  };
  return (
    <div className="space-y-3">
      {images.length > 0 && (
        <div className={cn('grid gap-3', single ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-5')}>
          {images.map(u => (
            <div key={u} className={cn('group relative aspect-[3/4] overflow-hidden rounded-xl border-2 bg-secondary', u === currentCover && !single ? 'border-primary' : 'border-transparent')}>
              <img src={u} alt="" className="h-full w-full object-cover" />
              {u === currentCover && !single && <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">Main</span>}
              <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-gradient-to-t from-deep/80 to-transparent p-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                {!single && u !== currentCover && <IconBtn label="Set as main image" onClick={() => onChange(images, u)}><Star className="h-3.5 w-3.5" /></IconBtn>}
                <IconBtn label="Copy URL" onClick={() => copyUrl(u)}><Copy className="h-3.5 w-3.5" /></IconBtn>
                <IconBtn label="Remove" onClick={() => remove(u)}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
              </div>
            </div>
          ))}
        </div>
      )}
      {(single ? images.length === 0 : images.length < max) && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <DropZone compact={single} busy={busy} onFiles={async f => add(await uploadFiles(single ? f.slice(0, 1) : f))} />
          <button type="button" onClick={() => setPicker(true)} className="btn-outline h-auto flex-col py-4"><Library className="h-5 w-5" /> From library</button>
        </div>
      )}
      <UploadJobs jobs={jobs} />
      <MediaPicker open={picker} onOpenChange={setPicker} onPick={add} multiple={!single} />
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={onClick} className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-deep hover:bg-white">{children}</button>;
}

export { ImagePlus };
