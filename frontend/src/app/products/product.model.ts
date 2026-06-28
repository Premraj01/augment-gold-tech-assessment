import { Category } from '../categories/category.model';

export interface Product {
  id: string;
  name: string;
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
}
