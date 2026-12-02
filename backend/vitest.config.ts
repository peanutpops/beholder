import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

const localHosts = ['localhost', '127.0.0.1', '[::1]'];

// Os testes apagam dados (TRUNCATE) e o `.env` aponta para o Neon, que o Prisma carrega sozinho.
// Por isso eles usam uma variável própria e só rodam contra um banco local (compose.yaml).
function readTestDatabaseUrl(): string {
  const envFile = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
  const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? envFile.TEST_DATABASE_URL;
  if (!testDatabaseUrl) {
    throw new Error(
      'Defina TEST_DATABASE_URL no backend/.env (modelo em .env.example) e suba o banco com `docker compose up -d`.',
    );
  }
  if (!localHosts.includes(new URL(testDatabaseUrl).hostname)) {
    throw new Error('TEST_DATABASE_URL precisa apontar para um banco local; os testes apagam dados.');
  }
  return testDatabaseUrl;
}

// Definida aqui, antes de qualquer PrismaClient existir: o Prisma não sobrescreve uma variável
// que já está no ambiente, então o DATABASE_URL do `.env` (Neon) nunca é usado nos testes.
process.env.DATABASE_URL = readTestDatabaseUrl();

export default defineConfig({
  test: {
    globalSetup: './src/test-setup/global-setup.ts',
    // Os arquivos com banco real limpam as tabelas antes de cada teste; em paralelo, um apagaria os
    // dados do outro.
    fileParallelism: false,
  },
});
