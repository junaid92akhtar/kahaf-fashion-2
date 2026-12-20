import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Save, Trash2, UserPlus } from 'lucide-react';
import { Switch } from '@project/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { adminAddAdmin, adminRemoveAdmin, adminSaveSettings } from '../../../lib/admin.functions';
import { adminProductsQuery, adminSettingsQuery } from '../../../lib/admin-queries';
import { SECTION_KEYS, SECTION_LABELS, type Settings } from '../../../lib/site';
import { PageHead } from '../_panel';
import { ImageManager } from '../../../components/admin/Images';
import { ConfirmDelete } from '../../../components/admin/ConfirmDelete';

export const Route = createFileRoute('/admin/_panel/settings')({
  loader: ({ context }) => context.queryClient.query(adminSettingsQuery),
  component: SettingsPage,
});

const inp = 'w-full rounded-xl border border-input bg-white px-3 py-2.5 text-base outline-none focus:border-primary sm:text-sm';

function SettingsPage() {
  const { data } = useSuspenseQuery(adminSettingsQuery);
  const [s, setS] = useState<Settings>(data.settings);
  const qc = useQueryClient();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS(p => ({ ...p, [k]: v }));
  const save = useMutation({
    mutationFn: () => adminSaveSettings({ data: s }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['siteSettings'] }); qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Settings saved — your website is updated'); },
    onError: e => toast.error(e.message),
  });
  const T = (k: keyof Settings, label: string, opts?: { area?: boolean; rows?: number; ph?: string }) => (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {opts?.area
        ? <textarea className={inp} rows={opts.rows ?? 3} value={s[k] as string} placeholder={opts.ph} onChange={e => set(k, e.target.value as never)} />
        : <input className={inp} value={s[k] as string} placeholder={opts?.ph} onChange={e => set(k, e.target.value as never)} />}
    </label>
  );
  return (
    <>
      <PageHead title="Settings" subtitle="Control your brand, homepage and contact details." action={<button onClick={() => save.mutate()} disabled={save.isPending} className="btn-primary">{save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes</button>} />
      <Tabs defaultValue="brand">
        <TabsList className="mb-6 flex h-auto flex-wrap justify-start">
          <TabsTrigger value="brand">Brand & contact</TabsTrigger>
          <TabsTrigger value="home">Homepage</TabsTrigger>
          <TabsTrigger value="images">Gallery images</TabsTrigger>
          <TabsTrigger value="legal">Legal pages</TabsTrigger>
          <TabsTrigger value="admins">Admins</TabsTrigger>
        </TabsList>
        <TabsContent value="brand" className="space-y-6">
          <Card title="Brand">
            {T('brandName', 'Brand name')}
            {T('announcement', 'Announcement bar message')}
            {T('footerText', 'Footer tagline')}
            <div><span className="mb-1.5 block text-sm font-medium">Logo (optional — the brand name is shown if empty)</span><ImageManager single images={s.logoUrl ? [s.logoUrl] : []} onChange={i => set('logoUrl', i[0] ?? '')} /></div>
          </Card>
          <Card title="Contact">
            {T('whatsappNumber', 'WhatsApp number (digits with country code, e.g. 919867495547)')}
            {T('contactEmail', 'Contact email')}
            {T('address', 'Address (optional)', { area: true, rows: 2 })}
          </Card>
          <Card title="Social links">
            {T('instagram', 'Instagram URL', { ph: 'https://instagram.com/…' })}
            {T('facebook', 'Facebook URL', { ph: 'https://facebook.com/…' })}
            {T('youtube', 'YouTube URL', { ph: 'https://youtube.com/…' })}
          </Card>
        </TabsContent>
        <TabsContent value="home" className="space-y-6">
          <Card title="Hero">
            {T('heroHeading', 'Main heading')}
            {T('heroSubheading', 'Secondary heading')}
            {T('heroText', 'Supporting text', { area: true })}
            <div><span className="mb-1.5 block text-sm font-medium">Hero image (the first one is shown)</span><ImageManager max={5} images={s.heroImages} cover={s.heroImages[0]} onChange={(imgs, cover) => set('heroImages', [cover, ...imgs.filter(i => i !== cover)].filter(Boolean))} /></div>
          </Card>
          <Card title="Sections">
            <div className="grid gap-3 sm:grid-cols-2">
              {SECTION_KEYS.map(k => (
                <div key={k} className="flex items-center justify-between rounded-xl bg-secondary/50 px-4 py-3">
                  <span className="text-sm">{SECTION_LABELS[k]}</span>
                  <Switch checked={s.sections[k]} onCheckedChange={v => set('sections', { ...s.sections, [k]: v })} />
                </div>
              ))}
            </div>
          </Card>
          <FeaturedPicker value={s.featuredProductIds} onChange={v => set('featuredProductIds', v)} />
          <Card title="Text">
            {T('craftText', 'Craftsmanship section text', { area: true })}
            {T('aboutText', 'About / brand story', { area: true, rows: 6 })}
          </Card>
        </TabsContent>
        <TabsContent value="images" className="space-y-6">
          <Card title="Craftsmanship close-ups (up to 3 shown)"><ImageManager max={6} images={s.craftImages} onChange={i => set('craftImages', i)} /></Card>
          <Card title="Lookbook"><ImageManager max={8} images={s.lookbookImages} onChange={i => set('lookbookImages', i)} /></Card>
          <Card title="Social gallery"><ImageManager max={12} images={s.socialImages} onChange={i => set('socialImages', i)} /></Card>
        </TabsContent>
        <TabsContent value="legal" className="space-y-6">
          <p className="rounded-xl bg-secondary px-4 py-3 text-sm">These are starting drafts. Please review them (ideally with a legal advisor) before relying on them.</p>
          <Card title="Privacy policy">{T('privacyPolicy', 'Content', { area: true, rows: 14 })}</Card>
          <Card title="Terms & conditions">{T('terms', 'Content', { area: true, rows: 14 })}</Card>
        </TabsContent>
        <TabsContent value="admins"><Admins admins={data.admins} /></TabsContent>
      </Tabs>
    </>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-2xl border border-border bg-card p-5"><h2 className="font-display font-semibold">{title}</h2>{children}</section>;
}

function FeaturedPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { data = [] } = useQuery(adminProductsQuery);
  const live = data.filter(p => p.status === 'published' && p.isActive);
  return (
    <Card title="Homepage featured products">
      <p className="text-sm text-muted-foreground">Pick up to 12 in order. Leave empty to show products marked “Featured” automatically.</p>
      {live.length === 0 ? <p className="text-sm text-muted-foreground">No published products yet.</p> : (
        <div className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2">
          {live.map(p => {
            const idx = value.indexOf(p.id);
            return (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-2 has-[:checked]:border-primary">
                <input type="checkbox" checked={idx >= 0} disabled={idx < 0 && value.length >= 12} onChange={e => onChange(e.target.checked ? [...value, p.id] : value.filter(x => x !== p.id))} />
                <div className="h-10 w-8 shrink-0 overflow-hidden rounded bg-secondary">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</div>
                <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                {idx >= 0 && <span className="text-xs font-semibold text-primary">#{idx + 1}</span>}
              </label>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function Admins({ admins }: { admins: { id: string; email: string }[] }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const add = useMutation({
    mutationFn: () => adminAddAdmin({ data: { email: email.trim() } }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['siteSettings', 'admin'] }); setEmail(''); toast.success('Admin added'); },
    onError: e => toast.error(e.message),
  });
  return (
    <Card title="People who can use this admin panel">
      <p className="text-sm text-muted-foreground">They sign in at /admin/login with a code sent to their email.</p>
      <ul className="divide-y divide-border">
        {admins.map(a => (
          <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 truncate">{a.email}</span>
            <ConfirmDelete title={`Remove ${a.email}?`} description="They will lose admin access immediately." onConfirm={async () => {
              try { await adminRemoveAdmin({ data: { id: a.id } }); await qc.invalidateQueries({ queryKey: ['siteSettings', 'admin'] }); toast.success('Admin removed'); }
              catch (e) { toast.error((e as Error).message); }
            }} trigger={<button aria-label="Remove" className="grid h-8 w-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>} />
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error('Enter a valid email'); add.mutate(); }}>
        <input type="email" className={inp} value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
        <button disabled={add.isPending} className="btn-primary shrink-0">{add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Add</button>
      </form>
    </Card>
  );
}
