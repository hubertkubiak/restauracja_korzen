import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

export type Db = PrismaClient;
export { Prisma } from './generated/prisma/client';

export function createDb(connectionString: string): Db {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

/** Transaction client type (interactive transactions). */
export type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];
