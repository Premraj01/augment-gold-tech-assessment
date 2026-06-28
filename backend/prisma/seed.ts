import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { generateId } from '../src/utils/id';

const prisma = new PrismaClient();

// Generate IDs that are unique within this seed run.
const usedIds = new Set<string>();
function newId(): string {
  let id = generateId();
  while (usedIds.has(id)) {
    id = generateId();
  }
  usedIds.add(id);
  return id;
}

async function main() {
  const users = [
    { name: 'Ada Lovelace', email: 'ada@example.com' },
    { name: 'Alan Turing', email: 'alan@example.com' },
    { name: 'Grace Hopper', email: 'grace@example.com' },
  ];

  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);
  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: { id: newId(), ...user, password: defaultPasswordHash },
    });
  }

  // Categories must exist before products can reference them.
  const categories = [
    { name: 'Gold', description: 'Gold coins, bars and bullion' },
    { name: 'Silver', description: 'Silver coins, bars and articles' },
    { name: 'Jewellery', description: 'Rings, chains, pendants and necklaces' },
    { name: 'Platinum', description: 'Platinum coins and bars' },
  ];

  const categoryIdByName = new Map<string, string>();
  for (const category of categories) {
    const saved = await prisma.category.upsert({
      where: { name: category.name },
      update: {},
      create: { id: newId(), ...category },
    });
    categoryIdByName.set(category.name, saved.id);
  }

  const products = [
    { name: '24K Gold Coin 1g', category: 'Gold', price: 7250.0 },
    { name: '24K Gold Coin 5g', category: 'Gold', price: 36000.0 },
    { name: '22K Gold Chain', category: 'Jewellery', price: 48500.0 },
    { name: 'Silver Coin 10g', category: 'Silver', price: 950.0 },
    { name: 'Silver Bar 100g', category: 'Silver', price: 9200.0 },
    { name: 'Diamond Ring', category: 'Jewellery', price: 125000.0 },
    { name: 'Gold Bar 50g', category: 'Gold', price: 362000.0 },
    { name: 'Platinum Coin 5g', category: 'Platinum', price: 21000.0 },
    { name: 'Silver Necklace', category: 'Jewellery', price: 15500.0 },
    { name: 'Gold Pendant', category: 'Jewellery', price: 28000.0 },
    { name: '24K Gold Coin 10g', category: 'Gold', price: 72000.0 },
    { name: 'Platinum Bar 20g', category: 'Platinum', price: 82000.0 },
  ];

  // Only seed products if the table is empty, to avoid duplicates on re-run.
  const existingProducts = await prisma.product.count();
  if (existingProducts === 0) {
    await prisma.product.createMany({
      data: products.map((p) => ({
        id: newId(),
        name: p.name,
        price: p.price,
        categoryId: categoryIdByName.get(p.category)!,
      })),
    });
  }

  console.log(
    `Seeded ${users.length} users, ${categories.length} categories and ensured ${products.length} products.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
