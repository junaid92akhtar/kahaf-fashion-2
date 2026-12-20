import { Link } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { inr, type Product, type Settings } from '../../lib/site';

const ease = [0.22, 1, 0.36, 1] as const;

function Line({ text, delay, className }: { text: string; delay: number; className?: string }) {
  return (
    <span className="block overflow-hidden">
      <motion.span className={`block ${className ?? ''}`} initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 0.9, delay, ease }}>
        {text}
      </motion.span>
    </span>
  );
}

export function Hero({ settings, spotlight }: { settings: Settings; spotlight?: Product }) {
  const img = settings.heroImages[0];
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-accent/40 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-primary/20 blur-3xl" />
      <div className="container-x relative grid items-center gap-10 pb-16 pt-10 lg:grid-cols-[1.15fr_1fr] lg:pb-24 lg:pt-16">
        <div className="relative z-10">
          <motion.p className="eyebrow flex items-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
            <Sparkles className="h-3.5 w-3.5" /> {settings.brandName} · Handcrafted
          </motion.p>
          <h1 className="mt-5 font-display text-[13vw] font-bold leading-[0.9] tracking-tighter text-deep sm:text-7xl xl:text-8xl">
            <Line text={settings.heroHeading} delay={0.15} />
          </h1>
          <h2 className="mt-3 font-serif text-[7.5vw] font-medium italic leading-none text-primary sm:text-5xl xl:text-6xl">
            <Line text={settings.heroSubheading} delay={0.35} />
          </h2>
          <motion.p className="mt-7 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
            {settings.heroText}
          </motion.p>
          <motion.div className="mt-9 flex flex-wrap gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }}>
            <Link to="/shop" className="btn-primary">Explore collection <ArrowUpRight className="h-4 w-4" /></Link>
            <Link to="/about" hash="craft" className="btn-outline">Discover our craft</Link>
          </motion.div>
        </div>
        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <svg aria-hidden viewBox="0 0 200 200" className="absolute -left-10 -top-8 h-32 w-32 text-accent motion-safe:animate-[spin_30s_linear_infinite]">
            <path fill="currentColor" d="M100 0l12 62 58-26-40 50 62 14-62 14 40 50-58-26-12 62-12-62-58 26 40-50-62-14 62-14-40-50 58 26z" />
          </svg>
          <motion.div
            className="relative aspect-[3/4] overflow-hidden rounded-[2.5rem] rounded-tl-[8rem] bg-secondary shadow-2xl"
            initial={{ opacity: 0, scale: 1.06, clipPath: 'inset(12% 0 0 0 round 2.5rem)' }}
            animate={{ opacity: 1, scale: 1, clipPath: 'inset(0% 0 0 0 round 2.5rem)' }}
            transition={{ duration: 1.2, ease }}
          >
            {img && <img src={img} alt={`${settings.brandName} editorial look`} className="h-full w-full object-cover" fetchPriority="high" />}
          </motion.div>
          <span className="absolute -right-2 top-10 hidden rotate-90 font-display text-[10px] uppercase tracking-[0.4em] text-muted-foreground sm:block">Collection 2026</span>
          {spotlight && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: [0, -8, 0] }} transition={{ opacity: { delay: 1 }, y: { delay: 1, duration: 5, repeat: Infinity, ease: 'easeInOut' } }} className="absolute -bottom-6 left-2 w-56 sm:-left-10">
              <Link to="/product/$id" params={{ id: spotlight.id }} className="flex items-center gap-3 rounded-2xl bg-white/90 p-3 shadow-xl backdrop-blur">
                {spotlight.image && <img src={spotlight.image} alt={spotlight.name} className="h-16 w-14 rounded-xl object-cover" />}
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-primary">Featured</p>
                  <p className="truncate font-display text-sm font-semibold">{spotlight.name}</p>
                  <p className="text-sm text-deep">{inr(spotlight.price)}</p>
                </div>
              </Link>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
