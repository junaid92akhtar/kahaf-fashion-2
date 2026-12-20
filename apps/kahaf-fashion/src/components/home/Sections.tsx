import { Link } from '@tanstack/react-router';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef, useState } from 'react';
import { ArrowRight, Instagram, MessageCircle } from 'lucide-react';
import { waLink, type Collection, type Product, type Settings } from '../../lib/site';
import { ProductCard } from '../ProductCard';

export function SectionHead({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="mt-3 font-display text-3xl font-bold text-deep sm:text-5xl">
          {title}
        </motion.h2>
      </div>
      {action}
    </div>
  );
}

export function ProductRow({ eyebrow, title, products, collections }: { eyebrow: string; title: string; products: Product[]; collections: Collection[] }) {
  return (
    <section className="container-x py-16 lg:py-24">
      <SectionHead eyebrow={eyebrow} title={title} action={<Link to="/shop" className="btn-outline">View all <ArrowRight className="h-4 w-4" /></Link>} />
      {products.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-accent bg-secondary/50 px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-deep">New pieces are on their way.</p>
          <p className="mt-1 text-sm text-muted-foreground">Check back soon, or message us about a custom design.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p, i) => <ProductCard key={p.id} product={p} collections={collections} index={i} />)}
        </div>
      )}
    </section>
  );
}

export function Categories({ collections }: { collections: Collection[] }) {
  return (
    <section className="bg-secondary/60 py-16 lg:py-24">
      <div className="container-x">
        <SectionHead eyebrow="Explore" title="Shop by craft" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {collections.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.6 }} className={i % 2 ? 'lg:mt-12' : ''}>
              <Link to="/shop" search={{ category: c.slug }} className="group relative block aspect-[3/4] overflow-hidden rounded-3xl bg-deep">
                {c.coverImage && <img src={c.coverImage} alt={c.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-90 transition duration-700 group-hover:scale-110" />}
                <div className="absolute inset-0 bg-gradient-to-t from-deep/90 via-deep/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <span className="font-display text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="font-display text-lg font-semibold leading-tight sm:text-xl">{c.name}</h3>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Craft({ settings }: { settings: Settings }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y1 = useTransform(scrollYProgress, [0, 1], [60, -60]);
  const y2 = useTransform(scrollYProgress, [0, 1], [-30, 50]);
  const [a, b, c] = settings.craftImages;
  return (
    <section ref={ref} className="container-x grid items-center gap-12 py-20 lg:grid-cols-2 lg:py-28">
      <div className="relative grid grid-cols-2 gap-4">
        {a && <motion.img style={{ y: y1 }} src={a} alt="Close-up of embroidery detail" loading="lazy" className="aspect-[3/4] w-full rounded-3xl object-cover shadow-lg" />}
        <div className="flex flex-col gap-4 pt-16">
          {b && <motion.img style={{ y: y2 }} src={b} alt="Hand embroidery detail" loading="lazy" className="aspect-square w-full rounded-3xl object-cover shadow-lg" />}
          {c && <img src={c} alt="Neckline embroidery detail" loading="lazy" className="aspect-square w-full rounded-3xl object-cover shadow-lg" />}
        </div>
      </div>
      <div>
        <p className="eyebrow">Craftsmanship</p>
        <h2 className="mt-4 font-display text-4xl font-bold leading-[1.02] text-deep sm:text-6xl">
          EVERY DETAIL <span className="font-serif font-medium italic text-primary">tells a story.</span>
        </h2>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">{settings.craftText}</p>
        <Link to="/collections" className="btn-outline mt-8">Explore the crafts</Link>
      </div>
    </section>
  );
}

export function CustomBanner({ settings }: { settings: Settings }) {
  return (
    <section className="container-x py-10">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-deep px-6 py-16 text-center text-white sm:px-16 sm:py-24">
        <div aria-hidden className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-primary/60 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -right-10 h-80 w-80 rounded-full bg-accent/40 blur-3xl" />
        <div className="relative">
          <p className="eyebrow text-accent">Made for you</p>
          <h2 className="mt-4 font-display text-4xl font-bold sm:text-6xl">YOUR VISION. <span className="font-serif font-medium italic text-accent">Our craft.</span></h2>
          <p className="mx-auto mt-5 max-w-xl text-white/80">Have something special in mind? Share your idea and let us help bring it to life.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/custom-design" className="btn-primary bg-white text-deep hover:bg-accent">Create your custom design</Link>
            <a href={waLink(settings.whatsappNumber, `Hello ${settings.brandName}! I'm interested in discussing a custom design.`)} target="_blank" rel="noopener noreferrer" className="btn-outline border-white/30 bg-transparent text-white hover:border-white hover:text-white">
              <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Lookbook({ images }: { images: string[] }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) return null;
  return (
    <section className="container-x py-20 lg:py-28">
      <SectionHead eyebrow="Lookbook" title="Moments in colour" />
      <div className="flex h-[420px] gap-3 sm:h-[560px]">
        {images.map((src, i) => (
          <motion.button
            key={src + i}
            onMouseEnter={() => setActive(i)}
            onClick={() => setActive(i)}
            animate={{ flex: active === i ? 4 : 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative min-w-0 overflow-hidden rounded-3xl"
            aria-label={`Lookbook image ${i + 1}`}
          >
            <img src={src} alt={`Lookbook look ${i + 1}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-deep/20" />
            <span className="absolute bottom-4 left-4 font-display text-sm font-semibold text-white">{String(i + 1).padStart(2, '0')}</span>
          </motion.button>
        ))}
      </div>
    </section>
  );
}

export function AboutTeaser({ settings, image }: { settings: Settings; image?: string }) {
  return (
    <section className="bg-secondary/60 py-20 lg:py-28">
      <div className="container-x grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
        {image && <motion.img initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }} src={image} alt={`${settings.brandName} story`} loading="lazy" className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-lg" />}
        <div>
          <p className="eyebrow">Our story</p>
          <h2 className="mt-4 font-display text-4xl font-bold text-deep sm:text-5xl">Fashion, <span className="font-serif font-medium italic text-primary">made personal.</span></h2>
          <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-muted-foreground">{settings.aboutText}</p>
          <Link to="/about" className="btn-outline mt-8">Read our story</Link>
        </div>
      </div>
    </section>
  );
}

export function SocialGallery({ settings }: { settings: Settings }) {
  if (settings.socialImages.length === 0) return null;
  const inner = (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {settings.socialImages.map((src, i) => (
        <motion.div key={src + i} initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="group relative aspect-square overflow-hidden rounded-2xl">
          <img src={src} alt={`${settings.brandName} social post ${i + 1}`} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
          <div className="absolute inset-0 grid place-items-center bg-deep/50 opacity-0 transition group-hover:opacity-100"><Instagram className="h-6 w-6 text-white" /></div>
        </motion.div>
      ))}
    </div>
  );
  return (
    <section className="container-x py-20">
      <SectionHead eyebrow="Follow along" title="@kahaffashion" action={settings.instagram ? <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className="btn-outline"><Instagram className="h-4 w-4" /> Follow us</a> : undefined} />
      {settings.instagram ? <a href={settings.instagram} target="_blank" rel="noopener noreferrer">{inner}</a> : inner}
    </section>
  );
}
