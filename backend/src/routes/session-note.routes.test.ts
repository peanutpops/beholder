import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import {
  deleteSessionNoteById,
  updateSessionNoteById,
} from '../repositories/session-note.repository.js';

// Ainda não há migrations (Etapa 4), então a rota é testada de ponta a ponta com o
// repositório simulado: routes → controller → service → middleware de erro.
vi.mock('../repositories/session-note.repository.js', () => ({
  deleteSessionNoteById: vi.fn(),
  updateSessionNoteById: vi.fn(),
}));

const deleteSessionNoteByIdMock = vi.mocked(deleteSessionNoteById);
const updateSessionNoteByIdMock = vi.mocked(updateSessionNoteById);
const noteId = '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01';

beforeEach(() => {
  deleteSessionNoteByIdMock.mockReset();
  updateSessionNoteByIdMock.mockReset();
});

describe('PUT /api/v1/notes/:id (sucesso)', () => {
  it('responde 200 com a nota atualizada quando id e payload são válidos', async () => {
    const createdAt = new Date('2026-10-01T20:00:00.000Z');
    updateSessionNoteByIdMock.mockResolvedValue({
      id: noteId,
      title: 'Sessão 4 — A Torre',
      content: 'O grupo encontrou a entrada secreta.',
      createdAt,
    });

    const response = await request(app).put(`/api/v1/notes/${noteId}`).send({
      title: '  Sessão 4 — A Torre  ',
      content: 'O grupo encontrou a entrada secreta.',
      extraField: 'ignorado',
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: noteId,
      title: 'Sessão 4 — A Torre',
      content: 'O grupo encontrou a entrada secreta.',
      createdAt: createdAt.toISOString(),
    });
    expect(updateSessionNoteByIdMock).toHaveBeenCalledWith(noteId, {
      title: 'Sessão 4 — A Torre',
      content: 'O grupo encontrou a entrada secreta.',
    });
  });

  it('aceita content vazio quando enviado como string', async () => {
    const createdAt = new Date('2026-10-01T20:00:00.000Z');
    updateSessionNoteByIdMock.mockResolvedValue({
      id: noteId,
      title: 'Sessão 4',
      content: '',
      createdAt,
    });

    const response = await request(app).put(`/api/v1/notes/${noteId}`).send({
      title: 'Sessão 4',
      content: '',
    });

    expect(response.status).toBe(200);
    expect(response.body.content).toBe('');
  });
});

describe('PUT /api/v1/notes/:id (erros 404 e 500)', () => {
  it('responde 404 NOT_FOUND quando a nota não existe', async () => {
    updateSessionNoteByIdMock.mockResolvedValue(null);

    const response = await request(app).put(`/api/v1/notes/${noteId}`).send({
      title: 'Sessão 4',
      content: 'Conteúdo atualizado.',
    });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Nota de sessão não encontrada.' },
    });
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    updateSessionNoteByIdMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app)
      .put(`/api/v1/notes/${noteId}`)
      .send({ title: 'Título', content: 'Conteúdo' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});

describe('PUT /api/v1/notes/:id (validação de id e campos obrigatórios)', () => {
  it('responde 400 VALIDATION_ERROR quando o id não é um UUID', async () => {
    const response = await request(app).put('/api/v1/notes/abc').send({
      title: 'Sessão 4',
      content: 'Conteúdo',
    });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: expect.any(String) }],
      },
    });
    expect(updateSessionNoteByIdMock).not.toHaveBeenCalled();
  });

  it('responde 400 VALIDATION_ERROR quando title e content estão ausentes', async () => {
    const response = await request(app).put(`/api/v1/notes/${noteId}`).send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [
          { field: 'title', message: 'Campo obrigatório.' },
          { field: 'content', message: 'Campo obrigatório.' },
        ],
      },
    });
    expect(updateSessionNoteByIdMock).not.toHaveBeenCalled();
  });
});

describe('PUT /api/v1/notes/:id (limites e tipos de title e content)', () => {
  it('responde 400 VALIDATION_ERROR quando title tem apenas espaços ou excede 150 caracteres', async () => {
    const blankTitleResponse = await request(app)
      .put(`/api/v1/notes/${noteId}`)
      .send({ title: '   ', content: 'Texto' });

    expect(blankTitleResponse.status).toBe(400);
    expect(blankTitleResponse.body.error.details).toEqual([
      { field: 'title', message: 'Campo obrigatório.' },
    ]);

    const longTitleResponse = await request(app)
      .put(`/api/v1/notes/${noteId}`)
      .send({ title: 'a'.repeat(151), content: 'Texto' });

    expect(longTitleResponse.status).toBe(400);
    expect(longTitleResponse.body.error.details).toEqual([
      { field: 'title', message: 'Deve ter no máximo 150 caracteres.' },
    ]);
  });

  it('responde 400 VALIDATION_ERROR quando content excede 10.000 caracteres ou tem tipo inválido', async () => {
    const longContentResponse = await request(app)
      .put(`/api/v1/notes/${noteId}`)
      .send({ title: 'Título', content: 'a'.repeat(10001) });

    expect(longContentResponse.status).toBe(400);
    expect(longContentResponse.body.error.details).toEqual([
      { field: 'content', message: 'Deve ter no máximo 10000 caracteres.' },
    ]);

    const invalidTypeResponse = await request(app)
      .put(`/api/v1/notes/${noteId}`)
      .send({ title: 'Título', content: 123 });

    expect(invalidTypeResponse.status).toBe(400);
    expect(invalidTypeResponse.body.error.details).toEqual([
      { field: 'content', message: 'Deve ser um texto.' },
    ]);
  });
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
        details: [{ field: 'id', message: expect.any(String) }],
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
