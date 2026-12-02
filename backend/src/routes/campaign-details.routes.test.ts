import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findCampaignDetailsById } from '../repositories/campaign.repository.js';
import { campaignDetailsFixture } from '../test-fixtures/campaign-details.fixture.js';

// Arquivo separado de campaign.routes.test.ts, que já está no limite de 300 linhas do ESLint.
// Ainda não há migrations (Etapa 4), então a rota é testada de ponta a ponta com o
// repositório simulado: routes → controller → service → middleware de erro.
vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignDetailsById: vi.fn(),
}));

const findCampaignDetailsByIdMock = vi.mocked(findCampaignDetailsById);
const campaignId = campaignDetailsFixture.id;

beforeEach(() => {
  findCampaignDetailsByIdMock.mockReset();
});

describe('GET /api/v1/campaigns/:id — sucesso', () => {
  it('responde 200 com a árvore completa da campanha', async () => {
    findCampaignDetailsByIdMock.mockResolvedValue(campaignDetailsFixture);

    const response = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(response.status).toBe(200);
    // Datas chegam ao cliente como texto ISO 8601; o resto da árvore sai igual ao repositório.
    expect(response.body).toEqual(JSON.parse(JSON.stringify(campaignDetailsFixture)));
    expect(response.body.notes[0].createdAt).toBe('2026-11-30T20:00:00.000Z');
    expect(findCampaignDetailsByIdMock).toHaveBeenCalledWith(campaignId);
  });

  it('responde 200 com listas vazias para uma campanha recém-criada', async () => {
    findCampaignDetailsByIdMock.mockResolvedValue({
      id: campaignId,
      name: 'Tormenta',
      system: 'Tormenta20',
      notes: [],
      monsters: [],
      encounters: [],
    });

    const response = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: campaignId,
      name: 'Tormenta',
      system: 'Tormenta20',
      notes: [],
      monsters: [],
      encounters: [],
    });
  });

  it('mantém os combatentes na ordem devolvida pelo repositório (ordem de position)', async () => {
    findCampaignDetailsByIdMock.mockResolvedValue(campaignDetailsFixture);

    const response = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    const combatantNames = response.body.encounters[0].combatants.map(
      (combatant: { name: string }) => combatant.name,
    );
    expect(combatantNames).toEqual(['Goblin 1', 'Tharivol']);
  });
});

describe('GET /api/v1/campaigns/:id — erros', () => {
  it('responde 400 VALIDATION_ERROR quando :id não é um UUID válido', async () => {
    const response = await request(app).get('/api/v1/campaigns/id-invalido');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID da campanha inválido.' }],
      },
    });
    expect(findCampaignDetailsByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando a campanha não existe', async () => {
    findCampaignDetailsByIdMock.mockResolvedValue(null);

    const response = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Campanha não encontrada.' },
    });
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    findCampaignDetailsByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
