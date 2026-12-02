import { SessionNoteNotFoundError } from '../errors/session-note-not-found-error.js';
import {
  deleteSessionNoteById,
  updateSessionNoteById,
  type SessionNote,
  type UpdateSessionNoteInput,
} from '../repositories/session-note.repository.js';

export async function updateSessionNote(
  id: string,
  noteInput: UpdateSessionNoteInput,
): Promise<SessionNote> {
  const updatedNote = await updateSessionNoteById(id, noteInput);

  if (!updatedNote) {
    throw new SessionNoteNotFoundError();
  }

  return updatedNote;
}

export async function deleteSessionNote(id: string): Promise<void> {
  const wasDeleted = await deleteSessionNoteById(id);

  if (!wasDeleted) {
    throw new SessionNoteNotFoundError();
  }
}
