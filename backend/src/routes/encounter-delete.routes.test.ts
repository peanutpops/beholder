import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { deleteEncounterById, findEncounterById } from '../repositories/encounter.repository.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/encounter.repository.js', () => ({
  findEncounterById: vi.fn(),
  deleteEncounterById: vi.fn(),
}));

const findEncounterByIdMock = vi.mocked(findEncounterById);
const deleteEncounterByIdMock = vi.mocked(deleteEncounterById);
const encounterId = '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60';

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DELETE /api/v1/encounters/:id (sucesso)', () => {
  it('responde 204 No Content com corpo vazio ao excluir encontro existente', async () => {
    findEncounterByIdMock.mockResolvedValue({ id: encounterId });
    deleteEncounterByIdMock.mockResolvedValue();

    const response = await request(app).delete(`/api/v1/encounters/${encounterId}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(deleteEncounterByIdMock).toHaveBeenCalledWith(encounterId);
  });
});

describe('DELETE /api/v1/encounters/:id (erros 400, 404 e 500)', () => {
  it('responde 400 VALIDATION_ERROR quando :id não é um UUID válido', async () => {
    const response = await request(app).delete('/api/v1/encounters/id-invalido');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID do encontro inválido.' }],
      },
    });
    expect(findEncounterByIdMock).not.toHaveBeenCalled();
    expect(deleteEncounterByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND quando o encontro não existe', async () => {
    findEncounterByIdMock.mockResolvedValue(null);

    const response = await request(app).delete(`/api/v1/encounters/${encounterId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Encontro não encontrado.' },
    });
    expect(deleteEncounterByIdMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    findEncounterByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).delete(`/api/v1/encounters/${encounterId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
