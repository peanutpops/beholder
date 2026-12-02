import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { SessionNoteNotFoundError } from '../errors/session-note-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import {
  deleteSessionNoteById,
  insertSessionNote,
  updateSessionNoteById,
} from '../repositories/session-note.repository.js';
import { createSessionNote, deleteSessionNote, updateSessionNote } from './session-note.service.js';

vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
}));

vi.mock('../repositories/session-note.repository.js', () => ({
  deleteSessionNoteById: vi.fn(),
  insertSessionNote: vi.fn(),
  updateSessionNoteById: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const deleteSessionNoteByIdMock = vi.mocked(deleteSessionNoteById);
const insertSessionNoteMock = vi.mocked(insertSessionNote);
const updateSessionNoteByIdMock = vi.mocked(updateSessionNoteById);
const noteId = '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01';
const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

describe('createSessionNote', () => {
  const noteInput = {
    title: 'Sessão 1 — Estrada para Phandalin',
    content: 'O grupo encontrou cavalos mortos na estrada.',
  };

  beforeEach(() => {
    findCampaignByIdMock.mockReset();
    insertSessionNoteMock.mockReset();
  });

  it('grava a nota na campanha e retorna a nota criada', async () => {
    const createdNote = {
      id: noteId,
      ...noteInput,
      createdAt: new Date('2026-11-30T20:00:00.000Z'),
    };
    findCampaignByIdMock.mockResolvedValue({ id: campaignId });
    insertSessionNoteMock.mockResolvedValue(createdNote);

    const result = await createSessionNote(campaignId, noteInput);

    expect(result).toEqual(createdNote);
    expect(findCampaignByIdMock).toHaveBeenCalledWith(campaignId);
    expect(insertSessionNoteMock).toHaveBeenCalledWith(campaignId, noteInput);
  });

  it('lança CampaignNotFoundError e não grava quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    await expect(createSessionNote(campaignId, noteInput)).rejects.toBeInstanceOf(
      CampaignNotFoundError,
    );
    expect(insertSessionNoteMock).not.toHaveBeenCalled();
  });

  it('propaga o erro do repositório', async () => {
    findCampaignByIdMock.mockResolvedValue({ id: campaignId });
    insertSessionNoteMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(createSessionNote(campaignId, noteInput)).rejects.toThrow('conexão recusada');
  });
});

describe('updateSessionNote', () => {
  beforeEach(() => {
    updateSessionNoteByIdMock.mockReset();
  });

  it('atualiza e retorna a nota quando ela existe', async () => {
    const updatedNote = {
      id: noteId,
      title: 'Sessão 4 — A Torre',
      content: 'O grupo encontrou a entrada secreta.',
      createdAt: new Date('2026-10-01T20:00:00.000Z'),
    };
    updateSessionNoteByIdMock.mockResolvedValue(updatedNote);

    const result = await updateSessionNote(noteId, {
      title: 'Sessão 4 — A Torre',
      content: 'O grupo encontrou a entrada secreta.',
    });

    expect(result).toEqual(updatedNote);
    expect(updateSessionNoteByIdMock).toHaveBeenCalledWith(noteId, {
      title: 'Sessão 4 — A Torre',
      content: 'O grupo encontrou a entrada secreta.',
    });
  });

  it('lança SessionNoteNotFoundError quando a nota não existe', async () => {
    updateSessionNoteByIdMock.mockResolvedValue(null);

    await expect(
      updateSessionNote(noteId, { title: 'Título', content: 'Conteúdo' }),
    ).rejects.toBeInstanceOf(SessionNoteNotFoundError);
  });

  it('propaga o erro do repositório', async () => {
    updateSessionNoteByIdMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(
      updateSessionNote(noteId, { title: 'Título', content: 'Conteúdo' }),
    ).rejects.toThrow('conexão recusada');
  });
});

describe('deleteSessionNote', () => {
  beforeEach(() => {
    deleteSessionNoteByIdMock.mockReset();
  });

  it('remove a nota quando ela existe', async () => {
    deleteSessionNoteByIdMock.mockResolvedValue(true);

    await expect(deleteSessionNote(noteId)).resolves.toBeUndefined();
    expect(deleteSessionNoteByIdMock).toHaveBeenCalledWith(noteId);
  });

  it('lança SessionNoteNotFoundError quando a nota não existe', async () => {
    deleteSessionNoteByIdMock.mockResolvedValue(false);

    await expect(deleteSessionNote(noteId)).rejects.toBeInstanceOf(SessionNoteNotFoundError);
  });

  it('propaga o erro do repositório', async () => {
    deleteSessionNoteByIdMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(deleteSessionNote(noteId)).rejects.toThrow('conexão recusada');
  });
});
