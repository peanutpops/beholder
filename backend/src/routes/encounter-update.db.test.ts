import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import type { EncounterDetails } from '../repositories/campaign.repository.js';
import { prisma } from '../repositories/prisma-client.js';
import {
  createCampaign,
  createEncounter,
  createMonster,
  resetDatabase,
} from '../test-setup/database.js';

// O que o repositório simulado não mostra: a sincronização gravada de fato (apagar, atualizar,
// criar e reordenar na mesma transação) e o índice único parcial de encontro ativo.
beforeEach(resetDatabase);

interface EncounterSetup {
  campaignId: string;
  goblinId: string;
  encounter: EncounterDetails;
}

async function setUpEncounter(): Promise<EncounterSetup> {
  const campaignId = await createCampaign();
  const goblinId = await createMonster(campaignId);
  const encounter = await createEncounter(campaignId, [{ monsterId: goblinId, quantity: 2 }]);
  return { campaignId, goblinId, encounter };
}

function putEncounter(encounterId: string, encounterBody: object) {
  return request(app).put(`/api/v1/encounters/${encounterId}`).send(encounterBody);
}

describe('PUT /api/v1/encounters/:id com banco real — sincronização', () => {
  it('remove quem saiu, cria o PJ, atualiza o monstro e grava a nova ordem', async () => {
    const { goblinId, encounter } = await setUpEncounter();
    const [goblin1, goblin2] = encounter.combatants;
    const encounterBody = {
      ...encounter,
      round: 2,
      turnIndex: 1,
      isActive: true,
      // O templateId enviado é somente leitura e deve ser ignorado.
      combatants: [
        { type: 'pc', name: 'Thorin', initiative: 18 },
        { ...goblin1, currentHp: -2, conditions: ['Caído'], templateId: null },
      ],
    };

    const response = await putEncounter(encounter.id, encounterBody);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ round: 2, turnIndex: 1, isActive: true });
    const savedCombatants = await prisma.combatant.findMany({
      where: { encounterId: encounter.id },
      orderBy: { position: 'asc' },
    });
    expect(savedCombatants).toEqual([
      expect.objectContaining({ name: 'Thorin', type: 'pc', templateId: null, position: 0 }),
      expect.objectContaining({
        id: goblin1.id,
        currentHp: -2,
        conditions: ['Caído'],
        position: 1,
      }),
    ]);
    expect(savedCombatants[1].templateId).toBe(goblinId);
    expect(await prisma.combatant.findUnique({ where: { id: goblin2.id } })).toBeNull();
  });

  it('reenviar a lista devolvida não duplica o PJ criado', async () => {
    const { encounter } = await setUpEncounter();
    const firstResponse = await putEncounter(encounter.id, {
      ...encounter,
      combatants: [...encounter.combatants, { type: 'pc', name: 'Thorin', initiative: 18 }],
    });

    const secondResponse = await putEncounter(encounter.id, firstResponse.body);

    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body.combatants).toEqual(firstResponse.body.combatants);
    expect(await prisma.combatant.count({ where: { encounterId: encounter.id } })).toBe(3);
  });
});

describe('PUT /api/v1/encounters/:id com banco real — um encontro ativo por campanha', () => {
  it('responde 409 e não grava quando outro encontro da campanha já está ativo', async () => {
    const { campaignId, encounter } = await setUpEncounter();
    const activeEncounter = await prisma.encounter.create({
      data: { campaignId, name: 'Combate em andamento', isActive: true },
    });

    const response = await putEncounter(encounter.id, { ...encounter, isActive: true });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ACTIVE_ENCOUNTER_CONFLICT');
    expect(await prisma.encounter.count({ where: { isActive: true } })).toBe(1);
    expect(await prisma.encounter.findUnique({ where: { id: activeEncounter.id } })).toMatchObject({
      isActive: true,
    });
  });

  it('a migration mantém o índice único parcial que barra dois encontros ativos', async () => {
    const { campaignId, encounter } = await setUpEncounter();
    await prisma.encounter.create({
      data: { campaignId, name: 'Combate em andamento', isActive: true },
    });

    // Direto no banco, sem passar pelo service: só o índice pode recusar.
    await expect(
      prisma.encounter.update({ where: { id: encounter.id }, data: { isActive: true } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});
