import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma-client.js';
import { createCampaign, createMonster, resetDatabase } from '../test-setup/database.js';

// A ordem das listas vem do `orderBy` da consulta, que o repositório simulado não executa.
// As linhas são gravadas direto pelo Prisma, com datas explícitas e fora de ordem, para o
// resultado não depender da ordem de inserção nem do relógio.
beforeEach(resetDatabase);

function at(day: number): Date {
  return new Date(`2026-11-${String(day).padStart(2, '0')}T20:00:00.000Z`);
}

async function insertEncounterWithCombatants(campaignId: string, createdAt: Date): Promise<void> {
  await prisma.encounter.create({
    data: {
      campaignId,
      name: `Encontro ${createdAt.getUTCDate()}`,
      createdAt,
      combatants: {
        // `position` gravada fora de ordem: a resposta precisa seguir `position`, não a inserção.
        create: [
          { type: 'pc', name: 'Tharivol', initiative: 11, position: 1 },
          { type: 'pc', name: 'Thorin', initiative: 18, position: 0, conditions: ['Caído'] },
        ],
      },
    },
  });
}

describe('GET /api/v1/campaigns/:id com banco real — ordem das listas', () => {
  it('ordena notas (mais nova primeiro), monstros (A–Z), encontros (criação) e combatentes (position)', async () => {
    const campaignId = await createCampaign();
    for (const day of [10, 12, 11]) {
      await prisma.sessionNote.create({
        data: { campaignId, title: `Sessão do dia ${day}`, content: '', createdAt: at(day) },
      });
    }
    for (const name of ['Lobo', 'Bugbear', 'Goblin']) {
      await createMonster(campaignId, name);
    }
    await insertEncounterWithCombatants(campaignId, at(20));
    await insertEncounterWithCombatants(campaignId, at(15));

    const { status, body } = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(status).toBe(200);
    expect(body.notes.map(({ title }: { title: string }) => title)).toEqual([
      'Sessão do dia 12',
      'Sessão do dia 11',
      'Sessão do dia 10',
    ]);
    expect(body.monsters.map(({ name }: { name: string }) => name)).toEqual([
      'Bugbear',
      'Goblin',
      'Lobo',
    ]);
    expect(body.encounters.map(({ name }: { name: string }) => name)).toEqual([
      'Encontro 15',
      'Encontro 20',
    ]);
    expect(body.encounters[0].combatants.map(({ name }: { name: string }) => name)).toEqual([
      'Thorin',
      'Tharivol',
    ]);
  });
});

describe('GET /api/v1/campaigns/:id com banco real — formato das colunas', () => {
  it('devolve conditions (text[]) e actions (jsonb) como listas', async () => {
    const campaignId = await createCampaign();
    await createMonster(campaignId);
    await insertEncounterWithCombatants(campaignId, at(15));

    const { body } = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(body.monsters[0].actions).toEqual([
      { name: 'Cimitarra', attackBonus: 4, damageFormula: '1d6+2', description: '' },
    ]);
    expect(body.encounters[0].combatants[0]).toMatchObject({ conditions: ['Caído'], actions: [] });
  });
});
