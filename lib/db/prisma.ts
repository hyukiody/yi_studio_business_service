import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  yiStudioPrisma?: PrismaClient;
};

/**
 * Shared lazy PrismaClient singleton.
 * Avoids connection-pool exhaustion across hot reloads and avoids eager
 * initialization during static builds or isolated unit tests.
 */
export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.yiStudioPrisma) {
    globalForPrisma.yiStudioPrisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return globalForPrisma.yiStudioPrisma;
}

export function setPrismaClientForTesting(client: PrismaClient | undefined): void {
  globalForPrisma.yiStudioPrisma = client;
}
