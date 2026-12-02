import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import { insertEncounter, type NewCombatant } from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds } from '../repositories/monster.repository.js';
import { campaignIdFixture, goblinFixture, wolfFixture } from '../test-fixtures/monster.fixture.js';
import { buildCombatantName, createEncounter } from './encounter.service.js';

vi.mock('../repositories/campaign.repository.js', () => ({
  findCampaignById: vi.fn(),
}));

vi.mock('../repositories/monster.repository.js', () => ({
  findCampaignMonstersByIds: vi.fn(),
}));

vi.mock('../repositories/encounter.repository.js', () => ({
  insertEncounter: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const findCampaignMonstersByIdsMock = vi.mocked(findCampaignMonstersByIds);
const insertEncounterMock = vi.mocked(insertEncounter);
const encounterId = '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60';

function resetRepositoryMocks(): void {
  vi.resetAllMocks();
  findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
  findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture, wolfFixture]);
  insertEncounterMock.mockImplementation(async (_campaignId, encounterInput) => ({
    id: encounterId,
    name: encounterInput.name,
    round: 1,
    turnIndex: 0,
    isActive: false,
    combatants: encounterInput.combatants.map((combatant, index) => ({
      id: `combatente-${index}`,
      ...combatant,
    })),
  }));
}

function getInsertedCombatants(): NewCombatant[] {
  return insertEncounterMock.mock.calls[0][1].combatants;
}

describe('createEncounter — snapshot', () => {
  beforeEach(resetRepositoryMocks);

  it('copia as estatísticas do molde para uma instância de monstro (ADR-003)', async () => {
    await createEncounter(campaignIdFixture, {
      name: 'Emboscada',
      monsters: [{ monsterId: goblinFixture.id, quantity: 1 }],
    });

    expect(insertEncounterMock).toHaveBeenCalledWith(campaignIdFixture, {
      name: 'Emboscada',
      combatants: [
        {
          type: 'monster',
          templateId: goblinFixture.id,
          name: 'Goblin 1',
          initiative: null,
          initiativeBonus: 2,
          ac: 15,
          maxHp: 7,
          currentHp: 7,
          tempHp: 0,
          speed: '9 m',
          conditions: [],
          actions: goblinFixture.actions,
        },
      ],
    });
  });

  it('devolve o encontro gravado pelo repositório', async () => {
    const createdEncounter = await createEncounter(campaignIdFixture, {
      name: 'Emboscada',
      monsters: [{ monsterId: wolfFixture.id, quantity: 1 }],
    });

    expect(createdEncounter).toMatchObject({ id: encounterId, name: 'Emboscada', round: 1 });
    expect(createdEncounter.combatants).toHaveLength(1);
  });
});

describe('createEncounter — numeração', () => {
  beforeEach(resetRepositoryMocks);

  it('numera as instâncias a partir de 1 (HU03B)', async () => {
    await createEncounter(campaignIdFixture, {
      name: 'Emboscada',
      monsters: [{ monsterId: goblinFixture.id, quantity: 3 }],
    });

    const names = getInsertedCombatants().map(({ name }) => name);
    expect(names).toEqual(['Goblin 1', 'Goblin 2', 'Goblin 3']);
  });

  it('mantém a ordem da lista e continua a numeração quando o monstro se repete', async () => {
    await createEncounter(campaignIdFixture, {
      name: 'Emboscada',
      monsters: [
        { monsterId: goblinFixture.id, quantity: 2 },
        { monsterId: wolfFixture.id, quantity: 1 },
        { monsterId: goblinFixture.id, quantity: 1 },
      ],
    });

    const names = getInsertedCombatants().map(({ name }) => name);
    expect(names).toEqual(['Goblin 1', 'Goblin 2', 'Lobo 1', 'Goblin 3']);
    expect(findCampaignMonstersByIdsMock).toHaveBeenCalledWith(campaignIdFixture, [
      goblinFixture.id,
      wolfFixture.id,
    ]);
  });

  it('numera em sequência moldes diferentes com o mesmo nome', async () => {
    const otherGoblin = { ...goblinFixture, id: '1f2e3d4c-5b6a-4978-8a9b-0c1d2e3f4a5b', ac: 13 };
    findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture, otherGoblin]);

    await createEncounter(campaignIdFixture, {
      name: 'Emboscada',
      monsters: [
        { monsterId: goblinFixture.id, quantity: 1 },
        { monsterId: otherGoblin.id, quantity: 1 },
      ],
    });

    expect(getInsertedCombatants()).toMatchObject([
      { name: 'Goblin 1', templateId: goblinFixture.id, ac: 15 },
      { name: 'Goblin 2', templateId: otherGoblin.id, ac: 13 },
    ]);
  });
});

describe('createEncounter — erros', () => {
  beforeEach(resetRepositoryMocks);

  it('lança CampaignNotFoundError e não busca monstros quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    await expect(
      createEncounter(campaignIdFixture, {
        name: 'Emboscada',
        monsters: [{ monsterId: goblinFixture.id, quantity: 1 }],
      }),
    ).rejects.toThrow(CampaignNotFoundError);
    expect(findCampaignMonstersByIdsMock).not.toHaveBeenCalled();
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });

  it('lança MonsterNotFoundError e não grava quando um monstro não é da campanha', async () => {
    findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture]);

    await expect(
      createEncounter(campaignIdFixture, {
        name: 'Emboscada',
        monsters: [
          { monsterId: goblinFixture.id, quantity: 1 },
          { monsterId: wolfFixture.id, quantity: 1 },
        ],
      }),
    ).rejects.toThrow(MonsterNotFoundError);
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });

  it('propaga o erro do repositório', async () => {
    insertEncounterMock.mockRejectedValue(new Error('falha no banco'));

    await expect(
      createEncounter(campaignIdFixture, {
        name: 'Emboscada',
        monsters: [{ monsterId: goblinFixture.id, quantity: 1 }],
      }),
    ).rejects.toThrow('falha no banco');
  });
});

describe('buildCombatantName', () => {
  it('junta o nome do molde e o número da instância', () => {
    expect(buildCombatantName('Goblin', 1)).toBe('Goblin 1');
  });

  it('corta o fim de um nome longo para o número caber em 100 caracteres', () => {
    const longName = 'a'.repeat(100);

    expect(buildCombatantName(longName, 1)).toBe(`${'a'.repeat(98)} 1`);
    expect(buildCombatantName(longName, 20)).toBe(`${'a'.repeat(97)} 20`);
  });

  it('não deixa espaço duplo quando o corte cai em um espaço', () => {
    const nameWithSpaceAtCut = `${'a'.repeat(97)} bbb`;

    expect(buildCombatantName(nameWithSpaceAtCut, 1)).toBe(`${'a'.repeat(97)} 1`);
  });
});
