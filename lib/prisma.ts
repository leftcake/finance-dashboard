import dns from 'node:dns'
import { PrismaClient } from '@prisma/client'

// Apply this before Prisma creates its native query engine.
dns.setDefaultResultOrder('ipv4first')

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const prisma = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
