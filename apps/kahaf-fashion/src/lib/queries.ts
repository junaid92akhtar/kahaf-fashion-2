import { queryOptions } from '@tanstack/react-query';
import { getHomeProducts, getProduct, getProductsByIds, getSiteSettings, listProducts } from './store.functions';

export const siteQuery = queryOptions({ queryKey: ['siteSettings', 'public'], queryFn: () => getSiteSettings() });
export const homeProductsQuery = queryOptions({ queryKey: ['products', 'home'], queryFn: () => getHomeProducts() });

export type ShopSearch = {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: 'all' | 'in' | 'out';
  featured?: boolean;
  sort?: 'newest' | 'price-asc' | 'price-desc' | 'featured';
  page?: number;
};
export const productsQuery = (s: ShopSearch) =>
  queryOptions({ queryKey: ['products', 'list', s], queryFn: () => listProducts({ data: s }) });
export const productQuery = (id: string) =>
  queryOptions({ queryKey: ['products', 'detail', id], queryFn: () => getProduct({ data: { id } }) });
export const productsByIdsQuery = (ids: string[]) =>
  queryOptions({ queryKey: ['products', 'byIds', [...ids].sort()], queryFn: () => getProductsByIds({ data: { ids } }) });
