import { Prisma } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateId, generateUniqueId } from '../../utils/id';
import { bulkProductRowSchema } from './product.validation';

const REQUIRED_COLUMNS = ['name', 'category', 'price'];

// Pick the delimiter that splits the header line into the most columns.
function detectDelimiter(headerLine: string): string {
  const candidates = [',', ';', '\t', '|'];
  let best = ',';
  let bestCount = 1;
  for (const d of candidates) {
    const count = headerLine.split(d).length;
    if (count > bestCount) {
      bestCount = count;
      best = d;
    }
  }
  return best;
}

const BATCH_SIZE = 500; // rows inserted per chunk
const MAX_STORED_ERRORS = 100; // cap error list to keep the job record small

interface ParsedRow {
  name: string;
  category: string;
  price: string | number;
}

export interface RowError {
  row: number;
  message: string;
}

/**
 * Parse a CSV buffer into raw rows. Expects a header with name, category, price.
 * Kept separate so the controller can fail fast on a malformed file.
 */
export function parseCsv(buffer: Buffer): ParsedRow[] {
  let content = buffer.toString('utf8');
  // Strip UTF-8 BOM (Excel "CSV UTF-8" prepends one).
  if (content.charCodeAt(0) === 0xfeff) {
    content = content.slice(1);
  }

  const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = detectDelimiter(firstLine);

  let headers: string[] = [];
  const records = parse(content, {
    bom: true,
    delimiter,
    columns: (header: string[]) => {
      headers = header.map((h) => h.trim().toLowerCase());
      return headers;
    },
    skip_empty_lines: true,
    relax_column_count: true, // tolerate ragged rows / trailing columns
    trim: true,
  }) as ParsedRow[];

  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length > 0) {
    throw new AppError(
      400,
      `CSV is missing required column(s): ${missing.join(', ')}. ` +
        `Columns found: ${headers.join(', ') || '(none)'}. ` +
        `Expected a header row with: ${REQUIRED_COLUMNS.join(', ')}.`
    );
  }

  return records;
}

/** Create a job row up front so the client gets an id immediately. */
export async function createJob(total: number) {
  const id = await generateUniqueId(
    async (candidate) =>
      (await prisma.bulkUploadJob.findUnique({ where: { id: candidate } })) !== null,
    10
  );
  return prisma.bulkUploadJob.create({
    data: { id, total, status: 'pending' },
  });
}

export function getJob(id: string) {
  return prisma.bulkUploadJob.findUnique({ where: { id } });
}

/**
 * Process the rows in the background, in batches, updating progress as we go.
 * This is intentionally NOT awaited by the request handler — the HTTP response
 * returns immediately so large uploads never hit a gateway (504) timeout.
 */
export async function processJob(jobId: string, rows: ParsedRow[]): Promise<void> {
  await prisma.bulkUploadJob.update({
    where: { id: jobId },
    data: { status: 'processing' },
  });

  const errors: RowError[] = [];
  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  // Track ids generated during this job so a batch never collides with itself.
  const usedIds = new Set<string>();

  // Resolve category NAME -> id once up front (case-insensitive).
  const categories = await prisma.category.findMany({ select: { id: true, name: true } });
  const categoryIdByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));

  try {
    for (let start = 0; start < rows.length; start += BATCH_SIZE) {
      const chunk = rows.slice(start, start + BATCH_SIZE);
      const valid: {
        id: string;
        name: string;
        categoryId: string;
        price: number;
        image: string | null;
      }[] = [];

      chunk.forEach((raw, indexInChunk) => {
        const rowNumber = start + indexInChunk + 2; // +1 header, +1 to 1-base
        const result = bulkProductRowSchema.safeParse(raw);
        if (!result.success) {
          failed++;
          if (errors.length < MAX_STORED_ERRORS) {
            const firstIssue = result.error.issues[0];
            errors.push({ row: rowNumber, message: firstIssue?.message ?? 'Invalid row' });
          }
          return;
        }

        const categoryId = categoryIdByName.get(result.data.category.toLowerCase());
        if (!categoryId) {
          failed++;
          if (errors.length < MAX_STORED_ERRORS) {
            errors.push({ row: rowNumber, message: `Unknown category: "${result.data.category}"` });
          }
          return;
        }

        let id = generateId();
        while (usedIds.has(id)) {
          id = generateId();
        }
        usedIds.add(id);
        valid.push({
          id,
          name: result.data.name,
          categoryId,
          price: result.data.price,
          image: result.data.image || null,
        });
      });

      if (valid.length > 0) {
        try {
          const created = await prisma.product.createMany({ data: valid });
          succeeded += created.count;
        } catch {
          // Fall back to per-row inserts so one bad row doesn't fail the batch.
          for (const item of valid) {
            try {
              await prisma.product.create({ data: item });
              succeeded++;
            } catch {
              failed++;
              if (errors.length < MAX_STORED_ERRORS) {
                errors.push({ row: 0, message: `Failed to insert "${item.name}"` });
              }
            }
          }
        }
      }

      processed += chunk.length;
      await prisma.bulkUploadJob.update({
        where: { id: jobId },
        data: { processed, succeeded, failed, errors: errors as unknown as Prisma.InputJsonValue },
      });
    }

    await prisma.bulkUploadJob.update({
      where: { id: jobId },
      data: { status: 'completed', finishedAt: new Date() },
    });
  } catch (err) {
    await prisma.bulkUploadJob.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        message: err instanceof Error ? err.message : 'Processing failed',
        finishedAt: new Date(),
      },
    });
  }
}
