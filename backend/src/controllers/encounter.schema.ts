import { z } from 'zod';

// Mensagens em português porque o `details` do 400 chega à tela do mestre (contrato, "Padrão de Erro").
function requiredError(typeMessage: string) {
  return (issue: { input: unknown }) =>
    issue.input === undefined ? 'Campo obrigatório.' : typeMessage;
}

const monsterSelectionShape = {
  monsterId: z.uuid({ error: requiredError('ID do monstro inválido.') }),
  quantity: z
    .int({ error: requiredError('Deve ser um número inteiro.') })
    .min(1, { error: 'Deve ser no mínimo 1.' })
    .max(20, { error: 'Deve ser no máximo 20.' }),
};

// Contrato, seção 6: name 1 a 100 caracteres; monsters com pelo menos 1 item; quantity de 1 a 20.
export const createEncounterSchema = z.object({
  name: z
    .string({ error: requiredError('Deve ser um texto.') })
    .trim()
    .min(1, { error: 'Campo obrigatório.' })
    .max(100, { error: 'Deve ter no máximo 100 caracteres.' }),
  monsters: z
    .array(z.object(monsterSelectionShape, { error: 'Deve ser um objeto.' }), {
      error: requiredError('Deve ser uma lista.'),
    })
    .min(1, { error: 'Campo obrigatório.' }),
});

// POST /encounters/:id/monsters recebe um único item, com as mesmas regras de cada item de `monsters`.
export const addEncounterMonstersSchema = z.object(monsterSelectionShape);
