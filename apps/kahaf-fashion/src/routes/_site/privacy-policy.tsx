import { createFileRoute } from '@tanstack/react-router';
import { useSite } from '../_site';

export const Route = createFileRoute('/_site/privacy-policy')({
  head: () => ({ meta: [{ title: 'Privacy Policy — Kahaf Fashion' }] }),
  component: () => {
    const { settings } = useSite();
    return <LegalPage title="Privacy Policy" body={settings.privacyPolicy} />;
  },
});

export function LegalPage({ title, body }: { title: string; body: string }) {
  return (
    <div className="container-x max-w-3xl py-12 lg:py-20">
      <p className="eyebrow">Legal</p>
      <h1 className="mt-3 font-display text-4xl font-bold text-deep sm:text-5xl">{title}</h1>
      <div className="mt-10 whitespace-pre-line leading-relaxed text-muted-foreground">{body}</div>
    </div>
  );
}
