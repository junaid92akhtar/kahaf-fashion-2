import { Link } from '@tanstack/react-router';
import { Facebook, Instagram, Mail, MapPin, MessageCircle, Youtube } from 'lucide-react';
import { waLink, type Collection, type Settings } from '../lib/site';
import { Logo } from './SiteHeader';

export function SiteFooter({ settings, collections }: { settings: Settings; collections: Collection[] }) {
  const socials = [
    { href: settings.instagram, icon: Instagram, label: 'Instagram' },
    { href: settings.facebook, icon: Facebook, label: 'Facebook' },
    { href: settings.youtube, icon: Youtube, label: 'YouTube' },
  ].filter(s => s.href);
  return (
    <footer className="mt-24 bg-deep text-deep-foreground">
      <div className="container-x grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo settings={settings} light />
          <p className="mt-4 max-w-xs font-serif text-lg italic text-white/80">{settings.footerText}</p>
          {socials.length > 0 && (
            <div className="mt-6 flex gap-2">
              {socials.map(s => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="grid h-10 w-10 place-items-center rounded-full border border-white/20 transition hover:bg-white/10">
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          )}
        </div>
        <FooterCol title="Explore">
          <Link to="/shop">Shop</Link>
          <Link to="/collections">Collections</Link>
          <Link to="/about">About</Link>
          <Link to="/custom-design">Custom design</Link>
          <Link to="/contact">Contact</Link>
        </FooterCol>
        <FooterCol title="Categories">
          {collections.slice(0, 6).map(c => (
            <Link key={c.id} to="/shop" search={{ category: c.slug }}>{c.name}</Link>
          ))}
        </FooterCol>
        <FooterCol title="Get in touch">
          <a href={waLink(settings.whatsappNumber, `Hello ${settings.brandName}!`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
          {settings.contactEmail && <a href={`mailto:${settings.contactEmail}`} className="inline-flex items-center gap-2 break-all"><Mail className="h-4 w-4 shrink-0" /> {settings.contactEmail}</a>}
          {settings.address && <span className="inline-flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {settings.address}</span>}
        </FooterCol>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col gap-3 py-6 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {settings.brandName}. All rights reserved.</p>
          <div className="flex gap-5">
            <Link to="/privacy-policy" className="hover:text-white">Privacy policy</Link>
            <Link to="/terms" className="hover:text-white">Terms & conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-4 font-display text-xs font-semibold uppercase tracking-[0.22em] text-accent">{title}</h3>
      <div className="flex flex-col gap-2.5 text-sm text-white/80 [&_a:hover]:text-white">{children}</div>
    </div>
  );
}
