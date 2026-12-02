import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import {
  findEncounterCombatantNames,
  insertEncounterCombatants,
} from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds } from '../repositories/monster.repository.js';
import { campaignIdFixture, goblinFixture } from '../test-fixtures/monster.fixture.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/encounter.repository.js', () => ({
  findEncounterCombatantNames: vi.fn(),
  insertEncounterCombatants: vi.fn(),
}));
vi.mock('../repositories/monster.repository.js', () => ({ findCampaignMonstersByIds: vi.fn() }));

const findEncounterCombatantNamesMock = vi.mocked(findEncounterCombatantNames);
const insertEncounterCombatantsMock = vi.mocked(insertEncounterCombatants);
const findCampaignMonstersByIdsMock = vi.mocked(findCampaignMonstersByIds);

const encounterId = '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60';
const encounterMonstersUrl = `/api/v1/encounters/${encounterId}/monsters`;
const goblinSelection = { monsterId: goblinFixture.id, quantity: 2 };

function resetRepositoryMocks(): void {
  vi.resetAllMocks();
  findEncounterCombatantNamesMock.mockResolvedValue({
    campaignId: campaignIdFixture,
    combatants: [{ name: 'Goblin 1' }, { name: 'Goblin 2' }],
  });
  findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture]);
}

describe('POST /api/v1/encounters/:id/monsters', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 201 com o encontro atualizado e a numeração continuada', async () => {
    // Simula o banco: devolve o encontro só com os combatentes novos (os antigos não importam aqui).
    insertEncounterCombatantsMock.mockImplementation(async (_encounterId, combatantsInput) => ({
      id: encounterId,
      name: 'Emboscada',
      round: 1,
      turnIndex: 0,
      isActive: false,
      combatants: combatantsInput.combatants.map((combatant, index) => ({
        id: `combatente-${index}`,
        ...combatant,
      })),
    }));

    const response = await request(app).post(encounterMonstersUrl).send(goblinSelection);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: encounterId,
      name: 'Emboscada',
      round: 1,
      turnIndex: 0,
      isActive: false,
      combatants: [
        { name: 'Goblin 3', type: 'monster', templateId: goblinFixture.id, currentHp: 7 },
        { name: 'Goblin 4', type: 'monster', templateId: goblinFixture.id, currentHp: 7 },
      ],
    });
    expect(insertEncounterCombatantsMock.mock.calls[0][1].firstPosition).toBe(2);
  });

  it('responde 400 VALIDATION_ERROR com os campos inválidos', async () => {
    const response = await request(app)
      .post(encounterMonstersUrl)
      .send({ monsterId: 'goblin', quantity: 21 });

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos.',
      details: [
        { field: 'monsterId', message: 'ID do monstro inválido.' },
        { field: 'quantity', message: 'Deve ser no máximo 20.' },
      ],
    });
    expect(insertEncounterCombatantsMock).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/encounters/:id/monsters — erros de :id, 404 e 500', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 400 quando :id não é um UUID válido', async () => {
    const response = await request(app)
      .post('/api/v1/encounters/id-invalido/monsters')
      .send(goblinSelection);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'id', message: 'ID do encontro inválido.' },
    ]);
  });

  it('responde 404 NOT_FOUND quando o encontro não existe', async () => {
    findEncounterCombatantNamesMock.mockResolvedValue(null);

    const response = await request(app).post(encounterMonstersUrl).send(goblinSelection);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Encontro não encontrado.' });
  });

  it('responde 404 NOT_FOUND quando o monsterId não pertence à campanha do encontro', async () => {
    findCampaignMonstersByIdsMock.mockResolvedValue([]);

    const response = await request(app).post(encounterMonstersUrl).send(goblinSelection);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Monstro não encontrado.' });
    expect(insertEncounterCombatantsMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR quando o banco falha', async () => {
    insertEncounterCombatantsMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post(encounterMonstersUrl).send(goblinSelection);

    expect(response.status).toBe(500);
    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Erro interno do servidor.',
    });
  });
});
