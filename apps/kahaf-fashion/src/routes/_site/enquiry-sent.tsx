import { createFileRoute, Link } from '@tanstack/react-router';
import { motion } from 'framer-motion';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { waLink } from '../../lib/site';
import { useSite } from '../_site';

export const Route = createFileRoute('/_site/enquiry-sent')({
  head: () => ({ meta: [{ title: 'Enquiry sent — Kahaf Fashion' }, { name: 'robots', content: 'noindex' }] }),
  component: Sent,
});

function Sent() {
  const { settings } = useSite();
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }}>
        <CheckCircle2 className="h-16 w-16 text-primary" />
      </motion.div>
      <h1 className="mt-6 font-display text-4xl font-bold text-deep sm:text-5xl">Thank you!</h1>
      <p className="mt-4 max-w-md text-muted-foreground">We've received your custom design enquiry and will reach out on WhatsApp soon. Want to talk sooner? Message us directly.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <a href={waLink(settings.whatsappNumber, `Hello ${settings.brandName}! I just sent a custom design enquiry.`)} target="_blank" rel="noopener noreferrer" className="btn-primary"><MessageCircle className="h-4 w-4" /> WhatsApp us</a>
        <Link to="/shop" className="btn-outline">Keep browsing</Link>
      </div>
    </div>
  );
}
