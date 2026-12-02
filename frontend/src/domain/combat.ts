import type { Combatant, Encounter } from './campaign';

// Rola 1d20 com crypto.getRandomValues (ADR-005). O viés do módulo é desprezível: 2^32 % 20 = 16.
export function rollD20(): number {
  const [randomValue] = crypto.getRandomValues(new Uint32Array(1));
  return (randomValue % 20) + 1;
}

// Maior iniciativa primeiro; quem ainda não tem iniciativa vai para o fim. O sort é estável,
// então empates mantêm a ordem atual da lista.
export function sortByInitiative(combatants: Combatant[]): Combatant[] {
  return [...combatants].sort(
    (first, second) =>
      (second.initiative ?? Number.NEGATIVE_INFINITY) -
      (first.initiative ?? Number.NEGATIVE_INFINITY),
  );
}

// PNJs recebem d20 + bônus; PJs mantêm a iniciativa informada pelo mestre (HU04).
// Rolar começa o combate: o turno volta ao primeiro da nova ordem e a rodada volta a 1.
export function rollInitiatives(encounter: Encounter, rollDie: () => number = rollD20): Encounter {
  const rolledCombatants = encounter.combatants.map((combatant) =>
    combatant.type === 'monster'
      ? { ...combatant, initiative: rollDie() + (combatant.initiativeBonus ?? 0) }
      : combatant,
  );
  return {
    ...encounter,
    combatants: sortByInitiative(rolledCombatants),
    turnIndex: 0,
    round: 1,
  };
}

// Ao passar do último participante, volta ao primeiro e começa uma nova rodada.
export function advanceTurn(encounter: Encounter): Encounter {
  if (encounter.combatants.length === 0) {
    return encounter;
  }
  const nextIndex = encounter.turnIndex + 1;
  if (nextIndex < encounter.combatants.length) {
    return { ...encounter, turnIndex: nextIndex };
  }
  return { ...encounter, turnIndex: 0, round: encounter.round + 1 };
}

export interface PcInput {
  name: string;
  initiative: number;
}

// O PJ entra sem id: o servidor cria o registro no PUT (contrato, seção 6). A lista é reordenada
// e o turno continua no mesmo combatente.
export function addPc(encounter: Encounter, pcInput: PcInput): Encounter {
  const pc: Combatant = {
    type: 'pc',
    templateId: null,
    name: pcInput.name,
    initiative: pcInput.initiative,
    initiativeBonus: null,
    ac: null,
    maxHp: null,
    currentHp: null,
    tempHp: 0,
    speed: null,
    conditions: [],
    actions: [],
  };
  const currentCombatant = encounter.combatants[encounter.turnIndex];
  const combatants = sortByInitiative([...encounter.combatants, pc]);
  const turnIndex = currentCombatant ? combatants.indexOf(currentCombatant) : 0;
  return { ...encounter, combatants, turnIndex };
}

export function endCombat(encounter: Encounter): Encounter {
  return { ...encounter, isActive: false };
}
