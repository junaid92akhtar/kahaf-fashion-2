import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { toast } from 'sonner';
import { useUpload } from 'zitejs/upload';
import { ImagePlus, Loader2, MessageCircle, X } from 'lucide-react';
import { submitEnquiry } from '../../lib/store.functions';
import { waLink } from '../../lib/site';
import { useSite } from '../_site';
import { IMG } from '../../lib/site';

export const Route = createFileRoute('/_site/custom-design')({
  head: () => ({ meta: [{ title: 'Custom Design — Kahaf Fashion' }, { name: 'description', content: 'Share your idea and let Kahaf Fashion help bring your custom design to life.' }] }),
  component: CustomDesign,
});

const schema = z.object({
  customerName: z.string().trim().min(2, { error: 'Please enter your name' }),
  whatsapp: z.string().trim().regex(/^\+?[0-9\s-]{8,16}$/, { error: 'Enter a valid WhatsApp number' }),
  email: z.union([z.literal(''), z.string().email({ error: 'Enter a valid email' })]),
  designCategory: z.string().min(1, { error: 'Choose a category' }),
  description: z.string().trim().min(10, { error: 'Tell us a little more (at least 10 characters)' }),
});
type Form = z.infer<typeof schema>;

function CustomDesign() {
  const { settings, collections } = useSite();
  const navigate = useNavigate();
  const { upload, isUploading } = useUpload();
  const [form, setForm] = useState<Form>({ customerName: '', whatsapp: '', email: '', designCategory: '', description: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [ref, setRef] = useState('');
  const [honey, setHoney] = useState('');

  const submit = useMutation({
    mutationFn: (data: Form) => submitEnquiry({ data: { ...data, referenceImage: ref || undefined, website: honey } }),
    onSuccess: () => navigate({ to: '/enquiry-sent' }),
    onError: e => toast.error(e.message || 'Could not send your enquiry'),
  });

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Please choose a JPG, PNG or WEBP image');
    if (file.size > 10 * 1024 * 1024) return toast.error('Image must be under 10 MB');
    try {
      setRef((await upload(file)).url);
    } catch {
      toast.error('Upload failed, please try again');
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse(form);
    if (!r.success) {
      const errs: typeof errors = {};
      for (const i of r.error.issues) errs[i.path[0] as keyof Form] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    submit.mutate(r.data);
  };

  const field = (k: keyof Form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value })),
    'aria-invalid': Boolean(errors[k]),
    className: 'w-full rounded-2xl border border-input bg-white px-4 py-3 text-base outline-none focus:border-primary aria-[invalid=true]:border-destructive sm:text-sm',
  });

  return (
    <div className="container-x grid gap-12 py-12 lg:grid-cols-[1fr_1.1fr] lg:py-20">
      <div>
        <p className="eyebrow">Custom design</p>
        <h1 className="mt-3 font-display text-5xl font-bold leading-[0.95] text-deep sm:text-6xl">YOUR VISION. <span className="font-serif font-medium italic text-primary">Our craft.</span></h1>
        <p className="mt-6 max-w-md text-lg text-muted-foreground">Have something special in mind? Share your idea and let us help bring it to life. We'll reply on WhatsApp to discuss the details.</p>
        <img src={IMG.atelier} alt="Fabric swatches and embroidery sketches" className="mt-10 hidden aspect-[4/3] w-full rounded-[2rem] object-cover lg:block" />
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-[2rem] bg-white p-6 shadow-lg sm:p-10">
        <input type="text" tabIndex={-1} autoComplete="off" value={honey} onChange={e => setHoney(e.target.value)} className="hidden" aria-hidden />
        <Field label="Your name" error={errors.customerName}><input {...field('customerName')} autoComplete="name" /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="WhatsApp number" error={errors.whatsapp}><input {...field('whatsapp')} type="tel" inputMode="tel" placeholder="+91 98765 43210" /></Field>
          <Field label="Email (optional)" error={errors.email}><input {...field('email')} type="email" autoComplete="email" /></Field>
        </div>
        <Field label="Design category" error={errors.designCategory}>
          <select {...field('designCategory')}>
            <option value="">Choose one…</option>
            {collections.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            <option value="Other">Other</option>
          </select>
        </Field>
        <Field label="Describe your idea" error={errors.description}><textarea {...field('description')} rows={5} placeholder="Colours, fabric, the occasion, the kind of embroidery you love…" /></Field>
        <div>
          <p className="mb-2 text-sm font-semibold">Reference image (optional)</p>
          {ref ? (
            <div className="relative h-32 w-28 overflow-hidden rounded-2xl">
              <img src={ref} alt="Your reference" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setRef('')} aria-label="Remove image" className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/90"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-accent bg-secondary/50 px-4 py-5 text-sm text-muted-foreground hover:border-primary">
              {isUploading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <ImagePlus className="h-5 w-5 text-primary" />}
              {isUploading ? 'Uploading…' : 'Add a photo or sketch (JPG, PNG, WEBP up to 10 MB)'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={isUploading} onChange={e => onFile(e.target.files?.[0])} />
            </label>
          )}
        </div>
        <button disabled={submit.isPending || isUploading} className="btn-primary h-12 w-full">
          {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Send my enquiry
        </button>
        <a href={waLink(settings.whatsappNumber, `Hello ${settings.brandName}! I'm interested in a custom design.`)} target="_blank" rel="noopener noreferrer" className="btn-outline h-12 w-full"><MessageCircle className="h-4 w-4" /> Or message us on WhatsApp</a>
        <p className="text-center text-xs text-muted-foreground">By sending, you agree to our <Link to="/privacy-policy" className="underline">privacy policy</Link>.</p>
      </form>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold">{label}</span>
      {children}
      {error && <span className="mt-1.5 block text-xs text-destructive">{error}</span>}
    </label>
  );
}
