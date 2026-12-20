import { queryOptions } from '@tanstack/react-query';
import {
  adminGetProduct,
  adminGetSettings,
  adminListCollections,
  adminListEnquiries,
  adminListMedia,
  adminListProducts,
  getDashboard,
} from './admin.functions';

export const dashboardQuery = queryOptions({ queryKey: ['products', 'dashboard'], queryFn: () => getDashboard() });
export const adminProductsQuery = queryOptions({ queryKey: ['products', 'admin'], queryFn: () => adminListProducts() });
export const adminProductQuery = (id: string) =>
  queryOptions({ queryKey: ['products', 'admin', id], queryFn: () => adminGetProduct({ data: { id } }) });
export const adminCollectionsQuery = queryOptions({ queryKey: ['collections', 'admin'], queryFn: () => adminListCollections() });
export const mediaQuery = queryOptions({ queryKey: ['media'], queryFn: () => adminListMedia() });
export const enquiriesQuery = queryOptions({ queryKey: ['enquiries'], queryFn: () => adminListEnquiries() });
export const adminSettingsQuery = queryOptions({ queryKey: ['siteSettings', 'admin'], queryFn: () => adminGetSettings() });
