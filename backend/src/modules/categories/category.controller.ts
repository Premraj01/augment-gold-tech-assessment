import { NextFunction, Request, Response } from 'express';
import { categoryService } from './category.service';
import { createCategorySchema, updateCategorySchema } from './category.validation';
import { AppError } from '../../middleware/errorHandler';

function parseId(raw: string): string {
  const id = raw?.trim();
  if (!id) {
    throw new AppError(400, 'Invalid id parameter');
  }
  return id;
}

export const categoryController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await categoryService.findAll());
    } catch (err) {
      next(err);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await categoryService.findById(parseId(req.params.id)));
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const data = createCategorySchema.parse(req.body);
      res.status(201).json(await categoryService.create(data));
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const data = updateCategorySchema.parse(req.body);
      res.json(await categoryService.update(parseId(req.params.id), data));
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await categoryService.remove(parseId(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
};
