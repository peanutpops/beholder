import { describe, expect, it } from 'vitest';
import type { Encounter } from './campaign';
import { activeEncounterFixture, pcCombatantFixture } from '../test-fixtures/campaign.fixture';
import {
  addPc,
  advanceTurn,
  endCombat,
  rollD20,
  rollInitiatives,
  sortByInitiative,
} from './combat';

const [goblin1, goblin2] = activeEncounterFixture.combatants;

function namesOf(encounter: Encounter) {
  return encounter.combatants.map((combatant) => combatant.name);
}

describe('rollD20', () => {
  it('sempre devolve um inteiro de 1 a 20', () => {
    for (let roll = 0; roll < 500; roll++) {
      const result = rollD20();
      expect(Number.isInteger(result)).toBe(true);
      expect(result).toBeGreaterThanOrEqual(1);
      expect(result).toBeLessThanOrEqual(20);
    }
  });
});

describe('sortByInitiative', () => {
  it('ordena da maior para a menor, deixa sem iniciativa no fim e mantém empates na ordem', () => {
    const sorted = sortByInitiative([
      { ...goblin1, initiative: null },
      { ...goblin2, initiative: 10 },
      { ...pcCombatantFixture, initiative: 18 },
      { ...goblin1, name: 'Lobo 1', initiative: 10 },
    ]);

    expect(sorted.map((combatant) => combatant.name)).toEqual([
      'Elara',
      'Goblin 2',
      'Lobo 1',
      'Goblin 1',
    ]);
  });
});

describe('rollInitiatives', () => {
  it('soma d20 + bônus nos PNJs, mantém a do PJ, ordena e reinicia turno e rodada', () => {
    const rolls = [3, 17];
    const encounter = { ...activeEncounterFixture, turnIndex: 2, round: 4 };

    const rolled = rollInitiatives(encounter, () => rolls.shift()!);

    expect(rolled.combatants.map(({ name, initiative }) => [name, initiative])).toEqual([
      ['Goblin 2', 19],
      ['Elara', 15],
      ['Goblin 1', 5],
    ]);
    expect(rolled).toMatchObject({ turnIndex: 0, round: 1 });
  });
});

describe('advanceTurn', () => {
  it('avança para o próximo participante na mesma rodada', () => {
    expect(advanceTurn(activeEncounterFixture)).toMatchObject({ turnIndex: 1, round: 1 });
  });

  it('depois do último, volta ao primeiro e soma 1 à rodada', () => {
    const lastTurn = { ...activeEncounterFixture, turnIndex: 2, round: 3 };

    expect(advanceTurn(lastTurn)).toMatchObject({ turnIndex: 0, round: 4 });
  });

  it('sem participantes, não muda nada', () => {
    const emptyEncounter = { ...activeEncounterFixture, combatants: [] };

    expect(advanceTurn(emptyEncounter)).toBe(emptyEncounter);
  });
});

describe('addPc', () => {
  it('cria o PJ sem id e sem estatísticas, na posição da iniciativa', () => {
    const encounter = {
      ...activeEncounterFixture,
      combatants: [
        { ...goblin1, initiative: 20 },
        { ...goblin2, initiative: 8 },
      ],
    };

    const updated = addPc(encounter, { name: 'Thorin', initiative: 12 });

    expect(namesOf(updated)).toEqual(['Goblin 1', 'Thorin', 'Goblin 2']);
    expect(updated.combatants[1]).toMatchObject({
      type: 'pc',
      templateId: null,
      initiative: 12,
      ac: null,
      tempHp: 0,
    });
    expect(updated.combatants[1]).not.toHaveProperty('id');
  });

  it('mantém o turno no mesmo combatente quando a lista é reordenada', () => {
    const encounter = {
      ...activeEncounterFixture,
      combatants: [
        { ...goblin1, initiative: 20 },
        { ...goblin2, initiative: 8 },
      ],
      turnIndex: 1,
    };

    const updated = addPc(encounter, { name: 'Thorin', initiative: 12 });

    expect(updated.combatants[updated.turnIndex].name).toBe('Goblin 2');
  });
});

describe('endCombat', () => {
  it('desativa o encontro', () => {
    expect(endCombat(activeEncounterFixture).isActive).toBe(false);
  });
});
