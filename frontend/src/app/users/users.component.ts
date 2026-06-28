import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { UserService } from './user.service';
import { User } from './user.model';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent implements OnInit {
  private userService = inject(UserService);
  private fb = inject(FormBuilder);

  users: User[] = [];
  filtered: User[] = [];
  paged: User[] = [];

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
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.userService.list().subscribe({
      next: (users) => {
        this.users = users;
        this.loading = false;
        this.recompute();
      },
      error: () => {
        this.error = 'Failed to load users. Is the API running on :3000?';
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
    this.filtered = this.users.filter((u) => {
      return (
        !term ||
        u.name.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        String(u.id).includes(term)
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
    const header = ['ID', 'Name', 'Email'];
    const escape = (value: string | number) => {
      const str = String(value).replace(/"/g, '""');
      return /[",\n]/.test(str) ? `"${str}"` : str;
    };
    const lines = [
      header.join(','),
      ...this.filtered.map((u) => [u.id, u.name, u.email].map(escape).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `users-${new Date().toISOString().slice(0, 10)}.csv`;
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
    this.form.reset({ name: '', email: '', password: '' });
    // Password is required when creating.
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(6)]);
    this.form.controls.password.updateValueAndValidity();
    this.modalOpen = true;
  }

  openEdit(user: User): void {
    this.editingId = user.id;
    this.formError = null;
    this.form.reset({ name: user.name, email: user.email, password: '' });
    // Password is optional when editing (leave blank to keep current one).
    this.form.controls.password.setValidators([Validators.minLength(6)]);
    this.form.controls.password.updateValueAndValidity();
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
    const raw = this.form.getRawValue();
    // On edit, omit an empty password so the existing one is kept.
    const payload =
      this.editingId !== null && !raw.password
        ? { name: raw.name, email: raw.email }
        : raw;
    const request$ =
      this.editingId === null
        ? this.userService.create(payload)
        : this.userService.update(this.editingId, payload);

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

  remove(user: User): void {
    if (!confirm(`Delete "${user.name}"?`)) {
      return;
    }
    this.userService.remove(user.id).subscribe({
      next: () => this.load(),
      error: () => (this.error = 'Delete failed'),
    });
  }
}
