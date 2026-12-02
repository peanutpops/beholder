import { z } from 'zod';

// Mensagens em português porque o `details` do 400 chega à tela do mestre (contrato, "Padrão de Erro").
function requiredText(maxLength: number) {
  return z
    .string({
      error: (issue) => (issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser um texto.'),
    })
    .trim()
    .min(1, { error: 'Campo obrigatório.' })
    .max(maxLength, { error: `Deve ter no máximo ${maxLength} caracteres.` });
}

function requiredInt() {
  return z.int({
    error: (issue) =>
      issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser um número inteiro.',
  });
}

const monsterActionSchema = z.object({
  name: requiredText(100),
  attackBonus: z.int({ error: 'Deve ser um número inteiro.' }).optional(),
  damageFormula: z
    .string({ error: 'Deve ser um texto.' })
    .trim()
    .regex(/^\d+d\d+([+-]\d+)?$/, {
      error: 'Deve seguir o padrão XdY+Z (ex.: 1d6+2).',
    })
    .optional(),
  description: z.string({ error: 'Deve ser um texto.' }).optional(),
});

// Contrato, seção 6: regras de validação compartilhadas entre POST /campaigns/:id/monsters e PUT /monsters/:id.
export const upsertMonsterSchema = z.object({
  name: requiredText(100),
  ac: requiredInt()
    .min(0, { error: 'Deve ser no mínimo 0.' })
    .max(50, { error: 'Deve ser no máximo 50.' }),
  maxHp: requiredInt().min(1, { error: 'Deve ser no mínimo 1.' }),
  speed: requiredText(50),
  initiativeBonus: requiredInt()
    .min(-10, { error: 'Deve ser no mínimo -10.' })
    .max(20, { error: 'Deve ser no máximo 20.' }),
  actions: z.array(monsterActionSchema, {
    error: (issue) => (issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser uma lista.'),
  }),
});
