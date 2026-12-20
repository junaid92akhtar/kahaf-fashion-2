import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router';
import { useState } from 'react';
import { logout } from 'zitejs/auth';
import { ExternalLink, FolderOpen, Images, Inbox, LayoutDashboard, LogOut, Menu, Package, Settings, X } from 'lucide-react';
import { getAdminStatus } from '../../lib/admin.functions';
import { cn } from '@project/components/lib/utils';

export const Route = createFileRoute('/admin/_panel')({
  ssr: 'data-only',
  beforeLoad: async ({ context }) => {
    if (!context.user) throw redirect({ to: '/admin/login' });
    const status = await getAdminStatus();
    if (!status.isAdmin) throw redirect({ to: '/admin/login' });
    return { user: context.user };
  },
  head: () => ({ meta: [{ title: 'Admin — Kahaf Fashion' }, { name: 'robots', content: 'noindex' }] }),
  component: Panel,
});

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/collections', label: 'Collections', icon: FolderOpen },
  { to: '/admin/media', label: 'Media library', icon: Images },
  { to: '/admin/enquiries', label: 'Enquiries', icon: Inbox },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
] as const;

function Panel() {
  const { user } = Route.useRouteContext();
  const [open, setOpen] = useState(false);
  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar p-4 text-sidebar-foreground">
      <div className="flex items-center justify-between px-2 py-3">
        <Link to="/admin" className="font-display font-bold tracking-[0.2em] text-white">KAHAF <span className="font-serif font-medium italic tracking-normal text-accent">admin</span></Link>
        <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
      </div>
      <nav className="mt-6 flex flex-col gap-1">
        {NAV.map(n => (
          <Link
            key={n.to}
            to={n.to}
            onClick={() => setOpen(false)}
            activeOptions={{ exact: 'exact' in n }}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition hover:bg-sidebar-accent data-[status=active]:bg-sidebar-primary data-[status=active]:text-sidebar-primary-foreground"
          >
            <n.icon className="h-4 w-4" /> {n.label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto space-y-1 border-t border-sidebar-border pt-4">
        <a href="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-sidebar-accent"><ExternalLink className="h-4 w-4" /> View website</a>
        <button onClick={() => logout({ returnTo: '/admin/login' })} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-sidebar-accent"><LogOut className="h-4 w-4" /> Sign out</button>
        <p className="truncate px-3 pt-2 text-xs text-sidebar-foreground/60">{user.email}</p>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>
      <div className={cn('fixed inset-0 z-50 lg:hidden', open ? 'block' : 'hidden')}>
        <div className="absolute inset-0 bg-deep/50" onClick={() => setOpen(false)} />
        <div className="absolute inset-y-0 left-0 w-64">{sidebar}</div>
      </div>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <span className="font-display font-bold tracking-[0.2em] text-deep">KAHAF admin</span>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-10"><Outlet /></main>
      </div>
    </div>
  );
}

export function PageHead({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-bold text-deep">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
