import { CommonModule } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BulkUploadJob, ProductService } from './product.service';
import { Product } from './product.model';
import { CategoryService } from '../categories/category.service';
import { Category } from '../categories/category.model';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
})
export class ProductsComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private fb = inject(FormBuilder);

  products: Product[] = [];
  filtered: Product[] = [];
  paged: Product[] = [];

  // Categories from the Categories table (for the filter + modal dropdowns).
  categoryList: Category[] = [];

  loading = false;
  error: string | null = null;

  // Toolbar state
  search = '';
  categoryFilter = '';

  // Pagination state
  page = 1;
  pageSize = 5;
  readonly pageSizeOptions = [5, 10, 20, 50];

  // Row actions menu
  openMenuId: string | null = null;

  // Modal state
  modalOpen = false;
  editingId: string | null = null;
  saving = false;
  formError: string | null = null;

  // Bulk upload state
  bulkModalOpen = false;
  selectedFile: File | null = null;
  uploading = false;
  bulkError: string | null = null;
  job: BulkUploadJob | null = null;
  private pollTimer: ReturnType<typeof setTimeout> | null = null;

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    categoryId: ['', [Validators.required]],
    price: [0, [Validators.required, Validators.min(0)]],
  });

  ngOnInit(): void {
    this.load();
    this.loadCategories();
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }

  loadCategories(): void {
    this.categoryService.list().subscribe({
      next: (categories) => {
        this.categoryList = [...categories].sort((a, b) => a.name.localeCompare(b.name));
      },
      error: () => (this.categoryList = []),
    });
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.productService.list().subscribe({
      next: (products) => {
        this.products = products;
        this.loading = false;
        this.recompute();
      },
      error: () => {
        this.error = 'Failed to load products. Is the API running on :3000?';
        this.loading = false;
      },
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
  }

  get rangeStart(): number {
    return this.filtered.length === 0 ? 0 : (this.page - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    return Math.min(this.page * this.pageSize, this.filtered.length);
  }

  recompute(): void {
    const term = this.search.trim().toLowerCase();
    this.filtered = this.products.filter((p) => {
      const matchesSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.category?.name ?? '').toLowerCase().includes(term) ||
        String(p.id).includes(term);
      const matchesCategory = !this.categoryFilter || p.categoryId === this.categoryFilter;
      return matchesSearch && matchesCategory;
    });

    if (this.page > this.totalPages) {
      this.page = this.totalPages;
    }
    const start = (this.page - 1) * this.pageSize;
    this.paged = this.filtered.slice(start, start + this.pageSize);
  }

  // ---- Toolbar handlers ----
  onSearchChange(): void {
    this.page = 1;
    this.recompute();
  }

  onFilterChange(): void {
    this.page = 1;
    this.recompute();
  }

  onPageSizeChange(): void {
    this.page = 1;
    this.recompute();
  }

  clearFilters(): void {
    this.search = '';
    this.categoryFilter = '';
    this.page = 1;
    this.recompute();
  }

  // ---- Pagination ----
  prevPage(): void {
    if (this.page > 1) {
      this.page--;
      this.recompute();
    }
  }

  nextPage(): void {
    if (this.page < this.totalPages) {
      this.page++;
      this.recompute();
    }
  }

  // ---- Export ----
  exportCsv(): void {
    const rows = this.filtered;
    const header = ['ID', 'Name', 'Category', 'Price'];
    const escape = (value: string | number) => {
      const str = String(value).replace(/"/g, '""');
      return /[",\n]/.test(str) ? `"${str}"` : str;
    };
    const lines = [
      header.join(','),
      ...rows.map((p) => [p.id, p.name, p.category?.name ?? '', p.price].map(escape).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // ---- Row actions menu ----
  toggleMenu(id: string, event: MouseEvent): void {
    event.stopPropagation();
    this.openMenuId = this.openMenuId === id ? null : id;
  }

  closeMenu(): void {
    this.openMenuId = null;
  }

  // Close the open menu when clicking anywhere else on the page.
  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeMenu();
  }

  // ---- Modal / CRUD ----
  openAdd(): void {
    this.editingId = null;
    this.formError = null;
    this.form.reset({ name: '', categoryId: '', price: 0 });
    this.modalOpen = true;
  }

  openEdit(product: Product): void {
    this.editingId = product.id;
    this.formError = null;
    this.form.setValue({
      name: product.name,
      categoryId: product.categoryId,
      price: product.price,
    });
    this.modalOpen = true;
  }

  closeModal(): void {
    this.modalOpen = false;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.formError = null;
    const payload = this.form.getRawValue();
    const request$ =
      this.editingId === null
        ? this.productService.create(payload)
        : this.productService.update(this.editingId, payload);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.modalOpen = false;
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.formError = err?.error?.message ?? 'Save failed';
      },
    });
  }

  remove(product: Product): void {
    if (!confirm(`Delete "${product.name}"?`)) {
      return;
    }
    this.productService.remove(product.id).subscribe({
      next: () => this.load(),
      error: () => (this.error = 'Delete failed'),
    });
  }

  // ---- Bulk upload ----
  openBulk(): void {
    this.bulkModalOpen = true;
    this.selectedFile = null;
    this.uploading = false;
    this.bulkError = null;
    this.job = null;
  }

  closeBulk(): void {
    this.bulkModalOpen = false;
    this.stopPolling();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
    this.bulkError = null;
  }

  uploadBulk(): void {
    if (!this.selectedFile) {
      this.bulkError = 'Please choose a CSV file first.';
      return;
    }
    this.uploading = true;
    this.bulkError = null;
    this.job = null;

    this.productService.bulkUpload(this.selectedFile).subscribe({
      next: (ack) => {
        // Upload accepted instantly; now poll for background progress.
        this.job = {
          id: ack.jobId,
          status: 'pending',
          total: ack.total,
          processed: 0,
          succeeded: 0,
          failed: 0,
          errors: null,
          message: null,
        };
        this.pollJob(ack.jobId);
      },
      error: (err) => {
        this.uploading = false;
        this.bulkError = err?.error?.message ?? 'Upload failed';
      },
    });
  }

  private pollJob(jobId: string): void {
    this.productService.bulkStatus(jobId).subscribe({
      next: (job) => {
        this.job = job;
        if (job.status === 'completed' || job.status === 'failed') {
          this.uploading = false;
          this.stopPolling();
          this.load(); // refresh the table with newly inserted products
          this.loadCategories();
        } else {
          this.pollTimer = setTimeout(() => this.pollJob(jobId), 800);
        }
      },
      error: () => {
        this.uploading = false;
        this.bulkError = 'Lost connection while tracking progress.';
        this.stopPolling();
      },
    });
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  get progressPercent(): number {
    if (!this.job || this.job.total === 0) {
      return 0;
    }
    return Math.round((this.job.processed / this.job.total) * 100);
  }

  downloadTemplate(): void {
    const csv = 'name,category,price\nExample Gold Coin,Gold,7250\nExample Silver Bar,Silver,9200\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'product-upload-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
}
