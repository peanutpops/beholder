import type { CampaignDetails } from '../repositories/campaign.repository.js';

// Dados fictícios inspirados no seed da modelagem (seção 5.3): Goblin 1, Goblin 2 e um PJ.
export const campaignDetailsFixture: CampaignDetails = {
  id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40',
  name: 'Mina Perdida',
  system: 'D&D 5e',
  notes: [
    {
      id: '3c1d9a52-8b7e-4f06-a2d4-5e6f7a8b9c01',
      title: 'Sessão 1 — Estrada para Phandalin',
      content: 'O grupo encontrou cavalos mortos na estrada.',
      createdAt: new Date('2026-11-30T20:00:00.000Z'),
    },
  ],
  monsters: [
    {
      id: '5a2e7c90-1d4b-4e8f-9c3a-6b7d8e9f0a12',
      name: 'Goblin',
      ac: 15,
      maxHp: 7,
      speed: '9 m',
      initiativeBonus: 2,
      actions: [{ name: 'Cimitarra', attackBonus: 4, damageFormula: '1d6+2', description: '' }],
    },
  ],
  encounters: [
    {
      id: '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60',
      name: 'Emboscada',
      round: 1,
      turnIndex: 0,
      isActive: false,
      combatants: [
        {
          id: '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c61',
          type: 'monster',
          templateId: '5a2e7c90-1d4b-4e8f-9c3a-6b7d8e9f0a12',
          name: 'Goblin 1',
          initiative: 14,
          initiativeBonus: 2,
          ac: 15,
          maxHp: 7,
          currentHp: 7,
          tempHp: 0,
          speed: '9 m',
          conditions: ['Envenenado'],
          actions: [{ name: 'Cimitarra', attackBonus: 4, damageFormula: '1d6+2', description: '' }],
        },
        {
          id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c52',
          type: 'pc',
          templateId: null,
          name: 'Tharivol',
          initiative: 11,
          initiativeBonus: null,
          ac: null,
          maxHp: null,
          currentHp: null,
          tempHp: 0,
          speed: null,
          conditions: [],
          actions: [],
        },
      ],
    },
  ],
};
