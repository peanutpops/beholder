import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { updateMonsterById, type MonsterInput } from '../repositories/monster.repository.js';
import { updateMonster } from './monster.service.js';

vi.mock('../repositories/monster.repository.js', () => ({
  updateMonsterById: vi.fn(),
}));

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
