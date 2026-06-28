import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateUniqueId } from '../../utils/id';
import { CreateProductInput, UpdateProductInput } from './product.validation';

// Always return the related category alongside the product.
const include = { category: true } as const;

async function assertCategoryExists(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    throw new AppError(400, 'Selected category does not exist');
  }
}

export const productService = {
  findAll() {
    return prisma.product.findMany({ orderBy: { createdAt: 'asc' }, include });
  },

  async findById(id: string) {
    const product = await prisma.product.findUnique({ where: { id }, include });
    if (!product) {
      throw new AppError(404, 'Product not found');
    }
    return product;
  },

  async create(data: CreateProductInput) {
    await assertCategoryExists(data.categoryId);
    const id = await generateUniqueId(
      async (candidate) => (await prisma.product.findUnique({ where: { id: candidate } })) !== null
    );
    return prisma.product.create({ data: { id, ...data }, include });
  },

  async update(id: string, data: UpdateProductInput) {
    await this.findById(id);
    if (data.categoryId) {
      await assertCategoryExists(data.categoryId);
    }
    return prisma.product.update({ where: { id }, data, include });
  },

  async remove(id: string) {
    await this.findById(id);
    await prisma.product.delete({ where: { id } });
  },
};
