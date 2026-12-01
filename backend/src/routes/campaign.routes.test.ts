import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import {
  deleteCampaignById,
  findAllCampaigns,
  findCampaignById,
} from '../repositories/campaign.repository.js';

// Ainda não há migrations (Etapa 4), então a rota é testada de ponta a ponta
// com o repositório simulado: routes → controller → service → middleware de erro.
vi.mock('../repositories/campaign.repository.js', () => ({
  findAllCampaigns: vi.fn(),
  findCampaignById: vi.fn(),
  deleteCampaignById: vi.fn(),
}));

const findAllCampaignsMock = vi.mocked(findAllCampaigns);
const findCampaignByIdMock = vi.mocked(findCampaignById);
const deleteCampaignByIdMock = vi.mocked(deleteCampaignById);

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
