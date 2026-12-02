import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findCampaignById, deleteCampaignById } from '../repositories/campaign.repository.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
  deleteCampaignById: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const deleteCampaignByIdMock = vi.mocked(deleteCampaignById);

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
