import type {
  Campaign,
  Combatant,
  Encounter,
  Monster,
  MonsterInput,
  SessionNote,
} from '../domain/campaign';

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

export const wolfFixture: Monster = {
  ...goblinFixture,
  id: '8c1f2e3d-4b5a-4c6d-9e8f-7a6b5c4d3e21',
  name: 'Lobo',
};

export const noteFixture: SessionNote = {
  id: '2a4c6e8f-0b1d-4f3a-9c5e-7a9b1c3d5e70',
  title: 'Sessão 1',
  content: 'O grupo chegou à mina abandonada.',
  createdAt: '2026-11-28T22:30:00.000Z',
};

export const campaignFixture: Campaign = {
  id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40',
  name: 'Mina Perdida',
  system: 'D&D 5e',
  notes: [],
  monsters: [goblinFixture],
  encounters: [],
};

// Instâncias do Goblin como o servidor as cria no snapshot (ADR-003), ainda sem iniciativa.
const goblinCombatant: Combatant = {
  id: '3d9a1b7c-2e4f-4a6b-8c0d-1e2f3a4b5c61',
  type: 'monster',
  templateId: goblinFixture.id,
  name: 'Goblin 1',
  initiative: null,
  initiativeBonus: goblinStats.initiativeBonus,
  ac: goblinStats.ac,
  maxHp: goblinStats.maxHp,
  currentHp: goblinStats.maxHp,
  tempHp: 0,
  speed: goblinStats.speed,
  conditions: [],
  actions: goblinStats.actions,
};

export const goblinCombatantFixtures: Combatant[] = [
  goblinCombatant,
  { ...goblinCombatant, id: '7f2c4e6a-8b0d-4c1e-9f3a-5b7d9e1f3a82', name: 'Goblin 2' },
];

export const pcCombatantFixture: Combatant = {
  id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c63',
  type: 'pc',
  templateId: null,
  name: 'Elara',
  initiative: 15,
  initiativeBonus: null,
  ac: null,
  maxHp: null,
  currentHp: null,
  tempHp: 0,
  speed: null,
  conditions: [],
  actions: [],
};

export const activeEncounterFixture: Encounter = {
  id: '1c3e5a7b-9d2f-4b6a-8e0c-2d4f6a8b0c94',
  name: 'Emboscada na estrada',
  round: 1,
  turnIndex: 0,
  isActive: true,
  combatants: [...goblinCombatantFixtures, pcCombatantFixture],
};

// Encontro salvo e ainda não carregado: só os Goblins, sem PJ e fora do combate.
export const savedEncounterFixture: Encounter = {
  id: '6d8f0a2c-4e6a-4b8d-9f1b-3c5e7a9b1d25',
  name: 'Emboscada',
  round: 1,
  turnIndex: 0,
  isActive: false,
  combatants: goblinCombatantFixtures,
};
