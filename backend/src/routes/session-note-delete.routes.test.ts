import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { deleteSessionNoteById } from '../repositories/session-note.repository.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/session-note.repository.js', () => ({
  deleteSessionNoteById: vi.fn(),
}));

const deleteSessionNoteByIdMock = vi.mocked(deleteSessionNoteById);
const noteId = '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01';

beforeEach(() => {
  deleteSessionNoteByIdMock.mockReset();
});

describe('DELETE /api/v1/notes/:id (sucesso e nota inexistente)', () => {
  it('responde 204 sem corpo quando a nota existe', async () => {
    deleteSessionNoteByIdMock.mockResolvedValue(true);

    const response = await request(app).delete(`/api/v1/notes/${noteId}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(deleteSessionNoteByIdMock).toHaveBeenCalledWith(noteId);
  });

  it('responde 404 NOT_FOUND quando a nota não existe', async () => {
    deleteSessionNoteByIdMock.mockResolvedValue(false);

    const response = await request(app).delete(`/api/v1/notes/${noteId}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Nota de sessão não encontrada.' },
    });
  });
});

describe('DELETE /api/v1/notes/:id (id inválido e erro inesperado)', () => {
  it('responde 400 VALIDATION_ERROR quando o id não é um UUID', async () => {
    const response = await request(app).delete('/api/v1/notes/abc');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID da nota inválido.' }],
      },
    });
    expect(deleteSessionNoteByIdMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    deleteSessionNoteByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).delete(`/api/v1/notes/${noteId}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
