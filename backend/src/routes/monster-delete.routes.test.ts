import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import {
  findCampaignDetailsById,
  type CampaignDetails,
} from '../repositories/campaign.repository.js';
import { deleteMonsterById, findMonsterById } from '../repositories/monster.repository.js';
import { campaignDetailsFixture } from '../test-fixtures/campaign-details.fixture.js';

// Ainda não há migrations (Etapa 4), então a rota é testada de ponta a ponta com o
// repositório simulado: routes → controller → service → middleware de erro.
vi.mock('../repositories/monster.repository.js', () => ({
  findMonsterById: vi.fn(),
  deleteMonsterById: vi.fn(),
}));

vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignDetailsById: vi.fn(),
}));

const findMonsterByIdMock = vi.mocked(findMonsterById);
const deleteMonsterByIdMock = vi.mocked(deleteMonsterById);
const findCampaignDetailsByIdMock = vi.mocked(findCampaignDetailsById);
const monsterId = campaignDetailsFixture.monsters[0].id;
const campaignId = campaignDetailsFixture.id;

function createCampaignState(): CampaignDetails {
  return structuredClone(campaignDetailsFixture);
}

beforeEach(() => {
  findMonsterByIdMock.mockReset();
  deleteMonsterByIdMock.mockReset();
  findCampaignDetailsByIdMock.mockReset();
});

describe('DELETE /api/v1/monsters/:id (sucesso e preservação em encontros)', () => {
  it('responde 204 No Content com corpo vazio ao excluir molde existente', async () => {
    findMonsterByIdMock.mockResolvedValue({ id: monsterId });
    deleteMonsterByIdMock.mockResolvedValue();

    const response = await request(app).delete(`/api/v1/monsters/${monsterId}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(findMonsterByIdMock).toHaveBeenCalledWith(monsterId);
    expect(deleteMonsterByIdMock).toHaveBeenCalledWith(monsterId);
  });

  it('mantém instâncias em encontros com templateId: null após exclusão do molde', async () => {
    const state = createCampaignState();
    findMonsterByIdMock.mockImplementation(async (id) =>
      state.monsters.some((monster) => monster.id === id) ? { id } : null,
    );
    deleteMonsterByIdMock.mockImplementation(async (id) => {
      state.monsters = state.monsters.filter((monster) => monster.id !== id);
      state.encounters = state.encounters.map((encounter) => ({
        ...encounter,
        combatants: encounter.combatants.map((combatant) =>
          combatant.templateId === id ? { ...combatant, templateId: null } : combatant,
        ),
      }));
    });
    findCampaignDetailsByIdMock.mockImplementation(async (id) => (state.id === id ? state : null));

    const deleteResponse = await request(app).delete(`/api/v1/monsters/${monsterId}`);
    const detailsResponse = await request(app).get(`/api/v1/campaigns/${campaignId}`);

    expect(deleteResponse.status).toBe(204);
    expect(detailsResponse.status).toBe(200);
    expect(detailsResponse.body.monsters).toEqual([]);
    expect(detailsResponse.body.encounters[0].combatants[0]).toMatchObject({
      name: 'Goblin 1',
      type: 'monster',
      templateId: null,
      maxHp: 7,
      currentHp: 7,
    });
  });
});

describe('DELETE /api/v1/monsters/:id (erros 400, 404 e 500)', () => {
  it('responde 400 VALIDATION_ERROR quando :id não é um UUID válido', async () => {
    const response = await request(app).delete('/api/v1/monsters/id-invalido');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID do monstro inválido.' }],
      },
    });
    expect(findMonsterByIdMock).not.toHaveBeenCalled();
    expect(deleteMonsterByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando o monstro não existe', async () => {
    findMonsterByIdMock.mockResolvedValue(null);

    const response = await request(app).delete(`/api/v1/monsters/${monsterId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Monstro não encontrado.' },
    });
    expect(deleteMonsterByIdMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    findMonsterByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).delete(`/api/v1/monsters/${monsterId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
