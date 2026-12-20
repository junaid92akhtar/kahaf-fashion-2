import { Link, useNavigate } from '@tanstack/react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useShop } from '../lib/cart';
import type { Settings } from '../lib/site';

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop' },
  { to: '/collections', label: 'Collections' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
] as const;

export function Logo({ settings, light }: { settings: Settings; light?: boolean }) {
  if (settings.logoUrl) return <img src={settings.logoUrl} alt={settings.brandName} className="h-9 w-auto" />;
  const [first, ...rest] = settings.brandName.toUpperCase().split(' ');
  return (
    <span className={`font-display text-lg font-bold tracking-[0.2em] ${light ? 'text-white' : 'text-deep'}`}>
      {first} <span className="font-serif font-medium italic tracking-normal text-primary">{rest.join(' ').toLowerCase()}</span>
    </span>
  );
}

export function SiteHeader({ settings, isAdmin }: { settings: Settings; isAdmin: boolean }) {
  const { cartCount, wishlist, setCartOpen } = useShop();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    setOpen(false);
    navigate({ to: '/shop', search: { q: q.trim() || undefined } });
  };

  return (
    <>
      {settings.announcement && (
        <div className="bg-deep px-4 py-2 text-center font-display text-[11px] uppercase tracking-[0.2em] text-deep-foreground">{settings.announcement}</div>
      )}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
        <div className="container-x flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label={`${settings.brandName} home`} className="min-w-0 shrink"><Logo settings={settings} /></Link>
          <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
            {NAV.map(n => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === '/' }} className="font-display text-sm font-medium text-foreground/80 transition hover:text-primary data-[status=active]:text-primary">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <IconBtn label="Search" onClick={() => setSearchOpen(s => !s)}><Search className="h-[18px] w-[18px]" /></IconBtn>
            <Link to="/wishlist" aria-label="Wishlist" className="relative hidden h-10 w-10 place-items-center rounded-full hover:bg-secondary sm:grid">
              <Heart className="h-[18px] w-[18px]" />
              {wishlist.length > 0 && <Badge n={wishlist.length} />}
            </Link>
            <IconBtn label="Shopping bag" onClick={() => setCartOpen(true)}>
              <ShoppingBag className="h-[18px] w-[18px]" />
              {cartCount > 0 && <Badge n={cartCount} />}
            </IconBtn>
            {isAdmin && (
              <Link to="/admin" aria-label="Admin" className="hidden h-10 w-10 place-items-center rounded-full hover:bg-secondary sm:grid"><User className="h-[18px] w-[18px]" /></Link>
            )}
            <IconBtn label="Open menu" onClick={() => setOpen(true)} className="lg:hidden"><Menu className="h-5 w-5" /></IconBtn>
          </div>
        </div>
        <AnimatePresence>
          {searchOpen && (
            <motion.form onSubmit={submit} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-border">
              <div className="container-x flex items-center gap-3 py-3">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search products, codes, crafts…" className="min-w-0 flex-1 bg-transparent py-1 text-base outline-none" />
                <button className="btn-primary px-4 py-2">Search</button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 flex flex-col bg-deep text-deep-foreground lg:hidden" initial={{ clipPath: 'circle(0% at 100% 0%)' }} animate={{ clipPath: 'circle(150% at 100% 0%)' }} exit={{ clipPath: 'circle(0% at 100% 0%)' }} transition={{ duration: 0.5, ease: [0.65, 0, 0.35, 1] }}>
            <div className="container-x flex h-16 items-center justify-between">
              <Logo settings={settings} light />
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="p-2"><X className="h-6 w-6" /></button>
            </div>
            <nav className="container-x mt-8 flex flex-col gap-2">
              {[...NAV, { to: '/wishlist', label: 'Wishlist' }, { to: '/custom-design', label: 'Custom design' }].map((n, i) => (
                <motion.div key={n.to} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + i * 0.05 }}>
                  <Link to={n.to} onClick={() => setOpen(false)} className="block py-2 font-display text-4xl font-semibold tracking-tight hover:text-accent">{n.label}</Link>
                </motion.div>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function IconBtn({ label, onClick, children, className = '' }: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button aria-label={label} onClick={onClick} className={`relative grid h-10 w-10 place-items-center rounded-full hover:bg-secondary ${className}`}>
      {children}
    </button>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <motion.span key={n} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
      {n}
    </motion.span>
  );
}
