import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateUniqueId } from '../../utils/id';
import { CreateProductInput, ListQuery, UpdateProductInput } from './product.validation';

// Always return the related category alongside the product.
const include = { category: true } as const;

async function assertCategoryExists(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    throw new AppError(400, 'Selected category does not exist');
  }
}

// Build the WHERE clause shared by the list and report endpoints.
// Search matches product name OR category name (case-insensitive).
function buildWhere(search: string, categoryId: string): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  if (categoryId) {
    where.categoryId = categoryId;
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { category: { is: { name: { contains: search, mode: 'insensitive' } } } },
    ];
  }
  return where;
}

export const productService = {
  // Server-side pagination + sorting + search + category filter.
  async list(query: ListQuery) {
    const where = buildWhere(query.search, query.categoryId);
    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include,
        orderBy: { [query.sort]: query.order },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      prisma.product.count({ where }),
    ]);
    return {
      data,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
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
    return prisma.product.create({
      data: { id, ...data, image: data.image || null },
      include,
    });
  },

  async update(id: string, data: UpdateProductInput) {
    await this.findById(id);
    if (data.categoryId) {
      await assertCategoryExists(data.categoryId);
    }
    return prisma.product.update({
      where: { id },
      data: { ...data, image: data.image === '' ? null : data.image },
      include,
    });
  },

  async remove(id: string) {
    await this.findById(id);
    await prisma.product.delete({ where: { id } });
  },

  // Stream matching products in batches for report generation, so we never
  // load the entire table into memory (keeps large exports from timing out).
  async *iterate(
    search: string,
    categoryId: string,
    sort: ListQuery['sort'],
    order: ListQuery['order'],
    batchSize = 1000
  ) {
    const where = buildWhere(search, categoryId);
    let skip = 0;
    for (;;) {
      const batch = await prisma.product.findMany({
        where,
        include,
        orderBy: { [sort]: order },
        skip,
        take: batchSize,
      });
      if (batch.length === 0) break;
      yield batch;
      if (batch.length < batchSize) break;
      skip += batchSize;
    }
  },
};
