import { createFileRoute, Outlet } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { siteQuery } from '../lib/queries';
import { waLink } from '../lib/site';
import { SiteHeader } from '../components/SiteHeader';
import { SiteFooter } from '../components/SiteFooter';
import { CartDrawer } from '../components/Cart';

export const Route = createFileRoute('/_site')({
  loader: ({ context }) => context.queryClient.query(siteQuery),
  component: SiteLayout,
});

function SiteLayout() {
  const { data } = useSuspenseQuery(siteQuery);
  const { settings, collections, isAdmin } = data;
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <SiteHeader settings={settings} isAdmin={isAdmin} />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter settings={settings} collections={collections} />
      <CartDrawer settings={settings} />
      <a
        href={waLink(settings.whatsappNumber, `Hello ${settings.brandName}!`)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-xl transition hover:scale-105 hover:bg-deep"
      >
        <MessageCircle className="h-6 w-6" />
      </a>
    </div>
  );
}

export function useSite() {
  return useSuspenseQuery(siteQuery).data;
}
