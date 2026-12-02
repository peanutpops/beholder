import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import {
  deleteCampaignById,
  findAllCampaigns,
  findCampaignById,
  insertCampaign,
} from '../repositories/campaign.repository.js';

// Ainda não há migrations (Etapa 4), então a rota é testada de ponta a ponta
// com o repositório simulado: routes → controller → service → middleware de erro.
vi.mock('../repositories/campaign.repository.js', () => ({
  findAllCampaigns: vi.fn(),
  findCampaignById: vi.fn(),
  deleteCampaignById: vi.fn(),
  insertCampaign: vi.fn(),
}));

const findAllCampaignsMock = vi.mocked(findAllCampaigns);
const findCampaignByIdMock = vi.mocked(findCampaignById);
const deleteCampaignByIdMock = vi.mocked(deleteCampaignById);
const insertCampaignMock = vi.mocked(insertCampaign);

const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

describe('GET /api/v1/campaigns', () => {
  beforeEach(() => {
    findAllCampaignsMock.mockReset();
  });

  it('responde 200 com a lista de campanhas', async () => {
    findAllCampaignsMock.mockResolvedValue([
      {
        id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40',
        name: 'A Maldição de Strahd',
        system: 'D&D 5e',
        updatedAt: new Date('2026-11-30T20:00:00.000Z'),
      },
    ]);

    const response = await request(app).get('/api/v1/campaigns');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40',
        name: 'A Maldição de Strahd',
        system: 'D&D 5e',
        updatedAt: '2026-11-30T20:00:00.000Z',
      },
    ]);
  });

  it('responde 200 com lista vazia quando não há campanhas', async () => {
    findAllCampaignsMock.mockResolvedValue([]);

    const response = await request(app).get('/api/v1/campaigns');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    findAllCampaignsMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/api/v1/campaigns');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});

describe('DELETE /api/v1/campaigns/:id', () => {
  const validCampaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

  beforeEach(() => {
    findCampaignByIdMock.mockReset();
    deleteCampaignByIdMock.mockReset();
  });

  it('responde 204 No Content com corpo vazio ao excluir campanha existente', async () => {
    findCampaignByIdMock.mockResolvedValue({ id: validCampaignId });
    deleteCampaignByIdMock.mockResolvedValue();

    const response = await request(app).delete(`/api/v1/campaigns/${validCampaignId}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(findCampaignByIdMock).toHaveBeenCalledWith(validCampaignId);
    expect(deleteCampaignByIdMock).toHaveBeenCalledWith(validCampaignId);
  });

  it('responde 400 VALIDATION_ERROR quando :id não é um UUID válido', async () => {
    const response = await request(app).delete('/api/v1/campaigns/id-invalido');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID da campanha inválido.' }],
      },
    });
    expect(findCampaignByIdMock).not.toHaveBeenCalled();
    expect(deleteCampaignByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    const response = await request(app).delete(`/api/v1/campaigns/${validCampaignId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Campanha não encontrada.',
      },
    });
    expect(deleteCampaignByIdMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    findCampaignByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).delete(`/api/v1/campaigns/${validCampaignId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});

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
