import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import { insertEncounter } from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds } from '../repositories/monster.repository.js';
import { campaignIdFixture, goblinFixture, wolfFixture } from '../test-fixtures/monster.fixture.js';

// Ainda não há migrations (Etapa 4), então a rota é testada de ponta a ponta
// com os repositórios simulados: routes → controller → service → middleware de erro.
vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
}));

vi.mock('../repositories/monster.repository.js', () => ({
  findCampaignMonstersByIds: vi.fn(),
}));

vi.mock('../repositories/encounter.repository.js', () => ({
  insertEncounter: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const findCampaignMonstersByIdsMock = vi.mocked(findCampaignMonstersByIds);
const insertEncounterMock = vi.mocked(insertEncounter);

const encountersUrl = `/api/v1/campaigns/${campaignIdFixture}/encounters`;
const encounterId = '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60';
const oneGoblinItem = { monsterId: goblinFixture.id, quantity: 1 };
const ambushInput = {
  name: 'Emboscada',
  monsters: [
    { monsterId: goblinFixture.id, quantity: 2 },
    { monsterId: wolfFixture.id, quantity: 1 },
  ],
};

function resetRepositoryMocks(): void {
  vi.resetAllMocks();
  findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
  findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture, wolfFixture]);
  // Simula o banco: gera ids e aplica os padrões do schema (round 1, turnIndex 0, isActive false).
  insertEncounterMock.mockImplementation(async (_campaignId, encounterInput) => ({
    id: encounterId,
    name: encounterInput.name,
    round: 1,
    turnIndex: 0,
    isActive: false,
    combatants: encounterInput.combatants.map((combatant, index) => ({
      id: `00000000-0000-4000-8000-00000000000${index}`,
      ...combatant,
    })),
  }));
}

function buildExpectedCombatant(
  monster: typeof goblinFixture | typeof wolfFixture,
  name: string,
): object {
  return {
    id: expect.any(String),
    type: 'monster',
    templateId: monster.id,
    name,
    initiative: null,
    initiativeBonus: monster.initiativeBonus,
    ac: monster.ac,
    maxHp: monster.maxHp,
    currentHp: monster.maxHp,
    tempHp: 0,
    speed: monster.speed,
    conditions: [],
    actions: monster.actions,
  };
}

describe('POST /api/v1/campaigns/:id/encounters — sucesso', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 201 com o encontro e as instâncias numeradas (snapshot)', async () => {
    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: encounterId,
      name: 'Emboscada',
      round: 1,
      turnIndex: 0,
      isActive: false,
      combatants: [
        buildExpectedCombatant(goblinFixture, 'Goblin 1'),
        buildExpectedCombatant(goblinFixture, 'Goblin 2'),
        buildExpectedCombatant(wolfFixture, 'Lobo 1'),
      ],
    });
  });

  it('aceita os limites de name e quantity', async () => {
    const lowerLimits = await request(app)
      .post(encountersUrl)
      .send({ name: 'a', monsters: [{ monsterId: goblinFixture.id, quantity: 1 }] });
    const upperLimits = await request(app)
      .post(encountersUrl)
      .send({ name: 'a'.repeat(100), monsters: [{ monsterId: goblinFixture.id, quantity: 20 }] });

    expect(lowerLimits.status).toBe(201);
    expect(upperLimits.status).toBe(201);
    expect(upperLimits.body.combatants).toHaveLength(20);
    expect(upperLimits.body.combatants[19].name).toBe('Goblin 20');
  });

  it('aceita a lista monsters com 20 itens', async () => {
    const response = await request(app)
      .post(encountersUrl)
      .send({ name: 'Horda', monsters: Array(20).fill(oneGoblinItem) });

    expect(response.status).toBe(201);
    expect(response.body.combatants).toHaveLength(20);
  });

  it('remove espaços das pontas do name e descarta campos fora do contrato', async () => {
    await request(app)
      .post(encountersUrl)
      .send({
        name: '  Emboscada  ',
        isActive: true,
        monsters: [{ monsterId: goblinFixture.id, quantity: 1, name: 'Chefe' }],
      });

    const [, encounterInput] = insertEncounterMock.mock.calls[0];
    expect(encounterInput.name).toBe('Emboscada');
    expect(encounterInput.combatants.map(({ name }) => name)).toEqual(['Goblin 1']);
  });
});

const invalidBodyScenarios = [
  {
    scenario: 'campos ausentes',
    body: {},
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'monsters', message: 'Campo obrigatório.' },
    ],
  },
  {
    scenario: 'tipos errados',
    body: { name: 42, monsters: { monsterId: goblinFixture.id, quantity: 1 } },
    details: [
      { field: 'name', message: 'Deve ser um texto.' },
      { field: 'monsters', message: 'Deve ser uma lista.' },
    ],
  },
  {
    scenario: 'name só com espaços e lista vazia',
    body: { name: '   ', monsters: [] },
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'monsters', message: 'Campo obrigatório.' },
    ],
  },
  {
    scenario: 'name acima do limite',
    body: { ...ambushInput, name: 'a'.repeat(101) },
    details: [{ field: 'name', message: 'Deve ter no máximo 100 caracteres.' }],
  },
  {
    scenario: 'lista monsters com mais de 20 itens',
    body: { name: 'Horda', monsters: Array(21).fill(oneGoblinItem) },
    details: [{ field: 'monsters', message: 'Deve ter no máximo 20 itens.' }],
  },
];

const invalidMonsterItemScenarios = [
  {
    scenario: 'itens inválidos',
    monsters: ['Goblin', {}, { monsterId: 'goblin', quantity: '3' }],
    details: [
      { field: 'monsters.0', message: 'Deve ser um objeto.' },
      { field: 'monsters.1.monsterId', message: 'Campo obrigatório.' },
      { field: 'monsters.1.quantity', message: 'Campo obrigatório.' },
      { field: 'monsters.2.monsterId', message: 'ID do monstro inválido.' },
      { field: 'monsters.2.quantity', message: 'Deve ser um número inteiro.' },
    ],
  },
  {
    scenario: 'quantity fora da faixa ou com casas decimais',
    monsters: [
      { monsterId: goblinFixture.id, quantity: 0 },
      { monsterId: goblinFixture.id, quantity: 21 },
      { monsterId: goblinFixture.id, quantity: 1.5 },
    ],
    details: [
      { field: 'monsters.0.quantity', message: 'Deve ser no mínimo 1.' },
      { field: 'monsters.1.quantity', message: 'Deve ser no máximo 20.' },
      { field: 'monsters.2.quantity', message: 'Deve ser um número inteiro.' },
    ],
  },
];

describe('POST /api/v1/campaigns/:id/encounters — 400 VALIDATION_ERROR no corpo', () => {
  beforeEach(resetRepositoryMocks);

  it.each(invalidBodyScenarios)(
    'responde 400 com details para $scenario',
    async ({ body, details }) => {
      const response = await request(app).post(encountersUrl).send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details },
      });
      expect(findCampaignByIdMock).not.toHaveBeenCalled();
    },
  );

  it.each(invalidMonsterItemScenarios)(
    'responde 400 com details para $scenario',
    async ({ monsters, details }) => {
      const response = await request(app).post(encountersUrl).send({ name: 'Emboscada', monsters });

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual(details);
      expect(insertEncounterMock).not.toHaveBeenCalled();
    },
  );

  it('responde 400 quando a requisição não tem corpo', async () => {
    const response = await request(app).post(encountersUrl);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toHaveLength(2);
  });
});

describe('POST /api/v1/campaigns/:id/encounters — erros de :id, 404 e 500', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 400 só com o :id quando ele não é um UUID válido', async () => {
    const response = await request(app).post('/api/v1/campaigns/id-invalido/encounters').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'id', message: 'ID da campanha inválido.' },
    ]);
    expect(findCampaignByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Campanha não encontrada.' },
    });
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando um monsterId não pertence à campanha', async () => {
    findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture]);

    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Monstro não encontrado.' },
    });
    expect(findCampaignMonstersByIdsMock).toHaveBeenCalledWith(campaignIdFixture, [
      goblinFixture.id,
      wolfFixture.id,
    ]);
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    insertEncounterMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post(encountersUrl).send(ambushInput);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
