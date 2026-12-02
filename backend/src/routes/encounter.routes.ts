import { Router } from 'express';
import {
  handleAddEncounterMonsters,
  handleDeleteEncounter,
} from '../controllers/encounter.controller.js';

export const encounterRouter = Router();

encounterRouter.post('/:id/monsters', handleAddEncounterMonsters);
encounterRouter.delete('/:id', handleDeleteEncounter);
