import { describe, expect, it } from 'vitest';
import { goblinFixture, goblinInputFixture } from '../test-fixtures/campaign.fixture';
import { EMPTY_ACTION, toMonsterFormValues, toMonsterInput } from './monster-form-values';

describe('toMonsterFormValues', () => {
  it('começa com os campos vazios e sem ações para um monstro novo', () => {
    expect(toMonsterFormValues(null)).toEqual({
      name: '',
      ac: '',
      maxHp: '',
      speed: '',
      initiativeBonus: '',
      actions: [],
    });
  });

  it('converte os números do monstro em texto e os opcionais ausentes em vazio', () => {
    const monster = { ...goblinFixture, actions: [{ name: 'Mordida' }] };

    expect(toMonsterFormValues(monster)).toMatchObject({
      ac: '15',
      maxHp: '7',
      initiativeBonus: '2',
      actions: [{ ...EMPTY_ACTION, name: 'Mordida' }],
    });
  });
});

describe('toMonsterInput', () => {
  it('ida e volta: um monstro salvo volta ao mesmo corpo de POST/PUT', () => {
    expect(toMonsterInput(toMonsterFormValues(goblinFixture))).toEqual(goblinInputFixture);
  });

  it('omite os números vazios, para a API responder "Campo obrigatório."', () => {
    const monsterInput = toMonsterInput({ ...toMonsterFormValues(null), name: 'Lobo' });

    expect(JSON.parse(JSON.stringify(monsterInput))).toEqual({
      name: 'Lobo',
      speed: '',
      actions: [],
    });
  });

  it('omite os campos opcionais vazios da ação, sem nunca mandar null', () => {
    const monsterInput = toMonsterInput({
      ...toMonsterFormValues(null),
      actions: [{ name: 'Mordida', attackBonus: ' ', damageFormula: '', description: '' }],
    });

    expect(JSON.stringify(monsterInput)).not.toContain('null');
    expect(JSON.parse(JSON.stringify(monsterInput)).actions).toEqual([{ name: 'Mordida' }]);
  });

  it('não converte vazio em 0 (uma CA vazia não pode virar CA 0)', () => {
    const monsterInput = toMonsterInput({ ...toMonsterFormValues(null), ac: '', maxHp: '0' });

    expect(monsterInput.ac).toBeUndefined();
    expect(monsterInput.maxHp).toBe(0);
  });
});
