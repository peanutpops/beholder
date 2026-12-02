import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import { insertEncounter } from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds } from '../repositories/monster.repository.js';
import { campaignIdFixture, goblinFixture } from '../test-fixtures/monster.fixture.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/campaign.repository.js', () => ({ findCampaignById: vi.fn() }));
vi.mock('../repositories/monster.repository.js', () => ({ findCampaignMonstersByIds: vi.fn() }));
vi.mock('../repositories/encounter.repository.js', () => ({ insertEncounter: vi.fn() }));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const findCampaignMonstersByIdsMock = vi.mocked(findCampaignMonstersByIds);
const insertEncounterMock = vi.mocked(insertEncounter);

const encountersUrl = `/api/v1/campaigns/${campaignIdFixture}/encounters`;
const encounterId = '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60';
const ambushInput = {
  name: 'Emboscada',
  monsters: [{ monsterId: goblinFixture.id, quantity: 2 }],
};

describe('POST /api/v1/campaigns/:id/encounters', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
    findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture]);
    // Simula o banco: gera ids e aplica os padrões do schema (round 1, turnIndex 0, isActive false).
    insertEncounterMock.mockImplementation(async (_campaignId, encounterInput) => ({
      id: encounterId,
      name: encounterInput.name,
      round: 1,
      turnIndex: 0,
      isActive: false,
      combatants: encounterInput.combatants.map((combatant, index) => ({
        id: `combatente-${index}`,
        ...combatant,
      })),
    }));
  });

  it('responde 201 com o encontro e as instâncias numeradas', async () => {
    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: encounterId,
      name: 'Emboscada',
      round: 1,
      turnIndex: 0,
      isActive: false,
      combatants: [
        { name: 'Goblin 1', type: 'monster', templateId: goblinFixture.id, currentHp: 7 },
        { name: 'Goblin 2', type: 'monster', templateId: goblinFixture.id, currentHp: 7 },
      ],
    });
  });

  it('responde 400 VALIDATION_ERROR com os campos inválidos', async () => {
    const response = await request(app)
      .post(encountersUrl)
      .send({ name: '', monsters: [{ monsterId: 'goblin', quantity: 21 }] });

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos.',
      details: [
        { field: 'name', message: 'Campo obrigatório.' },
        { field: 'monsters.0.monsterId', message: 'ID do monstro inválido.' },
        { field: 'monsters.0.quantity', message: 'Deve ser no máximo 20.' },
      ],
    });
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/campaigns/:id/encounters — erros de :id, 404 e 500', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
    findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture]);
  });

  it('responde 400 quando :id não é um UUID válido', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns/id-invalido/encounters')
      .send(ambushInput);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'id', message: 'ID da campanha inválido.' },
    ]);
  });

  it('responde 404 NOT_FOUND quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Campanha não encontrada.' });
  });

  it('responde 404 NOT_FOUND quando o monsterId não pertence à campanha', async () => {
    findCampaignMonstersByIdsMock.mockResolvedValue([]);

    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Monstro não encontrado.' });
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR quando o banco falha', async () => {
    insertEncounterMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(500);
    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Erro interno do servidor.',
    });
  });
});
