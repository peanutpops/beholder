import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { SessionNoteNotFoundError } from '../errors/session-note-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import {
  deleteSessionNoteById,
  insertSessionNote,
  updateSessionNoteById,
  type SessionNote,
  type SessionNoteInput,
} from '../repositories/session-note.repository.js';

// A nota pertence a uma campanha (isolamento da ADR-007), então ela precisa existir antes.
export async function createSessionNote(
  campaignId: string,
  noteInput: SessionNoteInput,
): Promise<SessionNote> {
  const existingCampaign = await findCampaignById(campaignId);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  return insertSessionNote(campaignId, noteInput);
}

export async function updateSessionNote(
  id: string,
  noteInput: SessionNoteInput,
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
