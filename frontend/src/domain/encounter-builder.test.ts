import { describe, expect, it } from 'vitest';
import { goblinFixture, wolfFixture } from '../test-fixtures/campaign.fixture';
import {
  addToDraft,
  filterMonstersByName,
  parseQuantity,
  removeFromDraft,
} from './encounter-builder';

const ogre = { ...goblinFixture, id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', name: 'Ôgro' };

describe('filterMonstersByName', () => {
  const monsters = [goblinFixture, wolfFixture, ogre];

  it('mantém só os monstros cujo nome contém o texto', () => {
    expect(filterMonstersByName(monsters, 'gob')).toEqual([goblinFixture]);
  });

  it('ignora maiúsculas, acentos e espaços nas pontas', () => {
    expect(filterMonstersByName(monsters, '  OGRO ')).toEqual([ogre]);
  });

  it('devolve todos quando a busca está vazia', () => {
    expect(filterMonstersByName(monsters, '')).toEqual(monsters);
  });

  it('devolve lista vazia quando nada combina', () => {
    expect(filterMonstersByName(monsters, 'dragão')).toEqual([]);
  });
});

describe('parseQuantity', () => {
  it('aceita inteiros de 1 em diante', () => {
    expect(parseQuantity('3')).toBe(3);
    expect(parseQuantity(' 2 ')).toBe(2);
  });

  it.each(['', '  ', '0', '-1', '1.5', 'abc'])('recusa "%s"', (quantityText) => {
    expect(parseQuantity(quantityText)).toBeNull();
  });
});

describe('addToDraft e removeFromDraft', () => {
  const goblinEntry = { monsterId: goblinFixture.id, quantity: 2 };
  const wolfEntry = { monsterId: wolfFixture.id, quantity: 1 };

  it('acrescenta um monstro novo ao fim da lista', () => {
    expect(addToDraft([goblinEntry], wolfEntry)).toEqual([goblinEntry, wolfEntry]);
  });

  it('soma a quantidade quando o monstro já está na lista, sem alterar a original', () => {
    const draft = [goblinEntry, wolfEntry];

    expect(addToDraft(draft, { monsterId: goblinFixture.id, quantity: 3 })).toEqual([
      { monsterId: goblinFixture.id, quantity: 5 },
      wolfEntry,
    ]);
    expect(draft[0].quantity).toBe(2);
  });

  it('remove só o monstro pedido', () => {
    expect(removeFromDraft([goblinEntry, wolfEntry], goblinFixture.id)).toEqual([wolfEntry]);
  });
});
