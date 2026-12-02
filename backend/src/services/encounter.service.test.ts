import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import { insertEncounter } from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds } from '../repositories/monster.repository.js';
import { campaignIdFixture, goblinFixture } from '../test-fixtures/monster.fixture.js';
import { createEncounter } from './encounter.service.js';

vi.mock('../repositories/campaign.repository.js', () => ({ findCampaignById: vi.fn() }));
vi.mock('../repositories/monster.repository.js', () => ({ findCampaignMonstersByIds: vi.fn() }));
vi.mock('../repositories/encounter.repository.js', () => ({ insertEncounter: vi.fn() }));

const findCampaignByIdMock = vi.mocked(findCampaignById);
const findCampaignMonstersByIdsMock = vi.mocked(findCampaignMonstersByIds);
const insertEncounterMock = vi.mocked(insertEncounter);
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
