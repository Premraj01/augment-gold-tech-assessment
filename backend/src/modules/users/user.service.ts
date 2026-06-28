import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateUniqueId } from '../../utils/id';
import { CreateUserInput, UpdateUserInput } from './user.validation';

export const userService = {
  findAll() {
    return prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  },

  async findById(id: string) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new AppError(404, 'User not found');
    }
    return user;
  },

  async create(data: CreateUserInput) {
    const id = await generateUniqueId(
      async (candidate) => (await prisma.user.findUnique({ where: { id: candidate } })) !== null
    );
    return prisma.user.create({ data: { id, ...data } });
  },

  async update(id: string, data: UpdateUserInput) {
    await this.findById(id);
    return prisma.user.update({ where: { id }, data });
  },

  async remove(id: string) {
    await this.findById(id);
    await prisma.user.delete({ where: { id } });
  },
};
