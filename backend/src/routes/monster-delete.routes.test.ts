import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { deleteMonsterById, findMonsterById } from '../repositories/monster.repository.js';
import { campaignDetailsFixture } from '../test-fixtures/campaign-details.fixture.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/monster.repository.js', () => ({
  findMonsterById: vi.fn(),
  deleteMonsterById: vi.fn(),
}));

const findMonsterByIdMock = vi.mocked(findMonsterById);
const deleteMonsterByIdMock = vi.mocked(deleteMonsterById);
const monsterId = campaignDetailsFixture.monsters[0].id;

beforeEach(() => {
  findMonsterByIdMock.mockReset();
  deleteMonsterByIdMock.mockReset();
});

describe('DELETE /api/v1/monsters/:id (sucesso)', () => {
  it('responde 204 No Content com corpo vazio ao excluir molde existente', async () => {
    findMonsterByIdMock.mockResolvedValue({ id: monsterId });
    deleteMonsterByIdMock.mockResolvedValue();

    const response = await request(app).delete(`/api/v1/monsters/${monsterId}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(findMonsterByIdMock).toHaveBeenCalledWith(monsterId);
    expect(deleteMonsterByIdMock).toHaveBeenCalledWith(monsterId);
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
