import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import {
  createCampaign,
  createEncounter,
  createMonster,
  resetDatabase,
} from '../test-setup/database.js';

// O que o teste com repositório simulado não alcança: a regra de exclusão vive nas chaves
// estrangeiras da migration, não no código.
beforeEach(resetDatabase);

describe('DELETE /api/v1/monsters/:id com banco real', () => {
  it('mantém as instâncias nos encontros com templateId: null e o snapshot intacto (ADR-003)', async () => {
    const campaignId = await createCampaign();
    const goblinId = await createMonster(campaignId);
    await createEncounter(campaignId, [{ monsterId: goblinId, quantity: 1 }]);

    const deleteResponse = await request(app).delete(`/api/v1/monsters/${goblinId}`);
    const detailsResponse = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(deleteResponse.status).toBe(204);
    expect(detailsResponse.body.monsters).toEqual([]);
    expect(detailsResponse.body.encounters[0].combatants).toEqual([
      expect.objectContaining({
        name: 'Goblin 1',
        templateId: null,
        ac: 15,
        maxHp: 7,
        currentHp: 7,
      }),
    ]);
  });
});
