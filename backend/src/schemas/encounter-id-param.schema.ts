import { z } from 'zod';

// Contrato, "Especificações Gerais": cada recurso tem a própria mensagem para `:id` fora do formato UUID.
export const encounterIdParamSchema = z.object({
  id: z.uuid({ error: 'ID do encontro inválido.' }),
});
