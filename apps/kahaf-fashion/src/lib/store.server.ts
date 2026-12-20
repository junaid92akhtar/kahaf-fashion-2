import { zite } from 'zitejs/db';
import type { ProductsRecordType, CollectionsRecordType } from 'zitejs/db';
import { ZiteError } from 'zitejs/start';
import { mergeSettings, type Collection, type Product, type Settings } from './site';

export function parseImages(raw: string | undefined | null, cover?: string | null): string[] {
  let list: string[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === 'string');
    } catch {
      list = raw.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
    }
  }
  if (cover && !list.includes(cover)) list.unshift(cover);
  return list;
}

export function toProduct(r: ProductsRecordType): Product {
  const images = parseImages(r.images, r.image);
  return {
    id: r.id,
    name: r.name ?? 'Untitled',
    code: r.code ?? '',
    price: Number(r.price ?? 0),
    originalPrice: r.originalPrice ? Number(r.originalPrice) : null,
    category: r.category ?? '',
    description: r.description ?? '',
    images,
    image: r.image || images[0] || '',
    stock: Number(r.stock ?? 0),
    featured: Boolean(r.featured),
    isActive: r.isActive !== false,
    status: r.status === 'draft' ? 'draft' : 'published',
    tags: (r.tags ?? '').split(',').map(t => t.trim()).filter(Boolean),
    seoTitle: r.seoTitle ?? '',
    seoDescription: r.seoDescription ?? '',
    createdAt: r.createdAt ?? null,
  };
}

export function toCollection(r: CollectionsRecordType): Collection {
  return {
    id: r.id,
    name: r.name ?? '',
    slug: r.slug ?? '',
    description: r.description ?? '',
    coverImage: r.coverImage ?? '',
    sortOrder: Number(r.sortOrder ?? 0),
    isActive: r.isActive !== false,
  };
}

export const isPublic = (p: Product) => p.isActive && p.status === 'published';

export async function loadSettings(): Promise<Settings> {
  const row = await zite.siteSettings.findOne({ filters: { key: 'main' } });
  let raw: Partial<Settings> | null = null;
  try {
    raw = row?.data ? JSON.parse(row.data) : null;
  } catch {
    raw = null;
  }
  return mergeSettings(raw);
}

export async function isAdminEmail(email: string | undefined | null) {
  if (!email) return false;
  const { records } = await zite.adminUsers.findAll({ limit: 200 });
  return records.some(r => (r.email ?? '').toLowerCase() === email.toLowerCase());
}

export async function requireAdmin(user: { email: string }) {
  if (!(await isAdminEmail(user.email))) throw new ZiteError('FORBIDDEN', 'You do not have admin access.');
}

export async function logActivity(email: string, action: string, detail: string) {
  await zite.adminActivity.create({ record: { action, detail: detail.slice(0, 250), actorEmail: email } });
}

export const isTrustedUpload = (url: string) =>
  /^https:\/\/(eu-)?uploads\.zite\.com\//.test(url) || /^https:\/\/images\.fillout\.com\//.test(url);
