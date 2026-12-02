import { z } from 'zod';

// Mensagens em português porque o `details` do 400 chega à tela do mestre (contrato, "Padrão de Erro").
function isMissing(input: unknown): boolean {
  return input === undefined;
}

const encounterMonsterSchema = z.object(
  {
    monsterId: z.uuid({
      error: (issue) => (isMissing(issue.input) ? 'Campo obrigatório.' : 'ID do monstro inválido.'),
    }),
    quantity: z
      .int({
        error: (issue) =>
          isMissing(issue.input) ? 'Campo obrigatório.' : 'Deve ser um número inteiro.',
      })
      .min(1, { error: 'Deve ser no mínimo 1.' })
      .max(20, { error: 'Deve ser no máximo 20.' }),
  },
  { error: 'Deve ser um objeto.' },
);

// Contrato, seção 6: name 1 a 100 caracteres; monsters com 1 a 20 itens; quantity de 1 a 20.
export const createEncounterSchema = z.object({
  name: z
    .string({
      error: (issue) => (isMissing(issue.input) ? 'Campo obrigatório.' : 'Deve ser um texto.'),
    })
    // Mesmo tratamento dos outros nomes: um nome só com espaços não identifica o encontro na tela.
    .trim()
    .min(1, { error: 'Campo obrigatório.' })
    .max(100, { error: 'Deve ter no máximo 100 caracteres.' }),
  monsters: z
    .array(encounterMonsterSchema, {
      error: (issue) => (isMissing(issue.input) ? 'Campo obrigatório.' : 'Deve ser uma lista.'),
    })
    // Lista vazia conta como campo vazio ("Campo obrigatório.", contrato, "Padrão de Erro").
    .min(1, { error: 'Campo obrigatório.' })
    // Com quantity ≤ 20, o teto é 400 instâncias: evita que um corpo de 100 kB gere milhares de linhas num só create.
    .max(20, { error: 'Deve ter no máximo 20 itens.' }),
});
