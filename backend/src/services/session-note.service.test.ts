import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionNoteNotFoundError } from '../errors/session-note-not-found-error.js';
import {
  deleteSessionNoteById,
  updateSessionNoteById,
} from '../repositories/session-note.repository.js';
import { deleteSessionNote, updateSessionNote } from './session-note.service.js';

vi.mock('../repositories/session-note.repository.js', () => ({
  deleteSessionNoteById: vi.fn(),
  updateSessionNoteById: vi.fn(),
}));

const deleteSessionNoteByIdMock = vi.mocked(deleteSessionNoteById);
const updateSessionNoteByIdMock = vi.mocked(updateSessionNoteById);
const noteId = '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01';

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
