import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import { insertMonster } from '../repositories/monster.repository.js';
import {
  campaignIdFixture,
  goblinFixture,
  goblinInputFixture,
} from '../test-fixtures/monster.fixture.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
}));

vi.mock('../repositories/monster.repository.js', () => ({
  insertMonster: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const insertMonsterMock = vi.mocked(insertMonster);

const monstersUrl = `/api/v1/campaigns/${campaignIdFixture}/monsters`;

function resetRepositoryMocks(): void {
  findCampaignByIdMock.mockReset();
  insertMonsterMock.mockReset();
  findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
  insertMonsterMock.mockImplementation(async (_campaignId, monsterInput) => ({
    id: goblinFixture.id,
    ...monsterInput,
  }));
}

describe('POST /api/v1/campaigns/:id/monsters — sucesso', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 201 com id e os campos do molde', async () => {
    const response = await request(app).post(monstersUrl).send(goblinInputFixture);

    expect(response.status).toBe(201);
    expect(response.body).toEqual(goblinFixture);
    expect(insertMonsterMock).toHaveBeenCalledWith(campaignIdFixture, goblinInputFixture);
  });

  it('aceita lista de ações vazia e ação só com name', async () => {
    const emptyActions = await request(app)
      .post(monstersUrl)
      .send({ ...goblinInputFixture, actions: [] });
    const nameOnlyAction = await request(app)
      .post(monstersUrl)
      .send({ ...goblinInputFixture, actions: [{ name: 'Esquiva Ágil' }] });

    expect(emptyActions.status).toBe(201);
    expect(nameOnlyAction.status).toBe(201);
    expect(nameOnlyAction.body.actions).toEqual([{ name: 'Esquiva Ágil' }]);
  });

  it('aceita os limites das faixas numéricas e de tamanho', async () => {
    const response = await request(app)
      .post(monstersUrl)
      .send({
        ...goblinInputFixture,
        name: 'a'.repeat(100),
        ac: 50,
        maxHp: 1,
        speed: 's'.repeat(50),
        initiativeBonus: -10,
      });
    const upperLimits = await request(app)
      .post(monstersUrl)
      .send({
        ...goblinInputFixture,
        maxHp: 10000,
        actions: [{ name: 'Golpe', attackBonus: 30, description: 'd'.repeat(1000) }],
      });

    expect(response.status).toBe(201);
    expect(upperLimits.status).toBe(201);
  });
});

describe('POST /api/v1/campaigns/:id/monsters — normalização e fórmulas aceitas', () => {
  beforeEach(resetRepositoryMocks);

  it.each(['1d6', '1d6+2', '2d8-1', '10d10+10', ' 1d6+2 '])(
    'aceita a fórmula de dano %s',
    async (damageFormula) => {
      const response = await request(app)
        .post(monstersUrl)
        .send({ ...goblinInputFixture, actions: [{ name: 'Golpe', damageFormula }] });

      expect(response.status).toBe(201);
    },
  );

  it('remove espaços das pontas e descarta campos fora do contrato antes de gravar', async () => {
    await request(app)
      .post(monstersUrl)
      .send({
        ...goblinInputFixture,
        name: '  Goblin  ',
        id: 'escolhido-pelo-cliente',
        actions: [{ name: ' Cimitarra ', extra: true }],
      });

    expect(insertMonsterMock).toHaveBeenCalledWith(campaignIdFixture, {
      ...goblinInputFixture,
      actions: [{ name: 'Cimitarra' }],
    });
  });
});

const invalidBodyScenarios = [
  {
    scenario: 'campos ausentes',
    body: {},
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'ac', message: 'Campo obrigatório.' },
      { field: 'maxHp', message: 'Campo obrigatório.' },
      { field: 'speed', message: 'Campo obrigatório.' },
      { field: 'initiativeBonus', message: 'Campo obrigatório.' },
      { field: 'actions', message: 'Campo obrigatório.' },
    ],
  },
  {
    scenario: 'tipos errados',
    body: { name: 42, ac: '15', maxHp: 7.5, speed: null, initiativeBonus: true, actions: {} },
    details: [
      { field: 'name', message: 'Deve ser um texto.' },
      { field: 'ac', message: 'Deve ser um número inteiro.' },
      { field: 'maxHp', message: 'Deve ser um número inteiro.' },
      { field: 'speed', message: 'Deve ser um texto.' },
      { field: 'initiativeBonus', message: 'Deve ser um número inteiro.' },
      { field: 'actions', message: 'Deve ser uma lista.' },
    ],
  },
  {
    scenario: 'valores abaixo das faixas',
    body: { ...goblinInputFixture, name: '   ', ac: -1, maxHp: 0, speed: '', initiativeBonus: -11 },
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'ac', message: 'Deve ser no mínimo 0.' },
      { field: 'maxHp', message: 'Deve ser no mínimo 1.' },
      { field: 'speed', message: 'Campo obrigatório.' },
      { field: 'initiativeBonus', message: 'Deve ser no mínimo -10.' },
    ],
  },
  {
    scenario: 'valores acima das faixas',
    body: {
      ...goblinInputFixture,
      name: 'a'.repeat(101),
      ac: 51,
      maxHp: 10001,
      speed: 's'.repeat(51),
      initiativeBonus: 21,
      actions: [
        { name: 'Golpe', attackBonus: 31, description: 'd'.repeat(1001) },
        { name: 'Mordida', attackBonus: -11 },
      ],
    },
    details: [
      { field: 'name', message: 'Deve ter no máximo 100 caracteres.' },
      { field: 'ac', message: 'Deve ser no máximo 50.' },
      { field: 'maxHp', message: 'Deve ser no máximo 10000.' },
      { field: 'speed', message: 'Deve ter no máximo 50 caracteres.' },
      { field: 'initiativeBonus', message: 'Deve ser no máximo 20.' },
      { field: 'actions.0.attackBonus', message: 'Deve ser no máximo 30.' },
      { field: 'actions.0.description', message: 'Deve ter no máximo 1000 caracteres.' },
      { field: 'actions.1.attackBonus', message: 'Deve ser no mínimo -10.' },
    ],
  },
  {
    scenario: 'ações inválidas',
    body: {
      ...goblinInputFixture,
      actions: [
        'Cimitarra',
        { attackBonus: 4.5, description: 7 },
        { name: 'a'.repeat(101), damageFormula: 8 },
      ],
    },
    details: [
      { field: 'actions.0', message: 'Deve ser um objeto.' },
      { field: 'actions.1.name', message: 'Campo obrigatório.' },
      { field: 'actions.1.attackBonus', message: 'Deve ser um número inteiro.' },
      { field: 'actions.1.description', message: 'Deve ser um texto.' },
      { field: 'actions.2.name', message: 'Deve ter no máximo 100 caracteres.' },
      { field: 'actions.2.damageFormula', message: 'Deve ser um texto.' },
    ],
  },
];

describe('POST /api/v1/campaigns/:id/monsters — 400 VALIDATION_ERROR no corpo', () => {
  beforeEach(resetRepositoryMocks);

  it.each(invalidBodyScenarios)(
    'responde 400 com details para $scenario',
    async ({ body, details }) => {
      const response = await request(app).post(monstersUrl).send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details },
      });
      expect(insertMonsterMock).not.toHaveBeenCalled();
    },
  );

  it.each(['1d6+', 'd6', '1d', '0d6', '1d0', '1d6 + 2', '1D6+2', 'abc', ''])(
    'responde 400 para a fórmula de dano inválida "%s"',
    async (damageFormula) => {
      const response = await request(app)
        .post(monstersUrl)
        .send({ ...goblinInputFixture, actions: [{ name: 'Cimitarra', damageFormula }] });

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual([
        { field: 'actions.0.damageFormula', message: 'Deve seguir o padrão XdY+Z (ex.: 1d6+2).' },
      ]);
      expect(insertMonsterMock).not.toHaveBeenCalled();
    },
  );

  it('responde 400 quando a requisição não tem corpo', async () => {
    const response = await request(app).post(monstersUrl);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toHaveLength(6);
  });
});

describe('POST /api/v1/campaigns/:id/monsters — erros de :id, 404 e 500', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 400 VALIDATION_ERROR quando :id não é um UUID válido', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns/id-invalido/monsters')
      .send(goblinInputFixture);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID da campanha inválido.' }],
      },
    });
    expect(findCampaignByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    const response = await request(app).post(monstersUrl).send(goblinInputFixture);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Campanha não encontrada.' },
    });
    expect(insertMonsterMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    insertMonsterMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post(monstersUrl).send(goblinInputFixture);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
