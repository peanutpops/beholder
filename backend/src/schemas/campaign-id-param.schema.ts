import { z } from 'zod';

// Contrato, "Especificações Gerais": um `:id` de campanha fora do formato UUID gera "ID da campanha inválido.".
export const campaignIdParamSchema = z.object({
  id: z.uuid({ error: 'ID da campanha inválido.' }),
});
