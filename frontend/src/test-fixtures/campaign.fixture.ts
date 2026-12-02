import type { Campaign, Monster, MonsterInput } from '../domain/campaign';

// Dados fictícios inspirados no seed da modelagem (seção 5.3).
const goblinStats = {
  name: 'Goblin',
  ac: 15,
  maxHp: 7,
  speed: '9 m',
  initiativeBonus: 2,
  actions: [
    {
      name: 'Cimitarra',
      attackBonus: 4,
      damageFormula: '1d6+2',
      description: 'Ataque corpo a corpo.',
    },
  ],
};

// O corpo do POST/PUT e o molde salvo têm as mesmas estatísticas.
export const goblinInputFixture: MonsterInput = goblinStats;

export const goblinFixture: Monster = {
  id: '5a2e7c90-1d4b-4e8f-9c3a-6b7d8e9f0a12',
  ...goblinStats,
};

export const campaignFixture: Campaign = {
  id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40',
  name: 'Mina Perdida',
  system: 'D&D 5e',
  notes: [],
  monsters: [goblinFixture],
  encounters: [],
};
