import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PagedProducts, Product, ProductPayload, ProductQuery } from './product.model';

export interface BulkUploadJob {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  errors: { row: number; message: string }[] | null;
  message: string | null;
}

export interface BulkUploadAck {
  jobId: string;
  total: number;
  status: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly baseUrl = `${environment.apiUrl}/products`;
  private http = inject(HttpClient);

  list(query: ProductQuery): Observable<PagedProducts> {
    const params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('search', query.search)
      .set('categoryId', query.categoryId)
      .set('sort', query.sort)
      .set('order', query.order);
    return this.http.get<PagedProducts>(this.baseUrl, { params });
  }

  get(id: string): Observable<Product> {
    return this.http.get<Product>(`${this.baseUrl}/${id}`);
  }

  create(payload: ProductPayload): Observable<Product> {
    return this.http.post<Product>(this.baseUrl, payload);
  }

  update(id: string, payload: ProductPayload): Observable<Product> {
    return this.http.put<Product>(`${this.baseUrl}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  // Download a report honouring the current search/filter/sort.
  downloadReport(format: 'csv' | 'xlsx', query: Partial<ProductQuery>): Observable<Blob> {
    const params = new HttpParams()
      .set('format', format)
      .set('search', query.search ?? '')
      .set('categoryId', query.categoryId ?? '')
      .set('sort', query.sort ?? 'createdAt')
      .set('order', query.order ?? 'asc');
    return this.http.get(`${this.baseUrl}/report`, { params, responseType: 'blob' });
  }

  bulkUpload(file: File): Observable<BulkUploadAck> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<BulkUploadAck>(`${this.baseUrl}/bulk-upload`, form);
  }

  bulkStatus(jobId: string): Observable<BulkUploadJob> {
    return this.http.get<BulkUploadJob>(`${this.baseUrl}/bulk-upload/${jobId}`);
  }
}
