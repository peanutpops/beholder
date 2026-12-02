import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findAllCampaigns } from '../repositories/campaign.repository.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/campaign.repository.js', () => ({
  findAllCampaigns: vi.fn(),
}));

const findAllCampaignsMock = vi.mocked(findAllCampaigns);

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
