import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx --tsconfig apps/api/tsconfig.json prisma/seed.ts',
  },
  datasource: {
    // Default lets `pnpm install` (prisma generate) work before .env exists.
    url: process.env['DATABASE_URL'] ?? 'postgresql://korzen:korzen@localhost:5432/korzen',
  },
});
