import { NextFunction, Request, Response } from 'express';
import { userService } from './user.service';
import { createUserSchema, loginSchema, updateUserSchema } from './user.validation';
import { AppError } from '../../middleware/errorHandler';

function parseId(raw: string): string {
  const id = raw?.trim();
  if (!id) {
    throw new AppError(400, 'Invalid id parameter');
  }
  return id;
}

export const userController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await userService.findAll());
    } catch (err) {
      next(err);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await userService.findById(parseId(req.params.id)));
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const data = createUserSchema.parse(req.body);
      res.status(201).json(await userService.create(data));
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const data = updateUserSchema.parse(req.body);
      res.json(await userService.update(parseId(req.params.id), data));
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      await userService.remove(parseId(req.params.id));
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const data = loginSchema.parse(req.body);
      res.json(await userService.login(data));
    } catch (err) {
      next(err);
    }
  },
};
