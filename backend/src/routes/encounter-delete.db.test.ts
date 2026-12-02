import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma-client.js';
import {
  createCampaign,
  createEncounter,
  createMonster,
  resetDatabase,
} from '../test-setup/database.js';

// O que o teste com repositório simulado não alcança: a regra de exclusão vive nas chaves
// estrangeiras da migration, não no código.
beforeEach(resetDatabase);

describe('DELETE /api/v1/encounters/:id com banco real', () => {
  it('apaga os combatentes do encontro e mantém os moldes e os outros encontros', async () => {
    const campaignId = await createCampaign();
    const goblinId = await createMonster(campaignId);
    const encounter = await createEncounter(campaignId, [{ monsterId: goblinId, quantity: 2 }]);
    const otherEncounter = await createEncounter(campaignId, [
      { monsterId: goblinId, quantity: 1 },
    ]);

    const response = await request(app).delete(`/api/v1/encounters/${encounter.id}`);

    expect(response.status).toBe(204);
    expect(await prisma.combatant.count({ where: { encounterId: encounter.id } })).toBe(0);
    expect(await prisma.combatant.count({ where: { encounterId: otherEncounter.id } })).toBe(1);
    expect(await prisma.monster.count()).toBe(1);
  });
});
