import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import {
  updateMonsterById,
  type Monster,
  type MonsterInput,
} from '../repositories/monster.repository.js';

export async function updateMonster(id: string, monsterInput: MonsterInput): Promise<Monster> {
  const updatedMonster = await updateMonsterById(id, monsterInput);

  if (!updatedMonster) {
    throw new MonsterNotFoundError();
  }

  return updatedMonster;
}
