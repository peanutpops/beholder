import { Router } from 'express';
import {
  handleDeleteSessionNote,
  handleUpdateSessionNote,
} from '../controllers/session-note.controller.js';

export const sessionNoteRouter = Router();

sessionNoteRouter.put('/:id', handleUpdateSessionNote);
sessionNoteRouter.delete('/:id', handleDeleteSessionNote);
