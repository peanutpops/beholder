import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import {
  deleteMonsterById,
  findMonsterById,
  insertMonster,
  updateMonsterById,
  type Monster,
  type MonsterInput,
} from '../repositories/monster.repository.js';

// O molde pertence a uma campanha (isolamento da ADR-007), então ela precisa existir antes.
export async function createMonster(
  campaignId: string,
  monsterInput: MonsterInput,
): Promise<Monster> {
  const existingCampaign = await findCampaignById(campaignId);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  return insertMonster(campaignId, monsterInput);
}

export async function updateMonster(id: string, monsterInput: MonsterInput): Promise<Monster> {
  const updatedMonster = await updateMonsterById(id, monsterInput);

  if (!updatedMonster) {
    throw new MonsterNotFoundError();
  }

  return updatedMonster;
}

export async function deleteMonster(id: string): Promise<void> {
  const existingMonster = await findMonsterById(id);
  if (!existingMonster) {
    throw new MonsterNotFoundError();
  }

  await deleteMonsterById(id);
}
