import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { updateMonsterById } from '../repositories/monster.repository.js';

vi.mock('../repositories/monster.repository.js', () => ({
  updateMonsterById: vi.fn(),
}));

const updateMonsterByIdMock = vi.mocked(updateMonsterById);
const monsterId = '5a2e7c90-1d4b-4e8f-9c3a-6b7d8e9f0a12';

const validPayload = {
  name: 'Goblin Chefe',
  ac: 17,
  maxHp: 21,
  speed: '9 m',
  initiativeBonus: 3,
  actions: [
    {
      name: 'Cimitarra',
      attackBonus: 5,
      damageFormula: '1d6+3',
      description: 'Ataque corpo a corpo.',
    },
  ],
};

beforeEach(() => {
  updateMonsterByIdMock.mockReset();
});

describe('PUT /api/v1/monsters/:id (sucesso)', () => {
  it('responde 200 com o molde atualizado quando id e payload são válidos', async () => {
    updateMonsterByIdMock.mockResolvedValue({
      id: monsterId,
      ...validPayload,
    });

    const response = await request(app)
      .put(`/api/v1/monsters/${monsterId}`)
      .send({
        ...validPayload,
        name: '  Goblin Chefe  ',
        speed: '  9 m  ',
        extraField: 'ignorado',
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: monsterId,
      ...validPayload,
    });
    expect(updateMonsterByIdMock).toHaveBeenCalledWith(monsterId, validPayload);
  });

  it('aceita lista de ações vazia e ações apenas com name', async () => {
    const minimalPayload = {
      name: 'Lobo',
      ac: 13,
      maxHp: 11,
      speed: '12 m',
      initiativeBonus: 2,
      actions: [],
    };
    updateMonsterByIdMock.mockResolvedValue({ id: monsterId, ...minimalPayload });

    const emptyActionsResponse = await request(app)
      .put(`/api/v1/monsters/${monsterId}`)
      .send(minimalPayload);

    expect(emptyActionsResponse.status).toBe(200);
    expect(emptyActionsResponse.body.actions).toEqual([]);

    const minimalActionPayload = {
      ...minimalPayload,
      actions: [{ name: 'Mordida' }],
    };
    updateMonsterByIdMock.mockResolvedValue({ id: monsterId, ...minimalActionPayload });

    const minimalActionResponse = await request(app)
      .put(`/api/v1/monsters/${monsterId}`)
      .send(minimalActionPayload);

    expect(minimalActionResponse.status).toBe(200);
    expect(minimalActionResponse.body.actions).toEqual([{ name: 'Mordida' }]);
  });
});

describe('PUT /api/v1/monsters/:id (erros 404 e 500)', () => {
  it('responde 404 NOT_FOUND quando o monstro não existe', async () => {
    updateMonsterByIdMock.mockResolvedValue(null);

    const response = await request(app).put(`/api/v1/monsters/${monsterId}`).send(validPayload);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Monstro não encontrado.' },
    });
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    updateMonsterByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).put(`/api/v1/monsters/${monsterId}`).send(validPayload);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});

describe('PUT /api/v1/monsters/:id (validação de id e campos obrigatórios)', () => {
  it('responde 400 VALIDATION_ERROR quando o id não é um UUID', async () => {
    const response = await request(app).put('/api/v1/monsters/invalido').send(validPayload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID do monstro inválido.' }],
      },
    });
    expect(updateMonsterByIdMock).not.toHaveBeenCalled();
  });

  it('responde 400 VALIDATION_ERROR quando todos os campos estão ausentes', async () => {
    const response = await request(app).put(`/api/v1/monsters/${monsterId}`).send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'ac', message: 'Campo obrigatório.' },
      { field: 'maxHp', message: 'Campo obrigatório.' },
      { field: 'speed', message: 'Campo obrigatório.' },
      { field: 'initiativeBonus', message: 'Campo obrigatório.' },
      { field: 'actions', message: 'Campo obrigatório.' },
    ]);
    expect(updateMonsterByIdMock).not.toHaveBeenCalled();
  });
});

describe('PUT /api/v1/monsters/:id (limites numéricos e de texto)', () => {
  it('responde 400 VALIDATION_ERROR para faixas inválidas de ac, maxHp e initiativeBonus', async () => {
    const response = await request(app)
      .put(`/api/v1/monsters/${monsterId}`)
      .send({
        ...validPayload,
        ac: 51,
        maxHp: 0,
        initiativeBonus: -11,
      });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'ac', message: 'Deve ser no máximo 50.' },
      { field: 'maxHp', message: 'Deve ser no mínimo 1.' },
      { field: 'initiativeBonus', message: 'Deve ser no mínimo -10.' },
    ]);
    expect(updateMonsterByIdMock).not.toHaveBeenCalled();
  });

  it('responde 400 VALIDATION_ERROR para name ou speed vazios ou acima do limite', async () => {
    const response = await request(app)
      .put(`/api/v1/monsters/${monsterId}`)
      .send({
        ...validPayload,
        name: '   ',
        speed: 'a'.repeat(51),
      });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'name', message: 'Campo obrigatório.' },
      { field: 'speed', message: 'Deve ter no máximo 50 caracteres.' },
    ]);
  });
});

describe('PUT /api/v1/monsters/:id (validação de ações)', () => {
  it('responde 400 VALIDATION_ERROR quando uma ação tem dados inválidos', async () => {
    const response = await request(app)
      .put(`/api/v1/monsters/${monsterId}`)
      .send({
        ...validPayload,
        actions: [
          {
            name: '',
            attackBonus: 2.5,
            damageFormula: 'invalido',
            description: 123,
          },
        ],
      });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'actions.0.name', message: 'Campo obrigatório.' },
      { field: 'actions.0.attackBonus', message: 'Deve ser um número inteiro.' },
      { field: 'actions.0.damageFormula', message: 'Deve seguir o padrão XdY+Z (ex.: 1d6+2).' },
      { field: 'actions.0.description', message: 'Deve ser um texto.' },
    ]);
    expect(updateMonsterByIdMock).not.toHaveBeenCalled();
  });
});
