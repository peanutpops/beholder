import { Router } from 'express';
import {
  handleAddEncounterMonsters,
  handleDeleteEncounter,
  handleUpdateEncounter,
} from '../controllers/encounter.controller.js';

export const encounterRouter = Router();

encounterRouter.post('/:id/monsters', handleAddEncounterMonsters);
encounterRouter.put('/:id', handleUpdateEncounter);
encounterRouter.delete('/:id', handleDeleteEncounter);
