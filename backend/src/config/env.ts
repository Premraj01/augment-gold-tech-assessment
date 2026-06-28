import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: parseInt(process.env.PORT ?? '3000', 10),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:4200',
  databaseUrl: process.env.DATABASE_URL ?? '',
};
