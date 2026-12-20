import { createFileRoute } from '@tanstack/react-router';
import { useSite } from '../_site';
import { LegalPage } from './privacy-policy';

export const Route = createFileRoute('/_site/terms')({
  head: () => ({ meta: [{ title: 'Terms & Conditions — Kahaf Fashion' }] }),
  component: () => {
    const { settings } = useSite();
    return <LegalPage title="Terms & Conditions" body={settings.terms} />;
  },
});
