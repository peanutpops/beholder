import { Router } from 'express';
import { handleDeleteSessionNote } from '../controllers/session-note.controller.js';

export const sessionNoteRouter = Router();

sessionNoteRouter.delete('/:id', handleDeleteSessionNote);
