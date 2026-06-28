import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';
import { generateUniqueId } from '../../utils/id';
import { CreateUserInput, LoginInput, UpdateUserInput } from './user.validation';

const SALT_ROUNDS = 10;

// Fields returned to clients — the password hash is always excluded.
const publicSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const userService = {
  findAll() {
    return prisma.user.findMany({ orderBy: { createdAt: 'asc' }, select: publicSelect });
  },

  async findById(id: string) {
    const user = await prisma.user.findUnique({ where: { id }, select: publicSelect });
    if (!user) {
      throw new AppError(404, 'User not found');
    }
    return user;
  },

  async create(data: CreateUserInput) {
    const id = await generateUniqueId(
      async (candidate) => (await prisma.user.findUnique({ where: { id: candidate } })) !== null
    );
    const password = await bcrypt.hash(data.password, SALT_ROUNDS);
    return prisma.user.create({
      data: { id, name: data.name, email: data.email, password },
      select: publicSelect,
    });
  },

  async update(id: string, data: UpdateUserInput) {
    await this.findById(id);
    const payload: { name?: string; email?: string; password?: string } = {
      name: data.name,
      email: data.email,
    };
    if (data.password) {
      payload.password = await bcrypt.hash(data.password, SALT_ROUNDS);
    }
    return prisma.user.update({ where: { id }, data: payload, select: publicSelect });
  },

  async remove(id: string) {
    await this.findById(id);
    await prisma.user.delete({ where: { id } });
  },

  // Verifies credentials against the stored bcrypt hash.
  async login(data: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user || !(await bcrypt.compare(data.password, user.password))) {
      throw new AppError(401, 'Invalid email or password');
    }
    const { password, ...safe } = user;
    return safe;
  },
};
