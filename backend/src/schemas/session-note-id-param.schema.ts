import { z } from 'zod';

// Contrato, "Especificações Gerais": cada recurso tem a própria mensagem para `:id` fora do formato UUID.
export const sessionNoteIdParamSchema = z.object({
  id: z.uuid({ error: 'ID da nota inválido.' }),
});
