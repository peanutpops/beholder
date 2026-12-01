import { SessionNoteNotFoundError } from '../errors/session-note-not-found-error.js';
import { deleteSessionNoteById } from '../repositories/session-note.repository.js';

export async function deleteSessionNote(id: string): Promise<void> {
  const wasDeleted = await deleteSessionNoteById(id);

  if (!wasDeleted) {
    throw new SessionNoteNotFoundError();
  }
}
