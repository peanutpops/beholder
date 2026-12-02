import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import { MonsterNotFoundError } from '../errors/monster-not-found-error.js';
import { findCampaignById } from '../repositories/campaign.repository.js';
import {
  insertEncounter,
  type Encounter,
  type NewCombatant,
} from '../repositories/encounter.repository.js';
import { findCampaignMonstersByIds, type Monster } from '../repositories/monster.repository.js';

export interface EncounterMonsterSelection {
  monsterId: string;
  quantity: number;
}

export interface CreateEncounterInput {
  name: string;
  monsters: EncounterMonsterSelection[];
}

// Limite de `combatants.name` (varchar(100) na modelagem).
const maxCombatantNameLength = 100;

// O sufixo " N" tem de caber nos 100 caracteres; um molde com nome longo perde o fim do nome, não o número.
export function buildCombatantName(monsterName: string, instanceNumber: number): string {
  const suffix = ` ${instanceNumber}`;
  const baseName = monsterName.slice(0, maxCombatantNameLength - suffix.length).trimEnd();
  return `${baseName}${suffix}`;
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

// Numeração por nome (HU03B: "Goblin 1", "Goblin 2"...): o contador é do nome, não do molde,
// para que dois itens com o mesmo monstro ou dois moldes homônimos não gerem nomes repetidos.
function buildMonsterCombatants(
  selections: EncounterMonsterSelection[],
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
      return snapshotMonster(monster, buildCombatantName(monster.name, instanceNumber));
    });
  });
}

// Só entram moldes da própria campanha (isolamento, ADR-007): um `monsterId` de outra campanha
// não volta na busca e cai no mesmo 404 de um monstro inexistente.
async function findSelectedMonsters(
  campaignId: string,
  selections: EncounterMonsterSelection[],
): Promise<Map<string, Monster>> {
  const uniqueMonsterIds = [...new Set(selections.map(({ monsterId }) => monsterId))];
  const monsters = await findCampaignMonstersByIds(campaignId, uniqueMonsterIds);
  return new Map(monsters.map((monster) => [monster.id, monster]));
}

export async function createEncounter(
  campaignId: string,
  encounterInput: CreateEncounterInput,
): Promise<Encounter> {
  const existingCampaign = await findCampaignById(campaignId);
  if (!existingCampaign) {
    throw new CampaignNotFoundError();
  }

  const monstersById = await findSelectedMonsters(campaignId, encounterInput.monsters);
  const combatants = buildMonsterCombatants(encounterInput.monsters, monstersById);

  return insertEncounter(campaignId, { name: encounterInput.name, combatants });
}
