import { createFileRoute, Link } from '@tanstack/react-router';
import { Instagram, Mail, MapPin, MessageCircle, Sparkles } from 'lucide-react';
import { waLink } from '../../lib/site';
import { useSite } from '../_site';

export const Route = createFileRoute('/_site/contact')({
  head: () => ({ meta: [{ title: 'Contact — Kahaf Fashion' }, { name: 'description', content: 'Get in touch with Kahaf Fashion on WhatsApp or email.' }] }),
  component: Contact,
});

function Contact() {
  const { settings } = useSite();
  const phone = settings.whatsappNumber.replace(/^(\d{2})(\d{5})(\d+)$/, '+$1 $2 $3');
  const cards = [
    { icon: MessageCircle, title: 'WhatsApp', text: phone, href: waLink(settings.whatsappNumber, `Hello ${settings.brandName}!`), ext: true },
    settings.contactEmail && { icon: Mail, title: 'Email', text: settings.contactEmail, href: `mailto:${settings.contactEmail}`, ext: false },
    settings.instagram && { icon: Instagram, title: 'Instagram', text: 'Follow our latest work', href: settings.instagram, ext: true },
    settings.address && { icon: MapPin, title: 'Visit', text: settings.address, href: '', ext: false },
  ].filter(Boolean) as { icon: typeof Mail; title: string; text: string; href: string; ext: boolean }[];
  return (
    <div className="container-x py-12 lg:py-20">
      <p className="eyebrow">Contact</p>
      <h1 className="mt-3 max-w-3xl font-display text-5xl font-bold text-deep sm:text-7xl">Let's <span className="font-serif font-medium italic text-primary">talk.</span></h1>
      <p className="mt-6 max-w-xl text-lg text-muted-foreground">Questions about a piece, an order or a custom design? WhatsApp is the fastest way to reach us.</p>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(c => {
          const inner = (
            <>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary text-primary-foreground"><c.icon className="h-5 w-5" /></span>
              <h2 className="mt-5 font-display text-lg font-semibold text-deep">{c.title}</h2>
              <p className="mt-1 break-words text-sm text-muted-foreground">{c.text}</p>
            </>
          );
          return c.href ? (
            <a key={c.title} href={c.href} target={c.ext ? '_blank' : undefined} rel="noopener noreferrer" className="rounded-3xl bg-secondary/60 p-6 transition hover:-translate-y-1 hover:shadow-lg">{inner}</a>
          ) : (
            <div key={c.title} className="rounded-3xl bg-secondary/60 p-6">{inner}</div>
          );
        })}
      </div>
      <div className="mt-12 flex flex-col items-start gap-4 rounded-3xl bg-deep p-8 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><Sparkles className="h-5 w-5 text-accent" /><p className="font-display text-lg">Have a design in mind?</p></div>
        <Link to="/custom-design" className="btn-primary bg-white text-deep hover:bg-accent">Start a custom enquiry</Link>
      </div>
    </div>
  );
}
