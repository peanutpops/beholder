import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import {
  findEncounterCombatantTypes,
  findOtherActiveEncounter,
  syncEncounter,
} from '../repositories/encounter.repository.js';
import { campaignDetailsFixture } from '../test-fixtures/campaign-details.fixture.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/encounter.repository.js', () => ({
  findEncounterCombatantTypes: vi.fn(),
  findOtherActiveEncounter: vi.fn(),
  syncEncounter: vi.fn(),
}));

const findEncounterCombatantTypesMock = vi.mocked(findEncounterCombatantTypes);
const findOtherActiveEncounterMock = vi.mocked(findOtherActiveEncounter);
const syncEncounterMock = vi.mocked(syncEncounter);

// Encontro do fixture: Goblin 1 (monstro) e Tharivol (PJ).
const [savedEncounter] = campaignDetailsFixture.encounters;
const [goblin, tharivol] = savedEncounter.combatants;
const encounterUrl = `/api/v1/encounters/${savedEncounter.id}`;
const newPc = { type: 'pc', name: 'Thorin', initiative: 18 };
const encounterBody = {
  name: 'Emboscada',
  round: 2,
  turnIndex: 1,
  isActive: true,
  combatants: [{ ...goblin, currentHp: 3 }, tharivol, newPc],
};

function resetRepositoryMocks(): void {
  vi.resetAllMocks();
  findEncounterCombatantTypesMock.mockResolvedValue({
    campaignId: campaignDetailsFixture.id,
    combatants: [
      { id: goblin.id, type: 'monster' },
      { id: tharivol.id, type: 'pc' },
    ],
  });
  findOtherActiveEncounterMock.mockResolvedValue(null);
}

describe('PUT /api/v1/encounters/:id (sucesso)', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 200 com o encontro sincronizado e ignora o templateId enviado', async () => {
    syncEncounterMock.mockResolvedValue({ ...savedEncounter, round: 2, isActive: true });

    const response = await request(app)
      .put(encounterUrl)
      .send({ ...encounterBody, combatants: [{ ...goblin, templateId: tharivol.id }, newPc] });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: savedEncounter.id, round: 2, isActive: true });
    const [, syncInput] = syncEncounterMock.mock.calls[0];
    expect(syncInput.combatants[0]).not.toHaveProperty('templateId');
    // PJ novo chega sem `id` e com as estatísticas opcionais em null (o banco gera o UUID).
    expect(syncInput.combatants[1]).not.toHaveProperty('id');
    expect(syncInput.combatants[1]).toMatchObject({ ac: null, maxHp: null });
  });
});

describe('PUT /api/v1/encounters/:id (400)', () => {
  beforeEach(resetRepositoryMocks);

  it('recusa monstro sem id (monstros só nascem pelos POST)', async () => {
    const monsterWithoutId = { ...goblin, id: undefined };

    const response = await request(app)
      .put(encounterUrl)
      .send({ ...encounterBody, turnIndex: 0, combatants: [monsterWithoutId] });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'combatants.0.id', message: 'Campo obrigatório.' },
    ]);
    expect(syncEncounterMock).not.toHaveBeenCalled();
  });

  it('recusa monstro com id que não é de uma instância do encontro', async () => {
    const strangerMonster = { ...goblin, id: campaignDetailsFixture.id };

    const response = await request(app)
      .put(encounterUrl)
      .send({ ...encounterBody, turnIndex: 0, combatants: [strangerMonster] });

    expect(response.status).toBe(400);
    expect(response.body.error).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos.',
      details: [{ field: 'combatants.0.id', message: 'Combatente não encontrado neste encontro.' }],
    });
    expect(syncEncounterMock).not.toHaveBeenCalled();
  });

  it('recusa turnIndex fora da lista de combatentes', async () => {
    const response = await request(app)
      .put(encounterUrl)
      .send({ ...encounterBody, turnIndex: 3 });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'turnIndex', message: 'Deve ser menor que o número de combatentes.' },
    ]);
  });

  it('recusa :id que não é UUID', async () => {
    const response = await request(app).put('/api/v1/encounters/id-invalido').send(encounterBody);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'id', message: 'ID do encontro inválido.' },
    ]);
  });
});

describe('PUT /api/v1/encounters/:id (404, 409 e 500)', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 404 NOT_FOUND quando o encontro não existe', async () => {
    findEncounterCombatantTypesMock.mockResolvedValue(null);

    const response = await request(app).put(encounterUrl).send(encounterBody);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Encontro não encontrado.' });
  });

  it('responde 409 ACTIVE_ENCOUNTER_CONFLICT quando outro encontro está ativo', async () => {
    findOtherActiveEncounterMock.mockResolvedValue({ id: campaignDetailsFixture.id });

    const response = await request(app).put(encounterUrl).send(encounterBody);

    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'ACTIVE_ENCOUNTER_CONFLICT',
      message: 'Já existe um encontro ativo nesta campanha.',
    });
    expect(syncEncounterMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR quando o banco falha', async () => {
    syncEncounterMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).put(encounterUrl).send(encounterBody);

    expect(response.status).toBe(500);
    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Erro interno do servidor.',
    });
  });
});
