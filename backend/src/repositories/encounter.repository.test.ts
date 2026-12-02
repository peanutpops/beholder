import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertEncounter, type NewCombatant } from './encounter.repository.js';
import { prisma } from './prisma-client.js';

// Sem banco (Etapa 4 pendente), a gravação de `position` só pode ser verificada na consulta montada para o Prisma.
vi.mock('./prisma-client.js', () => ({
  prisma: { encounter: { create: vi.fn() } },
}));

const createMock = vi.mocked(prisma.encounter.create);
const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

function buildMonsterCombatant(name: string): NewCombatant {
  return {
    type: 'monster',
    templateId: '5d2c9a7e-3b1f-4e8a-9c6d-1a2b3c4d5e6f',
    name,
    initiative: null,
    initiativeBonus: 2,
    ac: 15,
    maxHp: 7,
    currentHp: 7,
    tempHp: 0,
    speed: '9 m',
    conditions: [],
    actions: [],
  };
}

describe('insertEncounter', () => {
  beforeEach(() => {
    createMock.mockReset();
    createMock.mockResolvedValue({} as never);
  });

  it('grava o encontro e os combatentes em um único create, com position na ordem da lista', async () => {
    await insertEncounter(campaignId, {
      name: 'Emboscada',
      combatants: [buildMonsterCombatant('Goblin 1'), buildMonsterCombatant('Goblin 2')],
    });

    expect(createMock).toHaveBeenCalledTimes(1);
    const { data } = createMock.mock.calls[0][0];
    expect(data).toMatchObject({
      campaignId,
      name: 'Emboscada',
      combatants: {
        create: [
          { name: 'Goblin 1', position: 0 },
          { name: 'Goblin 2', position: 1 },
        ],
      },
    });
  });

  it('pede os combatentes da resposta ordenados por position', async () => {
    await insertEncounter(campaignId, { name: 'Emboscada', combatants: [] });

    const { select } = createMock.mock.calls[0][0];
    expect(select).toMatchObject({ combatants: { orderBy: { position: 'asc' } } });
  });
});
