import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById, type EncounterDetails } from '../repositories/campaign.repository.js';
import { insertEncounter, type NewCombatant } from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds, type Monster } from '../repositories/monster.repository.js';

export interface CreateEncounterInput {
  name: string;
  monsters: { monsterId: string; quantity: number }[];
}

// ADR-003 (Snapshot): a instância guarda a própria cópia das estatísticas do molde,
// então editar ou apagar o molde depois não altera o encontro.
function snapshotMonster(monster: Monster, combatantName: string): NewCombatant {
  return {
    type: 'monster',
    templateId: monster.id,
    name: combatantName,
    // A iniciativa é rolada no cliente ao iniciar o combate (ADR-005, HU04).
    initiative: null,
    initiativeBonus: monster.initiativeBonus,
    ac: monster.ac,
    maxHp: monster.maxHp,
    currentHp: monster.maxHp,
    tempHp: 0,
    speed: monster.speed,
    conditions: [],
    actions: monster.actions,
  };
}

// Numeração por nome (HU03B: "Goblin 1", "Goblin 2"...), para não repetir nomes no rastreador.
function buildMonsterCombatants(
  selections: CreateEncounterInput['monsters'],
  monstersById: Map<string, Monster>,
): NewCombatant[] {
  const instanceCountByName = new Map<string, number>();

  return selections.flatMap(({ monsterId, quantity }) => {
    const monster = monstersById.get(monsterId);
    if (!monster) {
      throw new MonsterNotFoundError();
    }

    return Array.from({ length: quantity }, () => {
      const instanceNumber = (instanceCountByName.get(monster.name) ?? 0) + 1;
      instanceCountByName.set(monster.name, instanceNumber);
      return snapshotMonster(monster, `${monster.name} ${instanceNumber}`);
    });
  });
}

export async function createEncounter(
  campaignId: string,
  encounterInput: CreateEncounterInput,
): Promise<EncounterDetails> {
  const existingCampaign = await findCampaignById(campaignId);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  // Só voltam moldes desta campanha (isolamento, ADR-007): um monsterId de outra campanha vira 404.
  const monsterIds = encounterInput.monsters.map(({ monsterId }) => monsterId);
  const monsters = await findCampaignMonstersByIds(campaignId, monsterIds);
  const monstersById = new Map(monsters.map((monster) => [monster.id, monster]));

  const combatants = buildMonsterCombatants(encounterInput.monsters, monstersById);
  return insertEncounter(campaignId, { name: encounterInput.name, combatants });
}
