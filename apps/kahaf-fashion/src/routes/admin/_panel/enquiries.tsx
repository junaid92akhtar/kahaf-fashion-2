import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { ClientOnly } from '@tanstack/react-router';
import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Mail, MessageCircle, Search, Trash2 } from 'lucide-react';
import { adminDeleteEnquiry, adminUpdateEnquiry } from '../../../lib/admin.functions';
import { enquiriesQuery } from '../../../lib/admin-queries';
import { waLink } from '../../../lib/site';
import { PageHead } from '../_panel';
import { ConfirmDelete } from '../../../components/admin/ConfirmDelete';

export const Route = createFileRoute('/admin/_panel/enquiries')({
  loader: ({ context }) => context.queryClient.query(enquiriesQuery),
  component: Enquiries,
});

type Status = 'new' | 'contacted' | 'closed';

function Enquiries() {
  const { data } = useSuspenseQuery(enquiriesQuery);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const rows = data.filter(e => (!status || e.status === status) && `${e.customerName} ${e.whatsapp} ${e.description}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHead title="Enquiries" subtitle="Custom design requests sent from the website." />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, number or text" className="h-10 w-full rounded-xl border border-input bg-white pl-9 pr-3 text-sm" />
        </div>
        <select value={status} onChange={e => setStatus(e.target.value)} className="h-10 rounded-xl border border-input bg-white px-3 text-sm">
          <option value="">All</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
        </select>
      </div>
      <div className="space-y-3">
        {rows.map(e => <EnquiryCard key={e.id} e={e} />)}
        {rows.length === 0 && <p className="rounded-2xl border border-dashed border-accent py-14 text-center text-muted-foreground">{data.length ? 'No enquiries match.' : 'No enquiries yet.'}</p>}
      </div>
    </>
  );
}

function EnquiryCard({ e }: { e: { id: string; customerName: string; whatsapp: string; email: string; designCategory: string; description: string; referenceImage: string; status: string; createdAt: string | null } }) {
  const qc = useQueryClient();
  const upd = useMutation({
    mutationFn: (s: Status) => adminUpdateEnquiry({ data: { id: e.id, status: s } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['enquiries'] }),
    onError: err => toast.error(err.message),
  });
  const current = upd.isPending ? upd.variables : e.status;
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row">
      {e.referenceImage && <a href={e.referenceImage} target="_blank" rel="noopener noreferrer" className="h-28 w-24 shrink-0 overflow-hidden rounded-xl"><img src={e.referenceImage} alt="Reference" className="h-full w-full object-cover" /></a>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display font-semibold">{e.customerName}</h3>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{e.designCategory}</span>
          <span className="text-xs text-muted-foreground">{e.createdAt && <ClientOnly>{format(new Date(e.createdAt), 'd MMM yyyy, h:mm a')}</ClientOnly>}</span>
        </div>
        <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{e.description}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <a href={waLink(e.whatsapp, `Hello ${e.customerName}, thank you for your custom design enquiry with Kahaf Fashion!`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 font-semibold text-primary"><MessageCircle className="h-4 w-4" /> {e.whatsapp}</a>
          {e.email && <a href={`mailto:${e.email}`} className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5"><Mail className="h-4 w-4" /> {e.email}</a>}
        </div>
      </div>
      <div className="flex items-start gap-2">
        <select value={current} onChange={ev => upd.mutate(ev.target.value as Status)} className="h-9 rounded-lg border border-input bg-white px-2 text-sm">
          <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
        </select>
        <ConfirmDelete
          title="Delete this enquiry?"
          description="This cannot be undone."
          onConfirm={async () => {
            try { await adminDeleteEnquiry({ data: { id: e.id } }); await qc.invalidateQueries({ queryKey: ['enquiries'] }); toast.success('Enquiry deleted'); }
            catch (err) { toast.error((err as Error).message); }
          }}
          trigger={<button aria-label="Delete" className="grid h-9 w-9 place-items-center rounded-lg text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>}
        />
      </div>
    </article>
  );
}
