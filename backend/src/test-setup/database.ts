import request from 'supertest';
import { expect } from 'vitest';
import { app } from '../app.js';
import type { EncounterDetails } from '../repositories/campaign.repository.js';
import { prisma } from '../repositories/prisma-client.js';
import { goblinInputFixture } from '../test-fixtures/monster.fixture.js';

// Apoio dos testes `*.db.test.ts`, que usam o PostgreSQL local (compose.yaml, vitest.config.ts).

// Todas as tabelas descendem de `campaigns`, então o CASCADE limpa notas, monstros, encontros e
// combatentes de uma vez.
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE campaigns CASCADE`;
}

// Os dados de cada teste são criados pela própria API, para passar pelas mesmas regras
// (snapshot, numeração) que o mestre usaria.
export async function createCampaign(): Promise<string> {
  const response = await request(app)
    .post('/api/v1/campaigns')
    .send({ name: 'Mina Perdida', system: 'D&D 5e' });
  expect(response.status).toBe(201);
  return response.body.id;
}

export async function createMonster(campaignId: string, name = 'Goblin'): Promise<string> {
  const response = await request(app)
    .post(`/api/v1/campaigns/${campaignId}/monsters`)
    .send({ ...goblinInputFixture, name });
  expect(response.status).toBe(201);
  return response.body.id;
}

export async function createEncounter(
  campaignId: string,
  monsters: { monsterId: string; quantity: number }[],
): Promise<EncounterDetails> {
  const response = await request(app)
    .post(`/api/v1/campaigns/${campaignId}/encounters`)
    .send({ name: 'Emboscada', monsters });
  expect(response.status).toBe(201);
  return response.body;
}
