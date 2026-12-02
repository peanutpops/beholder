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

describe('DELETE /api/v1/campaigns/:id com banco real', () => {
  it('apaga notas, monstros, encontros e combatentes da campanha, e só dela', async () => {
    const campaignId = await createCampaign();
    const otherCampaignId = await createCampaign();
    for (const id of [campaignId, otherCampaignId]) {
      await request(app)
        .post(`/api/v1/campaigns/${id}/notes`)
        .send({ title: 'Sessão 1', content: '' });
      const goblinId = await createMonster(id);
      await createEncounter(id, [{ monsterId: goblinId, quantity: 2 }]);
    }

    const response = await request(app).delete(`/api/v1/campaigns/${campaignId}`);

    expect(response.status).toBe(204);
    // Sobra só o que é da outra campanha: 1 nota, 1 molde, 1 encontro e 2 combatentes.
    expect(await prisma.sessionNote.count()).toBe(1);
    expect(await prisma.monster.count()).toBe(1);
    expect(await prisma.encounter.count()).toBe(1);
    expect(await prisma.combatant.count()).toBe(2);
    expect(await prisma.encounter.count({ where: { campaignId: otherCampaignId } })).toBe(1);
  });
});
