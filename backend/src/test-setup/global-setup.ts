import { execSync } from 'node:child_process';

// Roda uma vez antes de todos os testes, no banco de TEST_DATABASE_URL (ver vitest.config.ts).
// Usa as mesmas migrations do Neon, então o índice único parcial de encontro ativo também é testado.
export default function applyMigrations(): void {
  execSync('npx prisma migrate deploy', { stdio: ['ignore', 'ignore', 'inherit'] });
}
