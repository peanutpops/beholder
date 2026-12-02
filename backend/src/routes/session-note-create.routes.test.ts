import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../app.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import { insertSessionNote } from '../repositories/session-note.repository.js';

// Repositório simulado: testes rápidos de validação e erros pelas camadas (routes → controller →
// service → middleware de erro). O que depende do banco real fica nos arquivos `*.db.test.ts`.
vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
}));

vi.mock('../repositories/session-note.repository.js', () => ({
  insertSessionNote: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const insertSessionNoteMock = vi.mocked(insertSessionNote);

const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';
const noteId = '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01';
const createdAt = new Date('2026-11-30T20:00:00.000Z');
const notesUrl = `/api/v1/campaigns/${campaignId}/notes`;
const noteInput = {
  title: 'Sessão 1 — Estrada para Phandalin',
  content: 'O grupo encontrou cavalos mortos na estrada.',
};

function resetRepositoryMocks(): void {
  findCampaignByIdMock.mockReset();
  insertSessionNoteMock.mockReset();
  findCampaignByIdMock.mockResolvedValue({ id: campaignId });
  insertSessionNoteMock.mockImplementation(async (_campaignId, sessionNoteInput) => ({
    id: noteId,
    ...sessionNoteInput,
    createdAt,
  }));
}

describe('POST /api/v1/campaigns/:id/notes — sucesso', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 201 com id, title, content e createdAt', async () => {
    const response = await request(app).post(notesUrl).send(noteInput);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: noteId, ...noteInput, createdAt: createdAt.toISOString() });
    expect(insertSessionNoteMock).toHaveBeenCalledWith(campaignId, noteInput);
  });

  it('remove espaços das pontas do title e ignora campos extras', async () => {
    const response = await request(app)
      .post(notesUrl)
      .send({ ...noteInput, title: '  Sessão 1  ', createdAt: '2000-01-01T00:00:00.000Z' });

    expect(response.status).toBe(201);
    expect(response.body.createdAt).toBe(createdAt.toISOString());
    expect(insertSessionNoteMock).toHaveBeenCalledWith(campaignId, {
      title: 'Sessão 1',
      content: noteInput.content,
    });
  });

  it('aceita os limites: title com 1 e 150 caracteres, content vazio e com 10.000', async () => {
    const lowerLimits = await request(app).post(notesUrl).send({ title: 'a', content: '' });
    const upperLimits = await request(app)
      .post(notesUrl)
      .send({ title: 'a'.repeat(150), content: 'c'.repeat(10000) });

    expect(lowerLimits.status).toBe(201);
    expect(lowerLimits.body.content).toBe('');
    expect(upperLimits.status).toBe(201);
  });
});

describe('POST /api/v1/campaigns/:id/notes — 400 VALIDATION_ERROR em obrigatórios e tipos', () => {
  beforeEach(resetRepositoryMocks);

  it('aponta title e content quando o corpo está vazio ou ausente', async () => {
    const expectedDetails = [
      { field: 'title', message: 'Campo obrigatório.' },
      { field: 'content', message: 'Campo obrigatório.' },
    ];

    const emptyBody = await request(app).post(notesUrl).send({});
    const noBody = await request(app).post(notesUrl);

    expect(emptyBody.status).toBe(400);
    expect(emptyBody.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details: expectedDetails },
    });
    expect(noBody.status).toBe(400);
    expect(noBody.body.error.details).toEqual(expectedDetails);
    expect(findCampaignByIdMock).not.toHaveBeenCalled();
    expect(insertSessionNoteMock).not.toHaveBeenCalled();
  });

  it('recusa tipos errados', async () => {
    const response = await request(app)
      .post(notesUrl)
      .send({ title: 10, content: ['texto'] });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'title', message: 'Deve ser um texto.' },
      { field: 'content', message: 'Deve ser um texto.' },
    ]);
  });
});

describe('POST /api/v1/campaigns/:id/notes — 400 VALIDATION_ERROR nos limites', () => {
  beforeEach(resetRepositoryMocks);

  it('recusa title vazio, só com espaços ou acima de 150 caracteres', async () => {
    const emptyTitle = await request(app)
      .post(notesUrl)
      .send({ ...noteInput, title: '' });
    const blankTitle = await request(app)
      .post(notesUrl)
      .send({ ...noteInput, title: '   ' });
    const longTitle = await request(app)
      .post(notesUrl)
      .send({ ...noteInput, title: 'a'.repeat(151) });

    expect(emptyTitle.body.error.details).toEqual([
      { field: 'title', message: 'Campo obrigatório.' },
    ]);
    expect(blankTitle.body.error.details).toEqual([
      { field: 'title', message: 'Campo obrigatório.' },
    ]);
    expect(longTitle.body.error.details).toEqual([
      { field: 'title', message: 'Deve ter no máximo 150 caracteres.' },
    ]);
  });

  it('recusa content acima de 10.000 caracteres', async () => {
    const response = await request(app)
      .post(notesUrl)
      .send({ ...noteInput, content: 'c'.repeat(10001) });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'content', message: 'Deve ter no máximo 10000 caracteres.' },
    ]);
  });
});

describe('POST /api/v1/campaigns/:id/notes — erros de :id, 404 e 500', () => {
  beforeEach(resetRepositoryMocks);

  it('responde 400 só com o :id quando ele não é UUID, mesmo com corpo inválido', async () => {
    const response = await request(app).post('/api/v1/campaigns/id-invalido/notes').send({});

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        details: [{ field: 'id', message: 'ID da campanha inválido.' }],
      },
    });
    expect(findCampaignByIdMock).not.toHaveBeenCalled();
  });

  it('responde 404 NOT_FOUND e não grava quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    const response = await request(app).post(notesUrl).send(noteInput);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Campanha não encontrada.' },
    });
    expect(insertSessionNoteMock).not.toHaveBeenCalled();
  });

  it('responde 500 INTERNAL_ERROR sem expor detalhes quando o banco falha', async () => {
    insertSessionNoteMock.mockRejectedValue(new Error('conexão recusada'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).post(notesUrl).send(noteInput);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
    });
  });
});
