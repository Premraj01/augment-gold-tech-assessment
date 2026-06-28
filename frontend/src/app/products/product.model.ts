import { Category } from '../categories/category.model';

export interface Product {
  id: string;
  name: string;
  image: string | null;
  price: number;
  categoryId: string;
  category: Category; // nested category, returned by the API
  createdAt: string;
  updatedAt: string;
}

export interface ProductPayload {
  name: string;
  categoryId: string;
  price: number;
  image?: string;
}

export interface PagedProducts {
  data: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductQuery {
  page: number;
  pageSize: number;
  search: string;
  categoryId: string;
  sort: 'price' | 'name' | 'createdAt';
  order: 'asc' | 'desc';
}
