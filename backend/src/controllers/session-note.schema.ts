import { z } from 'zod';

// Mensagens em português porque o `details` do 400 chega à tela do mestre (contrato, "Padrão de Erro").
function requiredString() {
  return z.string({
    error: (issue) => (issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser um texto.'),
  });
}

// Contrato, seção 6: title 1 a 150 caracteres (obrigatório); content até 10.000 caracteres (obrigatório, pode ser vazio).
export const upsertSessionNoteSchema = z.object({
  title: requiredString()
    .trim()
    .min(1, { error: 'Campo obrigatório.' })
    .max(150, { error: 'Deve ter no máximo 150 caracteres.' }),
  content: requiredString().max(10000, { error: 'Deve ter no máximo 10000 caracteres.' }),
});
