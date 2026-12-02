import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { insertCampaign } from '../repositories/campaign.repository.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/campaign.repository.js', () => ({
  insertCampaign: vi.fn(),
}));

const insertCampaignMock = vi.mocked(insertCampaign);

const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

describe('POST /api/v1/campaigns — sucesso', () => {
  beforeEach(() => {
    insertCampaignMock.mockReset();
    insertCampaignMock.mockImplementation(async (campaignInput) => ({
      id: campaignId,
      ...campaignInput,
    }));
  });

  it('responde 201 com id, name e system', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns')
      .send({ name: 'A Maldição de Strahd', system: 'D&D 5e' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: campaignId,
      name: 'A Maldição de Strahd',
      system: 'D&D 5e',
    });
  });

  it('aceita os tamanhos máximos (100 no name, 50 no system)', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns')
      .send({ name: 'a'.repeat(100), system: 's'.repeat(50) });

    expect(response.status).toBe(201);
  });

  it('remove os espaços das pontas antes de gravar', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns')
      .send({ name: '  Tormenta  ', system: ' Tormenta20 ' });

    expect(response.status).toBe(201);
    expect(insertCampaignMock).toHaveBeenCalledWith({ name: 'Tormenta', system: 'Tormenta20' });
  });

  it('descarta campos fora do contrato antes de gravar', async () => {
    await request(app)
      .post('/api/v1/campaigns')
      .send({ name: 'Tormenta', system: 'Tormenta20', id: 'escolhido-pelo-cliente' });

    expect(insertCampaignMock).toHaveBeenCalledWith({ name: 'Tormenta', system: 'Tormenta20' });
  });
});

const invalidBodyScenarios = [
  {
    scenario: 'campos ausentes',
    body: {},
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'system', message: 'Campo obrigatório.' },
    ],
  },
  {
    scenario: 'textos vazios',
    body: { name: '', system: '' },
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'system', message: 'Campo obrigatório.' },
    ],
  },
  {
    scenario: 'textos só com espaços',
    body: { name: '   ', system: '\t ' },
    details: [
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'system', message: 'Campo obrigatório.' },
    ],
  },
  {
    scenario: 'textos acima do limite',
    body: { name: 'a'.repeat(101), system: 's'.repeat(51) },
    details: [
      { field: 'name', message: 'Deve ter no máximo 100 caracteres.' },
      { field: 'system', message: 'Deve ter no máximo 50 caracteres.' },
    ],
  },
  {
    scenario: 'tipos errados',
    body: { name: 42, system: null },
    details: [
      { field: 'name', message: 'Deve ser um texto.' },
      { field: 'system', message: 'Deve ser um texto.' },
    ],
  },
];

describe('POST /api/v1/campaigns — 400 VALIDATION_ERROR', () => {
  beforeEach(() => {
    insertCampaignMock.mockReset();
  });

  it.each(invalidBodyScenarios)(
    'responde 400 com details para $scenario',
    async ({ body, details }) => {
      const response = await request(app).post('/api/v1/campaigns').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details },
      });
      expect(insertCampaignMock).not.toHaveBeenCalled();
    },
  );

  it('responde 400 quando a requisição não tem corpo', async () => {
    const response = await request(app).post('/api/v1/campaigns');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toHaveLength(2);
  });

  it('responde 400 quando o corpo não é um JSON válido', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns')
      .set('Content-Type', 'application/json')
      .send('{"name": "Tormenta",');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Corpo da requisição não é um JSON válido.' },
    });
  });

  it('responde 400 quando o corpo passa de 100 kB', async () => {
    const response = await request(app)
      .post('/api/v1/campaigns')
      .send({ name: 'a'.repeat(101 * 1024), system: 'D&D 5e' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Corpo da requisição excede o tamanho máximo de 100 kB.',
      },
    });
    expect(insertCampaignMock).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/campaigns — erro inesperado', () => {
  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    insertCampaignMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app)
      .post('/api/v1/campaigns')
      .send({ name: 'Tormenta', system: 'Tormenta20' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
