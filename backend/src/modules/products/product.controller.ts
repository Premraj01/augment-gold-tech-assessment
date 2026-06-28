import { NextFunction, Request, Response } from 'express';
import { productService } from './product.service';
import { createProductSchema, listQuerySchema, updateProductSchema } from './product.validation';
import { AppError } from '../../middleware/errorHandler';
import { createJob, getJob, parseCsv, processJob } from './bulk.service';
import { streamCsv, streamXlsx } from './report.service';

function parseId(raw: string): string {
  const id = raw?.trim();
  if (!id) {
    throw new AppError(400, 'Invalid id parameter');
  }
  return id;
}

export const productController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listQuerySchema.parse(req.query);
      res.json(await productService.list(query));
    } catch (err) {
      next(err);
    }
  },

  // Streaming report download (CSV or XLSX), honouring the same search/filter/sort.
  async report(req: Request, res: Response, next: NextFunction) {
    try {
      const query = listQuerySchema.parse(req.query);
      const format = String(req.query.format ?? 'csv').toLowerCase();
      const filters = {
        search: query.search,
        categoryId: query.categoryId,
        sort: query.sort,
        order: query.order,
      };
      if (format === 'xlsx') {
        await streamXlsx(res, filters);
      } else {
        await streamCsv(res, filters);
      }
    } catch (err) {
      next(err);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await productService.findById(parseId(req.params.id)));
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const data = createProductSchema.parse(req.body);
      res.status(201).json(await productService.create(data));
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const data = updateProductSchema.parse(req.body);
      res.json(await productService.update(parseId(req.params.id), data));
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await productService.remove(parseId(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  // Accept a CSV file, create a job, and start background processing.
  // Responds 202 immediately so large uploads never time out (504).
  async bulkUpload(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.file) {
        throw new AppError(400, 'No file uploaded. Send a CSV in the "file" field.');
      }

      let rows;
      try {
        rows = parseCsv(req.file.buffer);
      } catch (err) {
        if (err instanceof AppError) {
          throw err; // e.g. missing-column message — keep it
        }
        throw new AppError(400, 'Could not parse the CSV file. Check the format.');
      }

      if (rows.length === 0) {
        throw new AppError(400, 'The CSV file has no data rows.');
      }

      const job = await createJob(rows.length);

      // Fire-and-forget: process after the response is sent.
      setImmediate(() => {
        processJob(job.id, rows).catch((err) => console.error('Bulk job failed:', err));
      });

      res.status(202).json({
        jobId: job.id,
        total: job.total,
        status: job.status,
        message: 'Upload accepted. Processing in the background.',
      });
    } catch (err) {
      next(err);
    }
  },

  async bulkStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const job = await getJob(parseId(req.params.jobId));
      if (!job) {
        throw new AppError(404, 'Upload job not found');
      }
      res.json(job);
    } catch (err) {
      next(err);
    }
  },
};
