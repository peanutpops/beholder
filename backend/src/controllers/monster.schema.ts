import { z } from 'zod';
import { monsterActionSchema } from '../schemas/monster-action.schema.js';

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

// Contrato, seção 6: regras de validação compartilhadas entre POST /campaigns/:id/monsters e PUT /monsters/:id.
export const upsertMonsterSchema = z.object({
  name: requiredText(100),
  ac: requiredInt()
    .min(0, { error: 'Deve ser no mínimo 0.' })
    .max(50, { error: 'Deve ser no máximo 50.' }),
  // Teto de 10.000 PV: acima do maior monstro do SRD (Tarrasque, 676) e bem abaixo do limite do `integer` do PostgreSQL.
  maxHp: requiredInt()
    .min(1, { error: 'Deve ser no mínimo 1.' })
    .max(10000, { error: 'Deve ser no máximo 10000.' }),
  speed: requiredText(50),
  initiativeBonus: requiredInt()
    .min(-10, { error: 'Deve ser no mínimo -10.' })
    .max(20, { error: 'Deve ser no máximo 20.' }),
  actions: z.array(monsterActionSchema, {
    error: (issue) => (issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser uma lista.'),
  }),
});
