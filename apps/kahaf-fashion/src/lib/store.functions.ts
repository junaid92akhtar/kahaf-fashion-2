import { z } from 'zod';
import { publicFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import type { ProductsRecordType } from 'zitejs/db';
import { isAdminEmail, isPublic, isTrustedUpload, loadSettings, toCollection, toProduct } from './store.server';

const PAGE_SIZE = 12;
const PUBLIC_WHERE = `COALESCE("isActive", true) = true AND COALESCE("status", 'published') = 'published'`;
const COLS = `id, "name", "code", "price", "originalPrice", "category", "images", "image", "stock", "featured", "isActive", "status", "tags", "createdAt"`;

export const getSiteSettings = publicFn({ method: 'GET', description: 'Public storefront settings and active collections' }).handler(
  async ({ context }) => {
    const [settings, cols, admin] = await Promise.all([
      loadSettings(),
      zite.collections.findAll({ sort: [{ field: 'sortOrder', direction: 'asc' }], limit: 200 }),
      context.user ? isAdminEmail(context.user.email) : Promise.resolve(false),
    ]);
    return { settings, collections: cols.records.map(toCollection).filter(c => c.isActive), isAdmin: admin };
  },
);

export const listProducts = publicFn({ method: 'GET', description: 'Searches and filters published products for the shop' })
  .validator(
    z.object({
      q: z.string().optional(),
      category: z.string().optional(),
      minPrice: z.number().optional(),
      maxPrice: z.number().optional(),
      availability: z.enum(['all', 'in', 'out']).optional(),
      featured: z.boolean().optional(),
      sort: z.enum(['newest', 'price-asc', 'price-desc', 'featured']).optional(),
      page: z.number().int().min(1).optional(),
      limit: z.number().int().min(1).max(48).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const where = [PUBLIC_WHERE];
    const params: unknown[] = [];
    const add = (sql: string, v: unknown) => {
      params.push(v);
      where.push(sql.replaceAll('$?', `$${params.length}`));
    };
    if (data.q?.trim()) add(`("name" ILIKE $? OR "code" ILIKE $? OR "tags" ILIKE $? OR "description" ILIKE $?)`, `%${data.q.trim()}%`);
    if (data.category) add(`"category" = $?`, data.category);
    if (data.minPrice != null) add(`COALESCE("price",0) >= $?`, data.minPrice);
    if (data.maxPrice != null) add(`COALESCE("price",0) <= $?`, data.maxPrice);
    if (data.availability === 'in') where.push(`COALESCE("stock",0) > 0`);
    if (data.availability === 'out') where.push(`COALESCE("stock",0) <= 0`);
    if (data.featured) where.push(`"featured" = true`);
    const order = {
      newest: 'created_at DESC',
      'price-asc': 'COALESCE("price",0) ASC, created_at DESC',
      'price-desc': 'COALESCE("price",0) DESC, created_at DESC',
      featured: 'COALESCE("featured", false) DESC, created_at DESC',
    }[data.sort ?? 'newest'];
    const limit = data.limit ?? PAGE_SIZE;
    const page = data.page ?? 1;
    const res = await zite.sql({
      query: `SELECT ${COLS}, COUNT(*) OVER() AS "total" FROM "Products" WHERE ${where.join(' AND ')} ORDER BY ${order}, id LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    });
    const total = Number(res.rows[0]?.total ?? 0);
    return {
      products: res.rows.map(r => toProduct(r as unknown as ProductsRecordType)),
      total,
      page,
      pageCount: Math.max(1, Math.ceil(total / limit)),
    };
  });

export const getProduct = publicFn({ method: 'GET', description: 'One published product with related products' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data }) => {
    const rec = await zite.products.findOne({ id: data.id });
    if (!rec) return null;
    const product = toProduct(rec);
    if (!isPublic(product)) return null;
    const rel = await zite.sql({
      query: `SELECT ${COLS} FROM "Products" WHERE ${PUBLIC_WHERE} AND id <> $1 ORDER BY ("category" = $2) DESC, created_at DESC LIMIT 4`,
      params: [product.id, product.category],
    });
    return { product, related: rel.rows.map(r => toProduct(r as unknown as ProductsRecordType)) };
  });

export const getProductsByIds = publicFn({ method: 'GET', description: 'Published products by id, for the cart and wishlist' })
  .validator(z.object({ ids: z.array(z.string()).max(100) }))
  .handler(async ({ data }) => {
    if (data.ids.length === 0) return [];
    const res = await zite.sql({ query: `SELECT ${COLS} FROM "Products" WHERE ${PUBLIC_WHERE} AND id::text = ANY($1)`, params: [data.ids] });
    return res.rows.map(r => toProduct(r as unknown as ProductsRecordType));
  });

export const getHomeProducts = publicFn({ method: 'GET', description: 'Featured products and new arrivals for the homepage' }).handler(
  async () => {
    const settings = await loadSettings();
    const [featured, latest] = await Promise.all([
      zite.sql({ query: `SELECT ${COLS} FROM "Products" WHERE ${PUBLIC_WHERE} AND "featured" = true ORDER BY created_at DESC LIMIT 8` }),
      zite.sql({ query: `SELECT ${COLS} FROM "Products" WHERE ${PUBLIC_WHERE} ORDER BY created_at DESC LIMIT 8` }),
    ]);
    let featuredList = featured.rows.map(r => toProduct(r as unknown as ProductsRecordType));
    if (settings.featuredProductIds.length) {
      const order = settings.featuredProductIds;
      const res = await zite.sql({ query: `SELECT ${COLS} FROM "Products" WHERE ${PUBLIC_WHERE} AND id::text = ANY($1)`, params: [order] });
      featuredList = res.rows.map(r => toProduct(r as unknown as ProductsRecordType)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    }
    return { featured: featuredList, latest: latest.rows.map(r => toProduct(r as unknown as ProductsRecordType)) };
  },
);

export const submitEnquiry = publicFn({ method: 'POST', description: 'Saves a custom design enquiry from the website' })
  .validator(
    z.object({
      customerName: z.string().trim().min(2).max(100),
      whatsapp: z.string().trim().regex(/^\+?[0-9\s-]{8,16}$/),
      email: z.union([z.literal(''), z.string().email()]).optional(),
      designCategory: z.string().trim().min(1).max(80),
      description: z.string().trim().min(10).max(3000),
      referenceImage: z.string().optional(),
      website: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    if (data.website) return { ok: true }; // honeypot
    if (data.referenceImage && !isTrustedUpload(data.referenceImage)) throw new ZiteError('BAD_REQUEST', 'Invalid reference image.');
    await zite.enquiries.create({
      record: {
        customerName: data.customerName,
        whatsapp: data.whatsapp,
        email: data.email || null,
        designCategory: data.designCategory,
        description: data.description,
        referenceImage: data.referenceImage || null,
        enquiryStatus: 'new',
      },
    });
    return { ok: true };
  });
