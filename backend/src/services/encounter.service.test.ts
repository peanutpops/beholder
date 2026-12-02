import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActiveEncounterConflictError } from '../errors/active-encounter-conflict-error.js';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { EncounterNotFoundError } from '../errors/encounter-not-found-error.js';
import { InvalidCombatantError } from '../errors/invalid-combatant-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import {
  deleteEncounterById,
  findEncounterById,
  findEncounterCombatantNames,
  findEncounterCombatantTypes,
  findOtherActiveEncounter,
  insertEncounter,
  insertEncounterCombatants,
  syncEncounter,
} from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds } from '../repositories/monster.repository.js';
import { campaignIdFixture, goblinFixture } from '../test-fixtures/monster.fixture.js';
import {
  addMonstersToEncounter,
  createEncounter,
  deleteEncounter,
  findInvalidCombatantIds,
  findLastInstanceNumber,
  updateEncounter,
} from './encounter.service.js';

vi.mock('../repositories/campaign.repository.js', () => ({ findCampaignById: vi.fn() }));
vi.mock('../repositories/monster.repository.js', () => ({ findCampaignMonstersByIds: vi.fn() }));
vi.mock('../repositories/encounter.repository.js', () => ({
  insertEncounter: vi.fn(),
  findEncounterCombatantNames: vi.fn(),
  insertEncounterCombatants: vi.fn(),
  findEncounterById: vi.fn(),
  deleteEncounterById: vi.fn(),
  findEncounterCombatantTypes: vi.fn(),
  findOtherActiveEncounter: vi.fn(),
  syncEncounter: vi.fn(),
}));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const findCampaignMonstersByIdsMock = vi.mocked(findCampaignMonstersByIds);
const insertEncounterMock = vi.mocked(insertEncounter);
const findEncounterCombatantNamesMock = vi.mocked(findEncounterCombatantNames);
const insertEncounterCombatantsMock = vi.mocked(insertEncounterCombatants);
const findEncounterByIdMock = vi.mocked(findEncounterById);
const deleteEncounterByIdMock = vi.mocked(deleteEncounterById);
const findEncounterCombatantTypesMock = vi.mocked(findEncounterCombatantTypes);
const findOtherActiveEncounterMock = vi.mocked(findOtherActiveEncounter);
const syncEncounterMock = vi.mocked(syncEncounter);
const wolf = { ...goblinFixture, id: '8c3b6e1f-2a4d-4f9b-b7e0-3d5c1a9f8e27', name: 'Lobo' };

function resetRepositoryMocks(): void {
  vi.resetAllMocks();
  findCampaignByIdMock.mockResolvedValue({ id: campaignIdFixture });
  findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture, wolf]);
}

describe('createEncounter — snapshot e numeração', () => {
  beforeEach(resetRepositoryMocks);

  it('copia as estatísticas do molde para a instância (snapshot, ADR-003)', async () => {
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

  it('numera as instâncias de cada monstro na ordem da lista (HU03B)', async () => {
    await createEncounter(campaignIdFixture, {
      name: 'Emboscada',
      monsters: [
        { monsterId: goblinFixture.id, quantity: 2 },
        { monsterId: wolf.id, quantity: 1 },
      ],
    });

    const { combatants } = insertEncounterMock.mock.calls[0][1];
    expect(combatants.map(({ name }) => name)).toEqual(['Goblin 1', 'Goblin 2', 'Lobo 1']);
  });
});

describe('createEncounter — erros', () => {
  beforeEach(resetRepositoryMocks);

  it('lança CampaignNotFoundError e não grava quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    await expect(
      createEncounter(campaignIdFixture, {
        name: 'Emboscada',
        monsters: [{ monsterId: goblinFixture.id, quantity: 1 }],
      }),
    ).rejects.toThrow(CampaignNotFoundError);
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });

  it('lança MonsterNotFoundError e não grava quando o monstro não é da campanha', async () => {
    findCampaignMonstersByIdsMock.mockResolvedValue([]);

    await expect(
      createEncounter(campaignIdFixture, {
        name: 'Emboscada',
        monsters: [{ monsterId: goblinFixture.id, quantity: 1 }],
      }),
    ).rejects.toThrow(MonsterNotFoundError);
    expect(insertEncounterMock).not.toHaveBeenCalled();
  });
});

const encounterId = '7e4f1a23-6c8d-4b9e-8f0a-1b2c3d4e5f60';

function resetAddMonstersMocks(): void {
  vi.resetAllMocks();
  findEncounterCombatantNamesMock.mockResolvedValue({
    campaignId: campaignIdFixture,
    combatants: [{ name: 'Goblin 1' }, { name: 'Goblin 2' }],
  });
  findCampaignMonstersByIdsMock.mockResolvedValue([goblinFixture]);
}

describe('addMonstersToEncounter — continuidade da numeração', () => {
  beforeEach(resetAddMonstersMocks);

  it('continua a numeração e põe as instâncias no fim da lista', async () => {
    await addMonstersToEncounter(encounterId, { monsterId: goblinFixture.id, quantity: 2 });

    expect(findCampaignMonstersByIdsMock).toHaveBeenCalledWith(campaignIdFixture, [
      goblinFixture.id,
    ]);
    const [calledEncounterId, { firstPosition, combatants }] =
      insertEncounterCombatantsMock.mock.calls[0];
    expect(calledEncounterId).toBe(encounterId);
    expect(firstPosition).toBe(2);
    expect(combatants.map(({ name }) => name)).toEqual(['Goblin 3', 'Goblin 4']);
    expect(combatants[0]).toMatchObject({ type: 'monster', templateId: goblinFixture.id });
  });

  it('começa em 1 quando o encontro não tem instâncias desse monstro', async () => {
    findEncounterCombatantNamesMock.mockResolvedValue({
      campaignId: campaignIdFixture,
      combatants: [{ name: 'Lobo 1' }],
    });

    await addMonstersToEncounter(encounterId, { monsterId: goblinFixture.id, quantity: 1 });

    const { firstPosition, combatants } = insertEncounterCombatantsMock.mock.calls[0][1];
    expect(firstPosition).toBe(1);
    expect(combatants.map(({ name }) => name)).toEqual(['Goblin 1']);
  });
});

describe('findLastInstanceNumber', () => {
  it('devolve o maior número, mesmo com uma instância do meio removida', () => {
    expect(findLastInstanceNumber(['Goblin 1', 'Goblin 3'], 'Goblin')).toBe(3);
  });

  it('ignora nomes que não são "<nome> N"', () => {
    const combatantNames = ['Goblin Chefe 7', 'Goblin', 'Goblin 2a', 'Lobo 5', 'Aragorn'];
    expect(findLastInstanceNumber(combatantNames, 'Goblin')).toBe(0);
  });
});

describe('addMonstersToEncounter — erros', () => {
  beforeEach(resetAddMonstersMocks);

  it('lança EncounterNotFoundError e não grava quando o encontro não existe', async () => {
    findEncounterCombatantNamesMock.mockResolvedValue(null);

    await expect(
      addMonstersToEncounter(encounterId, { monsterId: goblinFixture.id, quantity: 1 }),
    ).rejects.toThrow(EncounterNotFoundError);
    expect(insertEncounterCombatantsMock).not.toHaveBeenCalled();
  });

  it('lança MonsterNotFoundError e não grava quando o monstro não é da campanha', async () => {
    findCampaignMonstersByIdsMock.mockResolvedValue([]);

    await expect(
      addMonstersToEncounter(encounterId, { monsterId: goblinFixture.id, quantity: 1 }),
    ).rejects.toThrow(MonsterNotFoundError);
    expect(insertEncounterCombatantsMock).not.toHaveBeenCalled();
  });
});

describe('deleteEncounter', () => {
  beforeEach(() => vi.resetAllMocks());

  it('remove o encontro quando ele existe', async () => {
    findEncounterByIdMock.mockResolvedValue({ id: encounterId });
    deleteEncounterByIdMock.mockResolvedValue();

    await expect(deleteEncounter(encounterId)).resolves.toBeUndefined();
    expect(findEncounterByIdMock).toHaveBeenCalledWith(encounterId);
    expect(deleteEncounterByIdMock).toHaveBeenCalledWith(encounterId);
  });

  it('lança EncounterNotFoundError e não remove quando o encontro não existe', async () => {
    findEncounterByIdMock.mockResolvedValue(null);

    await expect(deleteEncounter(encounterId)).rejects.toThrow(EncounterNotFoundError);
    expect(deleteEncounterByIdMock).not.toHaveBeenCalled();
  });
});

const goblinCombatantId = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c61';
const pcCombatantId = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c52';
const goblinCombatant = {
  id: goblinCombatantId,
  type: 'monster',
  name: 'Goblin 1',
  initiative: 14,
  initiativeBonus: 2,
  ac: 15,
  maxHp: 7,
  currentHp: 3,
  tempHp: 0,
  speed: '9 m',
  conditions: ['Envenenado'],
  actions: [],
};
const newPc = { ...goblinCombatant, id: undefined, type: 'pc', name: 'Thorin', initiative: 18 };
const syncInput = { name: 'Emboscada', round: 2, turnIndex: 0, isActive: true };

function resetUpdateMocks(): void {
  vi.resetAllMocks();
  findEncounterCombatantTypesMock.mockResolvedValue({
    campaignId: campaignIdFixture,
    combatants: [
      { id: goblinCombatantId, type: 'monster' },
      { id: pcCombatantId, type: 'pc' },
    ],
  });
  findOtherActiveEncounterMock.mockResolvedValue(null);
}

describe('findInvalidCombatantIds', () => {
  const existing = [
    { id: goblinCombatantId, type: 'monster' },
    { id: pcCombatantId, type: 'pc' },
  ];

  it('aceita ids do encontro com o mesmo tipo e PJ sem id', () => {
    const combatants = [goblinCombatant, { ...newPc, id: pcCombatantId }, newPc];

    expect(findInvalidCombatantIds(combatants, existing)).toEqual([]);
  });

  it('recusa id de fora do encontro, tipo trocado e id repetido', () => {
    const combatants = [
      { ...goblinCombatant, id: encounterId },
      { ...goblinCombatant, id: pcCombatantId },
      goblinCombatant,
      goblinCombatant,
    ];

    expect(findInvalidCombatantIds(combatants, existing).map(({ field }) => field)).toEqual([
      'combatants.0.id',
      'combatants.1.id',
      'combatants.3.id',
    ]);
  });
});

describe('updateEncounter', () => {
  beforeEach(resetUpdateMocks);

  it('sincroniza o encontro quando não há outro ativo na campanha', async () => {
    const encounterInput = { ...syncInput, combatants: [goblinCombatant, newPc] };

    await updateEncounter(encounterId, encounterInput);

    expect(findOtherActiveEncounterMock).toHaveBeenCalledWith(campaignIdFixture, encounterId);
    expect(syncEncounterMock).toHaveBeenCalledWith(encounterId, encounterInput);
  });

  it('não procura outro encontro ativo quando isActive é false', async () => {
    await updateEncounter(encounterId, { ...syncInput, isActive: false, combatants: [] });

    expect(findOtherActiveEncounterMock).not.toHaveBeenCalled();
    expect(syncEncounterMock).toHaveBeenCalled();
  });

  it('lança EncounterNotFoundError quando o encontro não existe', async () => {
    findEncounterCombatantTypesMock.mockResolvedValue(null);

    await expect(updateEncounter(encounterId, { ...syncInput, combatants: [] })).rejects.toThrow(
      EncounterNotFoundError,
    );
    expect(syncEncounterMock).not.toHaveBeenCalled();
  });

  it('lança InvalidCombatantError quando um monstro não é do encontro', async () => {
    const strangerMonster = { ...goblinCombatant, id: encounterId };

    await expect(
      updateEncounter(encounterId, { ...syncInput, combatants: [strangerMonster] }),
    ).rejects.toThrow(InvalidCombatantError);
    expect(syncEncounterMock).not.toHaveBeenCalled();
  });

  it('lança ActiveEncounterConflictError quando outro encontro da campanha está ativo', async () => {
    findOtherActiveEncounterMock.mockResolvedValue({ id: campaignIdFixture });

    await expect(updateEncounter(encounterId, { ...syncInput, combatants: [] })).rejects.toThrow(
      ActiveEncounterConflictError,
    );
    expect(syncEncounterMock).not.toHaveBeenCalled();
  });
});
