import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { homeProductsQuery } from '../../lib/queries';
import { IMG } from '../../lib/site';
import { useSite } from '../_site';
import { Hero } from '../../components/home/Hero';
import { AboutTeaser, Categories, Craft, CustomBanner, Lookbook, ProductRow, SocialGallery } from '../../components/home/Sections';

export const Route = createFileRoute('/_site/')({
  head: () => ({
    meta: [
      { title: 'Kahaf Fashion — Define your style' },
      { name: 'description', content: 'Handcrafted zari work, hand work, neckline and sleeve designs, and custom fashion by Kahaf Fashion. Order easily on WhatsApp.' },
      { property: 'og:title', content: 'Kahaf Fashion — Define your style' },
    ],
  }),
  loader: ({ context }) => context.queryClient.query(homeProductsQuery),
  component: Home,
});

function Home() {
  const { settings, collections } = useSite();
  const { data } = useSuspenseQuery(homeProductsQuery);
  const s = settings.sections;
  return (
    <>
      <Hero settings={settings} spotlight={data.featured[0] ?? data.latest[0]} />
      {s.featured && <ProductRow eyebrow="Selected pieces" title="Featured collection" products={data.featured.length ? data.featured : data.latest.slice(0, 4)} collections={collections} />}
      {s.categories && collections.length > 0 && <Categories collections={collections} />}
      {s.newArrivals && <ProductRow eyebrow="Just in" title="New arrivals" products={data.latest} collections={collections} />}
      {s.craft && <Craft settings={settings} />}
      {s.custom && <CustomBanner settings={settings} />}
      {s.lookbook && <Lookbook images={settings.lookbookImages} />}
      {s.about && <AboutTeaser settings={settings} image={settings.lookbookImages[3] ?? IMG.flat} />}
      {s.social && <SocialGallery settings={settings} />}
    </>
  );
}
