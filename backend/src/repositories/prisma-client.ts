import { PrismaClient } from '@prisma/client';

// Uma única instância para toda a API: cada PrismaClient abre o próprio pool de conexões no Neon.
export const prisma = new PrismaClient();
