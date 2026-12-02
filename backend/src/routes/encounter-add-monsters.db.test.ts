import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma-client.js';
import {
  createCampaign,
  createEncounter,
  createMonster,
  resetDatabase,
} from '../test-setup/database.js';

// O que o repositório simulado não mostra: a numeração e a position calculadas a partir do que
// já está gravado, e que as instâncias novas entram todas juntas ou nenhuma.
beforeEach(resetDatabase);

async function addMonsters(encounterId: string, monsterId: string, quantity: number) {
  return request(app)
    .post(`/api/v1/encounters/${encounterId}/monsters`)
    .send({ monsterId, quantity });
}

async function findSavedCombatants(encounterId: string): Promise<[string, number][]> {
  const savedCombatants = await prisma.combatant.findMany({
    where: { encounterId },
    orderBy: { position: 'asc' },
  });
  return savedCombatants.map(({ name, position }) => [name, position]);
}

describe('POST /api/v1/encounters/:id/monsters com banco real', () => {
  it('continua a numeração e a position a cada chamada', async () => {
    const campaignId = await createCampaign();
    const goblinId = await createMonster(campaignId, 'Goblin');
    const wolfId = await createMonster(campaignId, 'Lobo');
    const encounter = await createEncounter(campaignId, [{ monsterId: goblinId, quantity: 2 }]);

    expect((await addMonsters(encounter.id, goblinId, 2)).status).toBe(201);
    expect((await addMonsters(encounter.id, wolfId, 1)).status).toBe(201);

    expect(await findSavedCombatants(encounter.id)).toEqual([
      ['Goblin 1', 0],
      ['Goblin 2', 1],
      ['Goblin 3', 2],
      ['Goblin 4', 3],
      ['Lobo 1', 4],
    ]);
  });

  it('não grava nenhuma instância quando uma delas falha no banco (transação)', async () => {
    const campaignId = await createCampaign();
    const goblinId = await createMonster(campaignId);
    const encounter = await createEncounter(campaignId, [{ monsterId: goblinId, quantity: 1 }]);
    // Com 98 caracteres, "<nome> 1" a "<nome> 9" cabem nos 100 da coluna e "<nome> 10" não.
    const longNameMonsterId = await createMonster(campaignId, 'G'.repeat(98));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await addMonsters(encounter.id, longNameMonsterId, 10);

    expect(response.status).toBe(500);
    expect(await findSavedCombatants(encounter.id)).toEqual([['Goblin 1', 0]]);
  });
});
