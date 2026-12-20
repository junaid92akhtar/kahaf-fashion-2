// Shared (browser + server) types, defaults and helpers.
const B = 'https://images.fillout.com/933945/hsxjpsudp1/generated-images/';
export const IMG = {
  hero: B + 'dBLi2P71KKZyJaDkR3Tjbu/img_uuCCh4bmVmtoGRND.jpg',
  zari: B + '9cFcQxABZHR6jjhXAfEPp5/img_VhFjV0ZiJIoLOYCK.jpg',
  hand: B + 'uEhjUt56Co1jp4JwgypaSV/img_KesTMclR0lI1XULW.jpg',
  neck: B + '66ozNUHeGhUXfZSc3jUDsZ/img_gqv6MbJZs0qSil1K.jpg',
  sleeve: B + '7ndGHSRPwZqxMLSQpsSvVv/img_TEnICVh4YLo30-hf.jpg',
  look1: B + 'q8kjsBbpx33VtRrubyeh7f/img_K9wI_Olqzwpx2XAX.jpg',
  look2: B + 'jBDbNnvDkYk8ZYwrixt6FK/img_MeR6eAP85K6pyDev.jpg',
  flat: B + '1qY9p1koYWAwcginwUR9hB/img_FYdk-ND3x3byDvue.jpg',
  atelier: B + '8Sy8CSr5mbbGEdTYWewXQX/img_U8cgscB9qwK9MMRf.jpg',
};

export const SECTION_KEYS = ['featured', 'categories', 'newArrivals', 'craft', 'custom', 'lookbook', 'about', 'social'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export const SECTION_LABELS: Record<SectionKey, string> = {
  featured: 'Featured products',
  categories: 'Shop by category',
  newArrivals: 'New arrivals',
  craft: 'Craftsmanship',
  custom: 'Custom design banner',
  lookbook: 'Lookbook',
  about: 'About',
  social: 'Social gallery',
};

export type Settings = {
  brandName: string;
  logoUrl: string;
  announcement: string;
  heroHeading: string;
  heroSubheading: string;
  heroText: string;
  heroImages: string[];
  whatsappNumber: string;
  contactEmail: string;
  address: string;
  instagram: string;
  facebook: string;
  youtube: string;
  footerText: string;
  aboutText: string;
  craftText: string;
  featuredProductIds: string[];
  sections: Record<SectionKey, boolean>;
  craftImages: string[];
  lookbookImages: string[];
  socialImages: string[];
  privacyPolicy: string;
  terms: string;
};

export const DEFAULT_SETTINGS: Settings = {
  brandName: 'Kahaf Fashion',
  logoUrl: '',
  announcement: 'Discover the latest from Kahaf Fashion.',
  heroHeading: 'DEFINE YOUR STYLE.',
  heroSubheading: 'CREATE YOUR WORLD.',
  heroText: 'Discover handcrafted fashion, thoughtful details and designs made to express your individuality.',
  heroImages: [IMG.hero],
  whatsappNumber: '919867495547',
  contactEmail: 'kahaffashion657@gmail.com',
  address: '',
  instagram: '',
  facebook: '',
  youtube: '',
  footerText: 'Style beyond ordinary.',
  aboutText:
    'Kahaf Fashion was started by Junaid Akhtar with a simple idea: clothing should feel personal. We work with zari work, hand work, neckline designs and sleeve work, and we love helping customers shape a custom piece around their own idea.',
  craftText:
    'From zari borders to hand-finished necklines and sleeves, each piece is about the details. Look closely and you will see the care that goes into every motif.',
  featuredProductIds: [],
  sections: { featured: true, categories: true, newArrivals: true, craft: true, custom: true, lookbook: true, about: true, social: true },
  craftImages: [IMG.zari, IMG.hand, IMG.neck],
  lookbookImages: [IMG.look1, IMG.sleeve, IMG.look2, IMG.flat],
  socialImages: [IMG.look1, IMG.zari, IMG.look2, IMG.hand, IMG.flat, IMG.neck],
  privacyPolicy:
    'This page is a draft for the owner to review before publishing.\n\nWhat we collect: when you send a custom design enquiry we store your name, WhatsApp number, optional email, your design description and any reference image you upload, so that we can reply to you.\n\nYour cart and wishlist are stored only in your own browser.\n\nOrders are placed by WhatsApp, so messages you send there are handled by WhatsApp under its own privacy policy.\n\nTo ask for your enquiry data to be deleted, contact us using the details on our Contact page.',
  terms:
    'This page is a draft for the owner to review before publishing.\n\nProducts, prices and availability shown on this website can change without notice. An order is confirmed only after we reply to you on WhatsApp.\n\nCustom designs are discussed individually; timelines and prices are agreed with you before work begins.\n\nPhotographs are for illustration and colours may vary slightly between screens.\n\nFor any questions, contact us using the details on our Contact page.',
};

export function mergeSettings(raw: Partial<Settings> | null | undefined): Settings {
  const s = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  s.sections = { ...DEFAULT_SETTINGS.sections, ...(raw?.sections ?? {}) };
  return s;
}

export type Product = {
  id: string;
  name: string;
  code: string;
  price: number;
  originalPrice: number | null;
  category: string;
  description: string;
  images: string[];
  image: string;
  stock: number;
  featured: boolean;
  isActive: boolean;
  status: 'draft' | 'published';
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  createdAt: string | null;
};

export type Collection = {
  id: string;
  name: string;
  slug: string;
  description: string;
  coverImage: string;
  sortOrder: number;
  isActive: boolean;
};

export const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function waLink(number: string, text: string) {
  const digits = number.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
