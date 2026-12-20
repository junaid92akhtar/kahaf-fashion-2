import { createFileRoute } from '@tanstack/react-router';
import { anyone } from 'zitejs/start';
import { zite } from 'zitejs/db';

export const Route = createFileRoute('/sitemap.xml')({
  staticData: { description: 'XML sitemap of public pages, collections and published products' },
  server: {
    middleware: [anyone],
    handlers: {
      GET: async () => {
        const base = process.env.ZITE_APP_URL.replace(/\/$/, '');
        const [products, cols] = await Promise.all([
          zite.sql({ query: `SELECT id, updated_at FROM "Products" WHERE COALESCE("isActive", true) = true AND COALESCE("status",'published') = 'published' ORDER BY created_at DESC LIMIT 2000` }),
          zite.sql({ query: `SELECT "slug" FROM "Collections" WHERE COALESCE("isActive", true) = true` }),
        ]);
        const urls = [
          ...['', '/shop', '/collections', '/about', '/contact', '/custom-design', '/privacy-policy', '/terms'].map(p => `<url><loc>${base}${p}</loc></url>`),
          ...cols.rows.map(c => `<url><loc>${base}/shop?category=${encodeURIComponent(String(c.slug))}</loc></url>`),
          ...products.rows.map(p => `<url><loc>${base}/product/${p.id}</loc><lastmod>${new Date(String(p.updated_at)).toISOString()}</lastmod></url>`),
        ];
        const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('').replaceAll('&', '&amp;')}</urlset>`;
        return new Response(xml, { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, s-maxage=3600' } });
      },
    },
  },
});
