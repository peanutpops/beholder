import { z } from 'zod';

// Mensagens em português porque o `details` do 400 chega à tela do mestre (contrato, "Padrão de Erro").
function requiredText(maxLength: number) {
  return (
    z
      .string({
        error: (issue) => (issue.input === undefined ? 'Campo obrigatório.' : 'Deve ser um texto.'),
      })
      // Um nome só com espaços não identifica a campanha na tela; o valor gravado também sai sem espaços nas pontas.
      .trim()
      .min(1, { error: 'Campo obrigatório.' })
      .max(maxLength, { error: `Deve ter no máximo ${maxLength} caracteres.` })
  );
}

// Contrato, seção 6: name 1 a 100 caracteres, system 1 a 50 (mesmos limites do varchar na modelagem).
export const createCampaignSchema = z.object({
  name: requiredText(100),
  system: requiredText(50),
});
