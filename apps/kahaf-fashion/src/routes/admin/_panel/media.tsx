import { createFileRoute } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { ClientOnly } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Copy, Search, Trash2 } from 'lucide-react';
import { adminDeleteMedia } from '../../../lib/admin.functions';
import { mediaQuery } from '../../../lib/admin-queries';
import { PageHead } from '../_panel';
import { ConfirmDelete } from '../../../components/admin/ConfirmDelete';
import { DropZone, UploadJobs, copyUrl, useMediaUploader } from '../../../components/admin/Images';

export const Route = createFileRoute('/admin/_panel/media')({
  loader: ({ context }) => context.queryClient.query(mediaQuery),
  component: Media,
});

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

function Media() {
  const { data } = useSuspenseQuery(mediaQuery);
  const qc = useQueryClient();
  const { uploadFiles, jobs, busy } = useMediaUploader();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [usage, setUsage] = useState('');
  const items = useMemo(
    () => data.filter(m => m.fileName.toLowerCase().includes(q.toLowerCase()) && (!type || m.mimeType === type) && (!usage || (usage === 'used' ? m.usedIn.length > 0 : m.usedIn.length === 0))),
    [data, q, type, usage],
  );
  return (
    <>
      <PageHead title="Media library" subtitle={`${data.length} images · reuse them in any product, collection or setting`} />
      <div className="space-y-3">
        <DropZone busy={busy} onFiles={f => void uploadFiles(f)} />
        <UploadJobs jobs={jobs} />
      </div>
      <div className="my-6 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search file name" className="h-10 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-sm" />
        </div>
        <select value={type} onChange={e => setType(e.target.value)} className="h-10 rounded-xl border border-input bg-white px-3 text-sm">
          <option value="">All types</option><option value="image/jpeg">JPG / JPEG</option><option value="image/png">PNG</option><option value="image/webp">WEBP</option>
        </select>
        <select value={usage} onChange={e => setUsage(e.target.value)} className="h-10 rounded-xl border border-input bg-white px-3 text-sm">
          <option value="">Used & unused</option><option value="used">In use</option><option value="unused">Unused</option>
        </select>
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-accent py-14 text-center text-muted-foreground">{data.length ? 'No images match.' : 'No images yet — upload some above.'}</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map(m => (
            <figure key={m.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="aspect-square bg-secondary"><img src={m.url} alt={m.fileName} loading="lazy" className="h-full w-full object-cover" /></div>
              <figcaption className="space-y-1 p-3 text-xs">
                <p className="truncate font-semibold" title={m.fileName}>{m.fileName}</p>
                <p className="text-muted-foreground">{m.width && m.height ? `${m.width}×${m.height} · ` : ''}{kb(m.size)}</p>
                <p className="text-muted-foreground">{m.uploadedAt && <ClientOnly>{format(new Date(m.uploadedAt), 'd MMM yyyy')}</ClientOnly>}</p>
                <p className={m.usedIn.length ? 'text-primary' : 'text-muted-foreground'}>{m.usedIn.length ? `Used in ${m.usedIn.length} place${m.usedIn.length > 1 ? 's' : ''}` : 'Unused'}</p>
                <div className="flex gap-1 pt-1">
                  <button onClick={() => copyUrl(m.url)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-secondary py-1.5 font-semibold"><Copy className="h-3.5 w-3.5" /> Copy URL</button>
                  <ConfirmDelete
                    title="Delete this image from the library?"
                    description={m.usedIn.length ? (
                      <div className="space-y-2"><p className="font-semibold text-destructive">⚠️ This image is still in use:</p><ul className="list-disc pl-5">{m.usedIn.slice(0, 8).map(u => <li key={u}>{u}</li>)}</ul><p>Removing it from the library won't remove it from those places, but you won't be able to pick it again.</p></div>
                    ) : 'It is not used anywhere on your website.'}
                    onConfirm={async () => {
                      try { await adminDeleteMedia({ data: { id: m.id } }); await qc.invalidateQueries({ queryKey: ['media'] }); toast.success('Image removed'); }
                      catch (e) { toast.error((e as Error).message); }
                    }}
                    trigger={<button aria-label="Delete" className="grid w-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"><Trash2 className="h-3.5 w-3.5" /></button>}
                  />
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </>
  );
}
