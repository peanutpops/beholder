import { Router } from 'express';
import { handleUpdateMonster } from '../controllers/monster.controller.js';

export const monsterRouter = Router();

monsterRouter.put('/:id', handleUpdateMonster);
