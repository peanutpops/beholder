import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionNoteNotFoundError } from '../errors/session-note-not-found-error.js';
import { deleteSessionNoteById } from '../repositories/session-note.repository.js';
import { deleteSessionNote } from './session-note.service.js';

vi.mock('../repositories/session-note.repository.js', () => ({
  deleteSessionNoteById: vi.fn(),
}));

const deleteSessionNoteByIdMock = vi.mocked(deleteSessionNoteById);
const noteId = '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01';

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
