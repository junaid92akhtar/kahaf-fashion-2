import { createFileRoute, Link, notFound, useNavigate } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, ExternalLink, Trash2 } from 'lucide-react';
import { adminDeleteProduct } from '../../../lib/admin.functions';
import { adminProductQuery } from '../../../lib/admin-queries';
import { PageHead } from '../_panel';
import { ProductForm } from '../../../components/admin/ProductForm';
import { ConfirmDelete } from '../../../components/admin/ConfirmDelete';

export const Route = createFileRoute('/admin/_panel/products/$id')({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.query(adminProductQuery(params.id));
    if (!p) throw notFound();
  },
  notFoundComponent: () => <p className="py-20 text-center">Product not found. <Link to="/admin/products" className="text-primary underline">Back to products</Link></p>,
  component: EditProduct,
});

function EditProduct() {
  const { id } = Route.useParams();
  const { data: p } = useSuspenseQuery(adminProductQuery(id));
  const qc = useQueryClient();
  const navigate = useNavigate();
  if (!p) return null;
  return (
    <>
      <Link to="/admin/products" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Products</Link>
      <PageHead
        title={`Edit: ${p.name}`}
        subtitle={`Code ${p.code} · ${p.status === 'draft' ? 'Draft' : 'Published'}`}
        action={
          <div className="flex gap-2">
            {p.status === 'published' && p.isActive && <a href={`/product/${p.id}`} target="_blank" className="btn-outline"><ExternalLink className="h-4 w-4" /> View</a>}
            <ConfirmDelete
              title={`Delete "${p.name}"?`}
              description="This permanently removes the product from your store."
              onConfirm={async () => {
                try { await adminDeleteProduct({ data: { id } }); toast.success('Product deleted'); await qc.invalidateQueries({ queryKey: ['products'] }); navigate({ to: '/admin/products' }); }
                catch (e) { toast.error((e as Error).message); }
              }}
              trigger={<button className="btn-outline border-destructive/40 text-destructive hover:border-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /> Delete</button>}
            />
          </div>
        }
      />
      <ProductForm key={p.id} product={p} />
    </>
  );
}
