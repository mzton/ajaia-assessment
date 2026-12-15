import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { pooledDatabaseUrl } from "@/lib/database-url";

function createClient() {
  const connectionString = pooledDatabaseUrl();
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Reuse one client across hot reloads in dev (and across invocations of a warm
// serverless function in prod).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createClient();
globalForPrisma.prisma = prisma;
