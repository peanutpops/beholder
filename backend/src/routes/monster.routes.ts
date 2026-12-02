import { Router } from 'express';
import { handleDeleteMonster, handleUpdateMonster } from '../controllers/monster.controller.js';

export const monsterRouter = Router();

monsterRouter.put('/:id', handleUpdateMonster);
monsterRouter.delete('/:id', handleDeleteMonster);
