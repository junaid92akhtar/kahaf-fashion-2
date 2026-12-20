import { createFileRoute } from '@tanstack/react-router';
import { anyone } from 'zitejs/start';

export const Route = createFileRoute('/robots.txt')({
  staticData: { description: 'Robots rules pointing crawlers at the sitemap and away from admin' },
  server: {
    middleware: [anyone],
    handlers: {
      GET: async () => {
        const base = process.env.ZITE_APP_URL.replace(/\/$/, '');
        return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cart\nDisallow: /wishlist\n\nSitemap: ${base}/sitemap.xml\n`, {
          headers: { 'Content-Type': 'text/plain' },
        });
      },
    },
  },
});
