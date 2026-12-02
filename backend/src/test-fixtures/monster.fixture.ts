// Molde fictício do seed da modelagem (seção 5.3), usado pelos testes do service e da rota.
export const goblinInputFixture = {
  name: 'Goblin',
  ac: 15,
  maxHp: 7,
  speed: '9 m',
  initiativeBonus: 2,
  actions: [{ name: 'Cimitarra', attackBonus: 4, damageFormula: '1d6+2', description: '' }],
};

export const goblinFixture = {
  id: '5d2c9a7e-3b1f-4e8a-9c6d-1a2b3c4d5e6f',
  ...goblinInputFixture,
};

export const campaignIdFixture = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';
