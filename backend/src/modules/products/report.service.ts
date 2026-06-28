import { Response } from 'express';
import ExcelJS from 'exceljs';
import { productService } from './product.service';
import { ListQuery } from './product.validation';

interface ReportFilters {
  search: string;
  categoryId: string;
  sort: ListQuery['sort'];
  order: ListQuery['order'];
}

const COLUMNS = ['ID', 'Name', 'Category', 'Price', 'Image', 'Created At'];

function csvEscape(value: string | number): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return /[",\n]/.test(str) ? `"${str}"` : str;
}

// Streams a CSV directly to the response, batch by batch — no full in-memory
// build, so it stays fast and avoids gateway (504) timeouts on large data.
export async function streamCsv(res: Response, filters: ReportFilters): Promise<void> {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="products-${stamp()}.csv"`);

  res.write(COLUMNS.join(',') + '\n');
  for await (const batch of productService.iterate(
    filters.search,
    filters.categoryId,
    filters.sort,
    filters.order
  )) {
    let chunk = '';
    for (const p of batch) {
      chunk +=
        [p.id, p.name, p.category.name, p.price, p.image ?? '', p.createdAt.toISOString()]
          .map(csvEscape)
          .join(',') + '\n';
    }
    res.write(chunk);
  }
  res.end();
}

// Streams an XLSX using ExcelJS' streaming workbook writer (rows are flushed as
// they're added rather than held in memory).
export async function streamXlsx(res: Response, filters: ReportFilters): Promise<void> {
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="products-${stamp()}.xlsx"`);

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res });
  const sheet = workbook.addWorksheet('Products');
  sheet.addRow(COLUMNS).commit();

  for await (const batch of productService.iterate(
    filters.search,
    filters.categoryId,
    filters.sort,
    filters.order
  )) {
    for (const p of batch) {
      sheet
        .addRow([p.id, p.name, p.category.name, p.price, p.image ?? '', p.createdAt.toISOString()])
        .commit();
    }
  }

  sheet.commit();
  await workbook.commit();
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}
