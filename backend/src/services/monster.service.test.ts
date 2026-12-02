import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import {
  deleteMonsterById,
  findMonsterById,
  insertMonster,
  updateMonsterById,
  type MonsterInput,
} from '../repositories/monster.repository.js';
import {
  campaignIdFixture,
  goblinFixture,
  goblinInputFixture,
} from '../test-fixtures/monster.fixture.js';
import { createMonster, deleteMonster, updateMonster } from './monster.service.js';

vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
}));

vi.mock('../repositories/monster.repository.js', () => ({
  deleteMonsterById: vi.fn(),
  findMonsterById: vi.fn(),
  insertMonster: vi.fn(),
  updateMonsterById: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const deleteMonsterByIdMock = vi.mocked(deleteMonsterById);
const findMonsterByIdMock = vi.mocked(findMonsterById);
const insertMonsterMock = vi.mocked(insertMonster);
const updateMonsterByIdMock = vi.mocked(updateMonsterById);
const monsterId = '5a2e7c90-1d4b-4e8f-9c3a-6b7d8e9f0a12';

const monsterInput: MonsterInput = {
  name: 'Goblin Chefe',
  ac: 17,
  maxHp: 21,
  speed: '9 m',
  initiativeBonus: 3,
  actions: [
    {
      name: 'Cimitarra',
      attackBonus: 5,
      damageFormula: '1d6+3',
      description: 'Ataque corpo a corpo.',
    },
  ],
};

describe('updateMonster', () => {
  beforeEach(() => {
    updateMonsterByIdMock.mockReset();
  });

  it('atualiza e retorna o molde de monstro quando ele existe', async () => {
    const updatedMonster = { id: monsterId, ...monsterInput };
    updateMonsterByIdMock.mockResolvedValue(updatedMonster);

    const result = await updateMonster(monsterId, monsterInput);

    expect(result).toEqual(updatedMonster);
    expect(updateMonsterByIdMock).toHaveBeenCalledWith(monsterId, monsterInput);
  });

  it('lança MonsterNotFoundError quando o monstro não existe', async () => {
    updateMonsterByIdMock.mockResolvedValue(null);

    await expect(updateMonster(monsterId, monsterInput)).rejects.toBeInstanceOf(
      MonsterNotFoundError,
    );
  });

  it('propaga o erro do repositório', async () => {
    updateMonsterByIdMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(updateMonster(monsterId, monsterInput)).rejects.toThrow('conexão recusada');
  });
});

describe('createMonster', () => {
  beforeEach(() => {
    findCampaignByIdMock.mockReset();
    insertMonsterMock.mockReset();
  });

  it('grava o molde na campanha e devolve o monstro criado', async () => {
    findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
    insertMonsterMock.mockResolvedValue(goblinFixture);

    await expect(createMonster(campaignIdFixture, goblinInputFixture)).resolves.toEqual(
      goblinFixture,
    );
    expect(findCampaignByIdMock).toHaveBeenCalledWith(campaignIdFixture);
    expect(insertMonsterMock).toHaveBeenCalledWith(campaignIdFixture, goblinInputFixture);
  });

  it('lança CampaignNotFoundError e não grava quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    await expect(createMonster(campaignIdFixture, goblinInputFixture)).rejects.toBeInstanceOf(
      CampaignNotFoundError,
    );
    expect(insertMonsterMock).not.toHaveBeenCalled();
  });

  it('propaga o erro do repositório', async () => {
    findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
    insertMonsterMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(createMonster(campaignIdFixture, goblinInputFixture)).rejects.toThrow(
      'conexão recusada',
    );
  });
});

describe('deleteMonster', () => {
  beforeEach(() => {
    findMonsterByIdMock.mockReset();
    deleteMonsterByIdMock.mockReset();
  });

  it('remove o molde de monstro quando ele existe', async () => {
    findMonsterByIdMock.mockResolvedValue({ id: monsterId });
    deleteMonsterByIdMock.mockResolvedValue();

    await expect(deleteMonster(monsterId)).resolves.toBeUndefined();
    expect(findMonsterByIdMock).toHaveBeenCalledWith(monsterId);
    expect(deleteMonsterByIdMock).toHaveBeenCalledWith(monsterId);
  });

  it('lança MonsterNotFoundError e não remove quando o monstro não existe', async () => {
    findMonsterByIdMock.mockResolvedValue(null);

    await expect(deleteMonster(monsterId)).rejects.toBeInstanceOf(MonsterNotFoundError);
    expect(deleteMonsterByIdMock).not.toHaveBeenCalled();
  });

  it('propaga o erro do repositório', async () => {
    findMonsterByIdMock.mockResolvedValue({ id: monsterId });
    deleteMonsterByIdMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(deleteMonster(monsterId)).rejects.toThrow('conexão recusada');
  });
});
