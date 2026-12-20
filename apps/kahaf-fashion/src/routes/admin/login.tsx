import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { loginWithRedirect, logout } from 'zitejs/auth';
import { Loader2, Lock, ShieldAlert } from 'lucide-react';
import { getAdminStatus } from '../../lib/admin.functions';

export const Route = createFileRoute('/admin/login')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Admin sign in — Kahaf Fashion' }, { name: 'robots', content: 'noindex' }] }),
  component: AdminLogin,
});

function AdminLogin() {
  const { user } = Route.useRouteContext();
  const status = useQuery({ queryKey: ['adminStatus', user?.id], queryFn: () => getAdminStatus(), enabled: Boolean(user) });
  return (
    <div className="grid min-h-screen place-items-center bg-deep px-4">
      <div aria-hidden className="pointer-events-none fixed left-1/4 top-1/4 h-96 w-96 rounded-full bg-primary/40 blur-3xl" />
      <div className="relative w-full max-w-sm rounded-[2rem] bg-white p-8 text-center shadow-2xl">
        <p className="font-display text-lg font-bold tracking-[0.2em] text-deep">KAHAF <span className="font-serif font-medium italic tracking-normal text-primary">fashion</span></p>
        <p className="mt-1 text-xs uppercase tracking-[0.25em] text-muted-foreground">Admin</p>
        {!user ? (
          <>
            <Lock className="mx-auto mt-8 h-10 w-10 text-primary" />
            <h1 className="mt-4 font-display text-2xl font-bold">Sign in to manage your store</h1>
            <p className="mt-2 text-sm text-muted-foreground">We'll email you a one-time sign-in code.</p>
            <button onClick={() => loginWithRedirect({ redirectUrl: '/admin' })} className="btn-primary mt-6 w-full">Sign in</button>
          </>
        ) : status.isLoading ? (
          <Loader2 className="mx-auto mt-10 h-8 w-8 animate-spin text-primary" />
        ) : status.data?.isAdmin ? (
          <>
            <h1 className="mt-8 font-display text-2xl font-bold">Welcome back</h1>
            <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
            <Link to="/admin" className="btn-primary mt-6 w-full">Open dashboard</Link>
          </>
        ) : (
          <>
            <ShieldAlert className="mx-auto mt-8 h-10 w-10 text-destructive" />
            <h1 className="mt-4 font-display text-2xl font-bold">No admin access</h1>
            <p className="mt-2 text-sm text-muted-foreground">{user.email} isn't on the admin list. Ask an existing admin to add you under Settings.</p>
            <button onClick={() => logout({ returnTo: '/admin/login' })} className="btn-outline mt-6 w-full">Sign out</button>
          </>
        )}
        <Link to="/" className="mt-6 inline-block text-xs text-muted-foreground hover:text-primary">← Back to the website</Link>
      </div>
    </div>
  );
}
