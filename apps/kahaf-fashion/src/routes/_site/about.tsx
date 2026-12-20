import { createFileRoute, Link } from '@tanstack/react-router';
import { IMG } from '../../lib/site';
import { useSite } from '../_site';
import { Craft, CustomBanner } from '../../components/home/Sections';

export const Route = createFileRoute('/_site/about')({
  head: () => ({
    meta: [
      { title: 'About — Kahaf Fashion' },
      { name: 'description', content: 'The story behind Kahaf Fashion, founded by Junaid Akhtar: handcrafted details and custom designs.' },
    ],
  }),
  component: About,
});

function About() {
  const { settings } = useSite();
  return (
    <>
      <section className="container-x grid items-center gap-12 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <p className="eyebrow">About {settings.brandName}</p>
          <h1 className="mt-3 font-display text-5xl font-bold leading-[0.95] text-deep sm:text-7xl">
            Style beyond <span className="font-serif font-medium italic text-primary">ordinary.</span>
          </h1>
          <p className="mt-8 whitespace-pre-line text-lg leading-relaxed text-muted-foreground">{settings.aboutText}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className="btn-primary">Shop the collection</Link>
            <Link to="/contact" className="btn-outline">Contact us</Link>
          </div>
        </div>
        <img src={settings.lookbookImages[0] ?? IMG.look1} alt={`${settings.brandName} editorial`} className="aspect-[4/5] w-full rounded-[2.5rem] rounded-br-[8rem] object-cover shadow-xl" />
      </section>
      <div id="craft"><Craft settings={settings} /></div>
      <CustomBanner settings={settings} />
    </>
  );
}
