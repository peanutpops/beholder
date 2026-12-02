import type { Monster, MonsterInput } from '../domain/campaign';

// Os campos do formulário guardam texto, como os <input> devolvem; a conversão acontece só no envio.
export interface ActionFormValues {
  name: string;
  attackBonus: string;
  damageFormula: string;
  description: string;
}

export interface MonsterFormValues {
  name: string;
  ac: string;
  maxHp: string;
  speed: string;
  initiativeBonus: string;
  actions: ActionFormValues[];
}

export const EMPTY_ACTION: ActionFormValues = {
  name: '',
  attackBonus: '',
  damageFormula: '',
  description: '',
};

export function toMonsterFormValues(monster: Monster | null): MonsterFormValues {
  if (!monster) {
    return { name: '', ac: '', maxHp: '', speed: '', initiativeBonus: '', actions: [] };
  }
  return {
    name: monster.name,
    ac: String(monster.ac),
    maxHp: String(monster.maxHp),
    speed: monster.speed,
    initiativeBonus: String(monster.initiativeBonus),
    actions: monster.actions.map((action) => ({
      name: action.name,
      attackBonus: action.attackBonus === undefined ? '' : String(action.attackBonus),
      damageFormula: action.damageFormula ?? '',
      description: action.description ?? '',
    })),
  };
}

// Vazio vira undefined, que o JSON omite: o contrato recusa `null` nos campos opcionais
// e responde "Campo obrigatório." quando falta um obrigatório.
function toOptionalNumber(value: string): number | undefined {
  return value.trim() === '' ? undefined : Number(value);
}

function toOptionalText(value: string): string | undefined {
  return value.trim() === '' ? undefined : value;
}

export function toMonsterInput(formValues: MonsterFormValues): MonsterInput {
  return {
    name: formValues.name,
    ac: toOptionalNumber(formValues.ac),
    maxHp: toOptionalNumber(formValues.maxHp),
    speed: formValues.speed,
    initiativeBonus: toOptionalNumber(formValues.initiativeBonus),
    actions: formValues.actions.map((action) => ({
      name: action.name,
      attackBonus: toOptionalNumber(action.attackBonus),
      damageFormula: toOptionalText(action.damageFormula),
      description: toOptionalText(action.description),
    })),
  };
}
