import { Router } from 'express';
import { handleAddEncounterMonsters } from '../controllers/encounter.controller.js';

export const encounterRouter = Router();

encounterRouter.post('/:id/monsters', handleAddEncounterMonsters);
