import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoryService } from './category.service';
import { Category } from './category.model';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss',
})
export class CategoriesComponent implements OnInit {
  private categoryService = inject(CategoryService);
  private fb = inject(FormBuilder);

  categories: Category[] = [];
  filtered: Category[] = [];
  paged: Category[] = [];

  loading = false;
  error: string | null = null;

  search = '';

  page = 1;
  pageSize = 5;
  readonly pageSizeOptions = [5, 10, 20, 50];

  openMenuId: string | null = null;

  modalOpen = false;
  editingId: string | null = null;
  saving = false;
  formError: string | null = null;

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    description: [''],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.categoryService.list().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loading = false;
        this.recompute();
      },
      error: () => {
        this.error = 'Failed to load categories. Is the API running on :3000?';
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
    this.filtered = this.categories.filter((c) => {
      return (
        !term ||
        c.name.toLowerCase().includes(term) ||
        (c.description ?? '').toLowerCase().includes(term) ||
        String(c.id).includes(term)
      );
    });

    if (this.page > this.totalPages) {
      this.page = this.totalPages;
    }
    const start = (this.page - 1) * this.pageSize;
    this.paged = this.filtered.slice(start, start + this.pageSize);
  }

  onSearchChange(): void {
    this.page = 1;
    this.recompute();
  }

  onPageSizeChange(): void {
    this.page = 1;
    this.recompute();
  }

  clearFilters(): void {
    this.search = '';
    this.page = 1;
    this.recompute();
  }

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

  exportCsv(): void {
    const header = ['ID', 'Name', 'Description'];
    const escape = (value: string | number) => {
      const str = String(value).replace(/"/g, '""');
      return /[",\n]/.test(str) ? `"${str}"` : str;
    };
    const lines = [
      header.join(','),
      ...this.filtered.map((c) =>
        [c.id, c.name, c.description ?? ''].map(escape).join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `categories-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  toggleMenu(id: string, event: MouseEvent): void {
    event.stopPropagation();
    this.openMenuId = this.openMenuId === id ? null : id;
  }

  closeMenu(): void {
    this.openMenuId = null;
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeMenu();
  }

  openAdd(): void {
    this.editingId = null;
    this.formError = null;
    this.form.reset({ name: '', description: '' });
    this.modalOpen = true;
  }

  openEdit(category: Category): void {
    this.editingId = category.id;
    this.formError = null;
    this.form.setValue({
      name: category.name,
      description: category.description ?? '',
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
        ? this.categoryService.create(payload)
        : this.categoryService.update(this.editingId, payload);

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

  remove(category: Category): void {
    if (!confirm(`Delete "${category.name}"?`)) {
      return;
    }
    this.categoryService.remove(category.id).subscribe({
      next: () => this.load(),
      error: () => (this.error = 'Delete failed'),
    });
  }
}
