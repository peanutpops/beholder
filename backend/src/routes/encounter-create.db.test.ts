import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma-client.js';
import { createCampaign, createMonster, resetDatabase } from '../test-setup/database.js';

// O que o repositório simulado não mostra: as linhas gravadas de fato (position, snapshot) e que
// o encontro e os combatentes entram juntos ou não entram.
beforeEach(resetDatabase);

describe('POST /api/v1/campaigns/:id/encounters com banco real', () => {
  it('grava as instâncias com snapshot, numeração por nome e position na ordem da lista', async () => {
    const campaignId = await createCampaign();
    const goblinId = await createMonster(campaignId, 'Goblin');
    const wolfId = await createMonster(campaignId, 'Lobo');

    const response = await request(app)
      .post(`/api/v1/campaigns/${campaignId}/encounters`)
      .send({
        name: 'Emboscada',
        monsters: [
          { monsterId: goblinId, quantity: 2 },
          { monsterId: wolfId, quantity: 1 },
          { monsterId: goblinId, quantity: 1 },
        ],
      });

    expect(response.status).toBe(201);
    const savedCombatants = await prisma.combatant.findMany({
      where: { encounterId: response.body.id },
      orderBy: { position: 'asc' },
    });
    expect(savedCombatants.map(({ name, position }) => [name, position])).toEqual([
      ['Goblin 1', 0],
      ['Goblin 2', 1],
      ['Lobo 1', 2],
      ['Goblin 3', 3],
    ]);
    expect(savedCombatants[3]).toMatchObject({
      templateId: goblinId,
      ac: 15,
      maxHp: 7,
      currentHp: 7,
    });
  });

  it('não grava nada quando uma das instâncias falha no banco (transação)', async () => {
    const campaignId = await createCampaign();
    // Com 98 caracteres, "<nome> 1" a "<nome> 9" cabem nos 100 da coluna e "<nome> 10" não:
    // as 9 primeiras inserções dariam certo se a gravação não fosse atômica.
    const longNameMonsterId = await createMonster(campaignId, 'G'.repeat(98));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app)
      .post(`/api/v1/campaigns/${campaignId}/encounters`)
      .send({ name: 'Emboscada', monsters: [{ monsterId: longNameMonsterId, quantity: 10 }] });

    expect(response.status).toBe(500);
    expect(await prisma.encounter.count()).toBe(0);
    expect(await prisma.combatant.count()).toBe(0);
  });
});
