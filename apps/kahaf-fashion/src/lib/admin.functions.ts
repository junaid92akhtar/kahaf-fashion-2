import { z } from 'zod';
import { signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';
import { isAdminEmail, isTrustedUpload, loadSettings, logActivity, parseImages, requireAdmin, toCollection, toProduct } from './store.server';
import { DEFAULT_SETTINGS, mergeSettings, slugify } from './site';

const url = z.string().url().refine(isTrustedUpload, { error: 'Images must be uploaded through the media uploader.' });
const optUrl = z.union([z.literal(''), url]);

export const getAdminStatus = signedInFn({ method: 'GET', description: 'Whether the signed-in user is an admin' }).handler(
  async ({ context }) => ({ isAdmin: await isAdminEmail(context.user.email), email: context.user.email }),
);

export const getDashboard = signedInFn({ method: 'GET', description: 'Admin dashboard statistics and recent activity' }).handler(
  async ({ context }) => {
    await requireAdmin(context.user);
    const [stats, cols, recentP, recentE, activity] = await Promise.all([
      zite.sql({
        query: `SELECT COUNT(*) AS "total",
          COUNT(*) FILTER (WHERE COALESCE("isActive", true) AND COALESCE("status",'published') = 'published') AS "active",
          COUNT(*) FILTER (WHERE COALESCE("stock",0) <= 0) AS "outOfStock",
          COUNT(*) FILTER (WHERE "featured" = true) AS "featured",
          COUNT(*) FILTER (WHERE "status" = 'draft') AS "drafts"
          FROM "Products"`,
      }),
      zite.sql({ query: `SELECT COUNT(*) AS "n" FROM "Collections"` }),
      zite.products.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 5 }),
      zite.enquiries.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 5 }),
      zite.adminActivity.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 8 }),
    ]);
    const s = stats.rows[0] ?? {};
    return {
      total: Number(s.total ?? 0),
      active: Number(s.active ?? 0),
      outOfStock: Number(s.outOfStock ?? 0),
      featured: Number(s.featured ?? 0),
      drafts: Number(s.drafts ?? 0),
      collections: Number(cols.rows[0]?.n ?? 0),
      recentProducts: recentP.records.map(toProduct),
      recentEnquiries: recentE.records.map(e => ({ id: e.id, name: e.customerName ?? '', category: e.designCategory ?? '', status: e.enquiryStatus ?? 'new', createdAt: e.createdAt ?? null })),
      activity: activity.records.map(a => ({ id: a.id, action: a.action ?? '', detail: a.detail ?? '', email: a.actorEmail ?? '', createdAt: a.createdAt ?? null })),
    };
  },
);

// ---------- Products ----------
export const adminListProducts = signedInFn({ method: 'GET', description: 'All products for the admin table' }).handler(async ({ context }) => {
  await requireAdmin(context.user);
  const { records } = await zite.products.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 2000 });
  return records.map(toProduct);
});

export const adminGetProduct = signedInFn({ method: 'GET', description: 'One product for editing' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const r = await zite.products.findOne({ id: data.id });
    return r ? toProduct(r) : null;
  });

const productInput = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().min(1).max(60),
  price: z.number().min(0).max(10_000_000),
  originalPrice: z.number().min(0).nullable(),
  category: z.string().max(100),
  description: z.string().max(5000),
  stock: z.number().int().min(0).max(1_000_000),
  images: z.array(url).max(15),
  image: optUrl,
  featured: z.boolean(),
  isActive: z.boolean(),
  status: z.enum(['draft', 'published']),
  tags: z.array(z.string().trim().max(40)).max(20),
  seoTitle: z.string().max(70),
  seoDescription: z.string().max(170),
});

function toRecord(d: z.infer<typeof productInput>) {
  if (d.status === 'published' && d.images.length === 0) throw new ZiteError('BAD_REQUEST', 'Add at least one image before publishing.');
  if (d.originalPrice != null && d.originalPrice > 0 && d.originalPrice < d.price)
    throw new ZiteError('BAD_REQUEST', 'Original price should be higher than the selling price.');
  return {
    name: d.name,
    code: d.code,
    price: d.price,
    originalPrice: d.originalPrice || null,
    category: d.category,
    description: d.description,
    stock: d.stock,
    images: JSON.stringify(d.images),
    image: d.image || d.images[0] || null,
    featured: d.featured,
    isActive: d.isActive,
    status: d.status,
    tags: d.tags.join(', '),
    seoTitle: d.seoTitle,
    seoDescription: d.seoDescription,
  };
}

async function assertUniqueCode(code: string, exceptId?: string) {
  const res = await zite.sql({ query: `SELECT id FROM "Products" WHERE LOWER("code") = LOWER($1) LIMIT 2`, params: [code] });
  if (res.rows.some(r => String(r.id) !== exceptId)) throw new ZiteError('CONFLICT', `Product code "${code}" is already used.`);
}

export const adminCreateProduct = signedInFn({ method: 'POST', description: 'Creates a product' })
  .validator(productInput)
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await assertUniqueCode(data.code);
    const rec = await zite.products.create({ record: toRecord(data) });
    await logActivity(context.user.email, data.status === 'draft' ? 'Saved draft' : 'Published product', `${data.name} (${data.code})`);
    return { id: rec.id };
  });

export const adminUpdateProduct = signedInFn({ method: 'POST', description: 'Updates a product' })
  .validator(productInput.extend({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const existing = await zite.products.findOne({ id: data.id });
    if (!existing) throw new ZiteError('NOT_FOUND', 'Product not found');
    await assertUniqueCode(data.code, data.id);
    const { id, ...rest } = data;
    await zite.products.update({ id, record: toRecord(rest) });
    await logActivity(context.user.email, 'Updated product', `${data.name} (${data.code})`);
    return { id };
  });

export const adminQuickUpdateProduct = signedInFn({ method: 'POST', description: 'Toggles featured/active or sets stock on a product' })
  .validator(z.object({ id: z.string(), featured: z.boolean().optional(), isActive: z.boolean().optional(), stock: z.number().int().min(0).optional() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const { id, ...patch } = data;
    const existing = await zite.products.findOne({ id });
    if (!existing) throw new ZiteError('NOT_FOUND', 'Product not found');
    await zite.products.update({ id, record: patch });
    await logActivity(context.user.email, 'Updated product', `${existing.name ?? ''}: ${Object.keys(patch).join(', ')}`);
  });

export const adminDeleteProduct = signedInFn({ method: 'POST', description: 'Deletes a product' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const existing = await zite.products.findOne({ id: data.id });
    if (!existing) throw new ZiteError('NOT_FOUND', 'Product not found');
    await zite.products.delete({ id: data.id });
    await logActivity(context.user.email, 'Deleted product', `${existing.name ?? ''} (${existing.code ?? ''})`);
  });

// ---------- Collections ----------
export const adminListCollections = signedInFn({ method: 'GET', description: 'All collections with product counts' }).handler(async ({ context }) => {
  await requireAdmin(context.user);
  const [cols, counts] = await Promise.all([
    zite.collections.findAll({ sort: [{ field: 'sortOrder', direction: 'asc' }], limit: 500 }),
    zite.sql({ query: `SELECT "category", COUNT(*) AS "n" FROM "Products" GROUP BY "category"` }),
  ]);
  const map = new Map(counts.rows.map(r => [String(r.category ?? ''), Number(r.n)]));
  return cols.records.map(c => ({ ...toCollection(c), productCount: map.get(c.slug ?? '') ?? 0 }));
});

const collectionInput = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(80),
  description: z.string().max(1000),
  coverImage: optUrl,
  sortOrder: z.number().int(),
  isActive: z.boolean(),
});

export const adminSaveCollection = signedInFn({ method: 'POST', description: 'Creates or updates a collection' })
  .validator(collectionInput.extend({ id: z.string().optional() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const slug = slugify(data.slug || data.name);
    if (!slug) throw new ZiteError('BAD_REQUEST', 'Slug is required');
    const clash = await zite.collections.findOne({ filters: { slug } });
    if (clash && clash.id !== data.id) throw new ZiteError('CONFLICT', `Slug "${slug}" is already used.`);
    const record = { name: data.name, slug, description: data.description, coverImage: data.coverImage || null, sortOrder: data.sortOrder, isActive: data.isActive };
    if (data.id) {
      const old = await zite.collections.findOne({ id: data.id });
      if (!old) throw new ZiteError('NOT_FOUND', 'Collection not found');
      await zite.collections.update({ id: data.id, record });
      if (old.slug && old.slug !== slug) {
        const { records } = await zite.products.findAll({ filters: { category: old.slug }, limit: 2000 });
        for (let i = 0; i < records.length; i += 20)
          await Promise.all(records.slice(i, i + 20).map(p => zite.products.update({ id: p.id, record: { category: slug } })));
      }
      await logActivity(context.user.email, 'Updated collection', data.name);
    } else {
      await zite.collections.create({ record });
      await logActivity(context.user.email, 'Created collection', data.name);
    }
  });

export const adminReorderCollections = signedInFn({ method: 'POST', description: 'Saves collection order' })
  .validator(z.object({ ids: z.array(z.string()).max(200) }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await Promise.all(data.ids.map((id, i) => zite.collections.update({ id, record: { sortOrder: i + 1 } })));
  });

export const adminDeleteCollection = signedInFn({ method: 'POST', description: 'Deletes a collection' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const c = await zite.collections.findOne({ id: data.id });
    if (!c) throw new ZiteError('NOT_FOUND', 'Collection not found');
    await zite.collections.delete({ id: data.id });
    await logActivity(context.user.email, 'Deleted collection', c.name ?? '');
  });

// ---------- Media ----------
export const adminListMedia = signedInFn({ method: 'GET', description: 'Media library with where each image is used' }).handler(async ({ context }) => {
  await requireAdmin(context.user);
  const [media, products, cols, settings] = await Promise.all([
    zite.media.findAll({ sort: [{ field: 'uploadedAt', direction: 'desc' }], limit: 2000 }),
    zite.products.findAll({ limit: 2000, fields: ['name', 'images', 'image'] as never }),
    zite.collections.findAll({ limit: 500 }),
    loadSettings(),
  ]);
  const usage = new Map<string, string[]>();
  const use = (u: string, where: string) => usage.set(u, [...(usage.get(u) ?? []), where]);
  for (const p of products.records) for (const u of parseImages(p.images, p.image)) use(u, `Product: ${p.name ?? ''}`);
  for (const c of cols.records) if (c.coverImage) use(c.coverImage, `Collection: ${c.name ?? ''}`);
  const sImgs = [settings.logoUrl, ...settings.heroImages, ...settings.craftImages, ...settings.lookbookImages, ...settings.socialImages];
  for (const u of sImgs) if (u) use(u, 'Website settings');
  return media.records.map(m => ({
    id: m.id,
    fileName: m.fileName ?? '',
    url: m.url ?? '',
    mimeType: m.mimeType ?? '',
    size: Number(m.size ?? 0),
    width: Number(m.width ?? 0),
    height: Number(m.height ?? 0),
    uploadedAt: m.uploadedAt ?? null,
    usedIn: [...new Set(usage.get(m.url ?? '') ?? [])],
  }));
});

export const adminAddMedia = signedInFn({ method: 'POST', description: 'Records an uploaded image in the media library' })
  .validator(
    z.object({
      url,
      fileName: z.string().max(200),
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      size: z.number().int().min(1).max(10 * 1024 * 1024),
      width: z.number().int().min(0),
      height: z.number().int().min(0),
    }),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const rec = await zite.media.create({ record: data });
    return { id: rec.id };
  });

export const adminDeleteMedia = signedInFn({ method: 'POST', description: 'Removes an image from the media library' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const m = await zite.media.findOne({ id: data.id });
    if (!m) throw new ZiteError('NOT_FOUND', 'Image not found');
    await zite.media.delete({ id: data.id });
    await logActivity(context.user.email, 'Deleted image', m.fileName ?? '');
  });

// ---------- Enquiries ----------
export const adminListEnquiries = signedInFn({ method: 'GET', description: 'Custom design enquiries' }).handler(async ({ context }) => {
  await requireAdmin(context.user);
  const { records } = await zite.enquiries.findAll({ sort: [{ field: 'createdAt', direction: 'desc' }], limit: 2000 });
  return records.map(e => ({
    id: e.id,
    customerName: e.customerName ?? '',
    whatsapp: e.whatsapp ?? '',
    email: e.email ?? '',
    designCategory: e.designCategory ?? '',
    description: e.description ?? '',
    referenceImage: e.referenceImage ?? '',
    status: (e.enquiryStatus ?? 'new') as string,
    createdAt: e.createdAt ?? null,
  }));
});

export const adminUpdateEnquiry = signedInFn({ method: 'POST', description: 'Changes an enquiry status' })
  .validator(z.object({ id: z.string(), status: z.enum(['new', 'contacted', 'closed']) }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await zite.enquiries.update({ id: data.id, record: { enquiryStatus: data.status } });
  });

export const adminDeleteEnquiry = signedInFn({ method: 'POST', description: 'Deletes an enquiry' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await zite.enquiries.delete({ id: data.id });
    await logActivity(context.user.email, 'Deleted enquiry', data.id);
  });

// ---------- Settings & admins ----------
export const adminGetSettings = signedInFn({ method: 'GET', description: 'Website settings and admin list' }).handler(async ({ context }) => {
  await requireAdmin(context.user);
  const [settings, admins] = await Promise.all([loadSettings(), zite.adminUsers.findAll({ limit: 200 })]);
  return { settings, admins: admins.records.map(a => ({ id: a.id, email: a.email ?? '' })) };
});

const settingsInput = z.object({
  brandName: z.string().trim().min(1).max(60),
  logoUrl: optUrl,
  announcement: z.string().max(200),
  heroHeading: z.string().max(80),
  heroSubheading: z.string().max(80),
  heroText: z.string().max(400),
  heroImages: z.array(url).min(1).max(5),
  whatsappNumber: z.string().regex(/^\d{10,15}$/, { error: 'Digits only, with country code (e.g. 919876543210)' }),
  contactEmail: z.union([z.literal(''), z.string().email()]),
  address: z.string().max(300),
  instagram: z.union([z.literal(''), z.string().url()]),
  facebook: z.union([z.literal(''), z.string().url()]),
  youtube: z.union([z.literal(''), z.string().url()]),
  footerText: z.string().max(200),
  aboutText: z.string().max(3000),
  craftText: z.string().max(1000),
  featuredProductIds: z.array(z.string()).max(12),
  sections: z.record(z.string(), z.boolean()),
  craftImages: z.array(url).max(6),
  lookbookImages: z.array(url).max(8),
  socialImages: z.array(url).max(12),
  privacyPolicy: z.string().max(20000),
  terms: z.string().max(20000),
});

export const adminSaveSettings = signedInFn({ method: 'POST', description: 'Saves website settings' })
  .validator(settingsInput)
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const merged = mergeSettings({ ...DEFAULT_SETTINGS, ...data, sections: { ...DEFAULT_SETTINGS.sections, ...data.sections } });
    await zite.siteSettings.bulkCreate({ records: [{ key: 'main', data: JSON.stringify(merged) }], matchOn: ['key'] });
    await logActivity(context.user.email, 'Updated settings', 'Website settings');
  });

export const adminAddAdmin = signedInFn({ method: 'POST', description: 'Grants admin access to an email' })
  .validator(z.object({ email: z.string().email() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    await zite.adminUsers.bulkCreate({ records: [{ email: data.email.toLowerCase() }], matchOn: ['email'] });
    await logActivity(context.user.email, 'Added admin', data.email);
  });

export const adminRemoveAdmin = signedInFn({ method: 'POST', description: 'Removes admin access' })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.user);
    const a = await zite.adminUsers.findOne({ id: data.id });
    if (!a) throw new ZiteError('NOT_FOUND', 'Admin not found');
    if ((a.email ?? '').toLowerCase() === context.user.email.toLowerCase()) throw new ZiteError('BAD_REQUEST', 'You cannot remove yourself.');
    await zite.adminUsers.delete({ id: data.id });
    await logActivity(context.user.email, 'Removed admin', a.email ?? '');
  });
