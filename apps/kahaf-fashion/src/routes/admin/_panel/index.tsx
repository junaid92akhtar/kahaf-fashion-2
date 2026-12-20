import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ClientOnly } from '@tanstack/react-router';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, CheckCircle2, FolderOpen, Package, Plus, Star } from 'lucide-react';
import { dashboardQuery } from '../../../lib/admin-queries';
import { inr } from '../../../lib/site';
import { PageHead } from '../_panel';

export const Route = createFileRoute('/admin/_panel/')({
  loader: ({ context }) => context.queryClient.query(dashboardQuery),
  component: Dashboard,
});

const ago = (d: string | null) => (d ? <ClientOnly fallback="">{formatDistanceToNow(new Date(d), { addSuffix: true })}</ClientOnly> : '');

function Dashboard() {
  const { data } = useSuspenseQuery(dashboardQuery);
  const stats = [
    { label: 'Total products', value: data.total, icon: Package },
    { label: 'Live on website', value: data.active, icon: CheckCircle2 },
    { label: 'Out of stock', value: data.outOfStock, icon: AlertTriangle },
    { label: 'Featured', value: data.featured, icon: Star },
    { label: 'Collections', value: data.collections, icon: FolderOpen },
  ];
  return (
    <>
      <PageHead title="Dashboard" subtitle="An overview of your store." action={<Link to="/admin/products/new" className="btn-primary"><Plus className="h-4 w-4" /> Add product</Link>} />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map(s => (
          <div key={s.label} className="rounded-2xl border border-border bg-card p-5">
            <s.icon className="h-5 w-5 text-primary" />
            <p className="mt-4 font-display text-3xl font-bold text-deep">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>
      {data.drafts > 0 && <p className="mt-4 text-sm text-muted-foreground">{data.drafts} draft{data.drafts > 1 ? 's' : ''} not yet published.</p>}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Panel title="Recently added" link={{ to: '/admin/products', label: 'All products' }}>
          {data.recentProducts.length === 0 ? <Empty text="No products yet. Add your first one!" /> : data.recentProducts.map(p => (
            <Link key={p.id} to="/admin/products/$id" params={{ id: p.id }} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary">
              <div className="h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-secondary">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{p.name}</p><p className="text-xs text-muted-foreground">{p.code} · {p.status}</p></div>
              <span className="text-sm font-semibold">{inr(p.price)}</span>
            </Link>
          ))}
        </Panel>
        <Panel title="Recent enquiries" link={{ to: '/admin/enquiries', label: 'All enquiries' }}>
          {data.recentEnquiries.length === 0 ? <Empty text="No enquiries yet." /> : data.recentEnquiries.map(e => (
            <div key={e.id} className="flex items-center justify-between gap-3 rounded-xl p-2">
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{e.name}</p><p className="text-xs text-muted-foreground">{e.category} · {ago(e.createdAt)}</p></div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs capitalize">{e.status}</span>
            </div>
          ))}
        </Panel>
        <Panel title="Admin activity">
          {data.activity.length === 0 ? <Empty text="Changes you make will show up here." /> : data.activity.map(a => (
            <div key={a.id} className="rounded-xl p-2 text-sm">
              <span className="font-semibold">{a.action}</span> <span className="text-muted-foreground">— {a.detail}</span>
              <p className="text-xs text-muted-foreground">{a.email} · {ago(a.createdAt)}</p>
            </div>
          ))}
        </Panel>
      </div>
    </>
  );
}

function Panel({ title, link, children }: { title: string; link?: { to: '/admin/products' | '/admin/enquiries'; label: string }; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-display font-semibold">{title}</h2>{link && <Link to={link.to} className="text-xs font-semibold text-primary">{link.label} →</Link>}</div>
      <div className="space-y-1">{children}</div>
    </section>
  );
}

const Empty = ({ text }: { text: string }) => <p className="py-6 text-center text-sm text-muted-foreground">{text}</p>;
