import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { PageHead } from '../_panel';
import { ProductForm } from '../../../components/admin/ProductForm';

export const Route = createFileRoute('/admin/_panel/products/new')({
  component: () => (
    <>
      <Link to="/admin/products" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Products</Link>
      <PageHead title="Add product" subtitle="Fill in the details, upload photos, then publish or save as a draft." />
      <ProductForm />
    </>
  ),
});
