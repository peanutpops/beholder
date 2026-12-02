import { z } from 'zod';
import { monsterActionSchema } from '../schemas/monster-action.schema.js';

// Mensagens em português porque o `details` do 400 chega à tela do mestre (contrato, "Padrão de Erro").
function requiredError(typeMessage: string) {
  return (issue: { input: unknown }) =>
    issue.input === undefined ? 'Campo obrigatório.' : typeMessage;
}

function requiredText(maxLength: number) {
  return z
    .string({ error: requiredError('Deve ser um texto.') })
    .trim()
    .min(1, { error: 'Campo obrigatório.' })
    .max(maxLength, { error: `Deve ter no máximo ${maxLength} caracteres.` });
}

function requiredInt() {
  return z.int({ error: requiredError('Deve ser um número inteiro.') });
}

const monsterSelectionShape = {
  monsterId: z.uuid({ error: requiredError('ID do monstro inválido.') }),
  quantity: requiredInt()
    .min(1, { error: 'Deve ser no mínimo 1.' })
    .max(20, { error: 'Deve ser no máximo 20.' }),
};

// Contrato, seção 6: name 1 a 100 caracteres; monsters com pelo menos 1 item; quantity de 1 a 20.
export const createEncounterSchema = z.object({
  name: requiredText(100),
  monsters: z
    .array(z.object(monsterSelectionShape, { error: 'Deve ser um objeto.' }), {
      error: requiredError('Deve ser uma lista.'),
    })
    .min(1, { error: 'Campo obrigatório.' }),
});

// POST /encounters/:id/monsters recebe um único item, com as mesmas regras de cada item de `monsters`.
export const addEncounterMonstersSchema = z.object(monsterSelectionShape);

// Contrato, seção 6 (Combatente): mesmas faixas do molde de monstro.
const initiativeBonusSchema = requiredInt()
  .min(-10, { error: 'Deve ser no mínimo -10.' })
  .max(20, { error: 'Deve ser no máximo 20.' });
const acSchema = requiredInt()
  .min(0, { error: 'Deve ser no mínimo 0.' })
  .max(50, { error: 'Deve ser no máximo 50.' });
const maxHpSchema = requiredInt()
  .min(1, { error: 'Deve ser no mínimo 1.' })
  .max(10000, { error: 'Deve ser no máximo 10000.' });

// Campos iguais para monstro e PJ. `templateId` fica de fora de propósito: é somente leitura
// (contrato, seção 5) e o z.object descarta chaves que não declara.
const combatantBaseShape = {
  name: requiredText(100),
  initiative: requiredInt().nullable().default(null),
  tempHp: requiredInt().min(0, { error: 'Deve ser no mínimo 0.' }).default(0),
  conditions: z
    .array(z.string({ error: 'Deve ser um texto.' }), { error: 'Deve ser uma lista.' })
    .default([]),
  actions: z.array(monsterActionSchema, { error: 'Deve ser uma lista.' }).default([]),
};

// Monstro: só atualiza instância que já existe (ADR-003), por isso o `id` é obrigatório.
const monsterCombatantSchema = z.object({
  ...combatantBaseShape,
  type: z.literal('monster'),
  id: z.uuid({ error: requiredError('ID do combatente inválido.') }),
  initiativeBonus: initiativeBonusSchema,
  ac: acSchema,
  maxHp: maxHpSchema,
  // PV ≤ 0 indica inconsciência, então não há mínimo.
  currentHp: requiredInt(),
  speed: requiredText(50),
});

// PJ: a HU04 só exige nome e iniciativa; sem `id`, o servidor cria o PJ.
const pcCombatantSchema = z.object({
  ...combatantBaseShape,
  type: z.literal('pc'),
  id: z.uuid({ error: 'ID do combatente inválido.' }).optional(),
  initiativeBonus: initiativeBonusSchema.nullable().default(null),
  ac: acSchema.nullable().default(null),
  maxHp: maxHpSchema.nullable().default(null),
  currentHp: requiredInt().nullable().default(null),
  speed: z
    .string({ error: 'Deve ser um texto.' })
    .trim()
    .max(50, { error: 'Deve ter no máximo 50 caracteres.' })
    .nullable()
    .default(null),
});

const combatantSchema = z.discriminatedUnion('type', [monsterCombatantSchema, pcCombatantSchema], {
  error: 'Deve ser "monster" ou "pc".',
});

// Contrato, seção 6: `turnIndex` aponta para uma posição de `combatants` (0 quando a lista é vazia).
export const updateEncounterSchema = z
  .object({
    name: requiredText(100),
    round: requiredInt().min(1, { error: 'Deve ser no mínimo 1.' }),
    turnIndex: requiredInt().min(0, { error: 'Deve ser no mínimo 0.' }),
    isActive: z.boolean({ error: requiredError('Deve ser verdadeiro ou falso.') }),
    combatants: z.array(combatantSchema, { error: requiredError('Deve ser uma lista.') }),
  })
  .refine(({ turnIndex, combatants }) => turnIndex < Math.max(combatants.length, 1), {
    path: ['turnIndex'],
    error: 'Deve ser menor que o número de combatentes.',
  });
