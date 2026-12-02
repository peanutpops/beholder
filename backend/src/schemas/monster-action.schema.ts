import { z } from 'zod';

// Contrato, seção 6: `XdY`, `XdY+Z` ou `XdY-Z`, com X e Y ≥ 1 e `d` minúsculo (`0d6` e `1d0` não existem no jogo).
// O DiceParser do frontend (ADR-005) usa a mesma forma.
const damageFormulaPattern = /^[1-9]\d*d[1-9]\d*([+-]\d+)?$/;

// Usado pelo molde (POST/PUT de monstro) e pelos combatentes do PUT /encounters/:id,
// porque o contrato dá às ações do combatente as mesmas regras das ações do monstro.
export const monsterActionSchema = z.object(
  {
    name: z
      .string({
        error: (issue) => (issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser um texto.'),
      })
      .trim()
      .min(1, { error: 'Campo obrigatório.' })
      .max(100, { error: 'Deve ter no máximo 100 caracteres.' }),
    attackBonus: z
      .int({ error: 'Deve ser um número inteiro.' })
      .min(-10, { error: 'Deve ser no mínimo -10.' })
      .max(30, { error: 'Deve ser no máximo 30.' })
      .optional(),
    damageFormula: z
      .string({ error: 'Deve ser um texto.' })
      .trim()
      .regex(damageFormulaPattern, {
        error: 'Deve seguir o padrão XdY+Z (ex.: 1d6+2).',
      })
      .optional(),
    description: z
      .string({ error: 'Deve ser um texto.' })
      .max(1000, { error: 'Deve ter no máximo 1000 caracteres.' })
      .optional(),
  },
  { error: 'Deve ser um objeto.' },
);
