import { z } from 'zod';

// Regra do contrato (seção 6): todo `:id` de rota deve ser um UUID válido.
export const idParamSchema = z.object({
  id: z.uuid({ error: 'O id deve ser um UUID válido.' }),
});
