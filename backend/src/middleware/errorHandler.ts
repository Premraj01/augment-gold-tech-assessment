import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

// Lightweight typed application error.
export class AppError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ message: 'Resource not found' });
}

// Central error handler. Must keep the 4-arg signature for Express to detect it.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: err.flatten().fieldErrors,
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ message: err.message });
  }

  // Multer (file upload) errors -> client errors
  if (err instanceof Error && (err.name === 'MulterError' || err.message === 'Only CSV files are allowed')) {
    const isSize = (err as { code?: string }).code === 'LIMIT_FILE_SIZE';
    return res.status(400).json({
      message: isSize ? 'File is too large (max 20 MB)' : err.message,
    });
  }

  // Prisma unique constraint violation
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: string }).code;
    if (code === 'P2002') {
      return res.status(409).json({ message: 'A record with that value already exists' });
    }
    if (code === 'P2025') {
      return res.status(404).json({ message: 'Resource not found' });
    }
    if (code === 'P2003') {
      return res.status(400).json({ message: 'Related record does not exist (invalid reference)' });
    }
  }

  console.error(err);
  return res.status(500).json({ message: 'Internal server error' });
}
