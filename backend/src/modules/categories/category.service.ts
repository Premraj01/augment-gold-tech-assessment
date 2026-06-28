import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateUniqueId } from '../../utils/id';
import { CreateCategoryInput, UpdateCategoryInput } from './category.validation';

export const categoryService = {
  findAll() {
    return prisma.category.findMany({ orderBy: { createdAt: 'asc' } });
  },

  async findById(id: string) {
    const category = await prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new AppError(404, 'Category not found');
    }
    return category;
  },

  async create(data: CreateCategoryInput) {
    const id = await generateUniqueId(
      async (candidate) => (await prisma.category.findUnique({ where: { id: candidate } })) !== null
    );
    return prisma.category.create({ data: { id, ...data } });
  },

  async update(id: string, data: UpdateCategoryInput) {
    await this.findById(id);
    return prisma.category.update({ where: { id }, data });
  },

  async remove(id: string) {
    await this.findById(id);
    const productCount = await prisma.product.count({ where: { categoryId: id } });
    if (productCount > 0) {
      throw new AppError(
        409,
        `Cannot delete: ${productCount} product(s) are still assigned to this category`
      );
    }
    await prisma.category.delete({ where: { id } });
  },
};
