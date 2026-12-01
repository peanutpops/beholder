import { prisma } from './prisma-client.js';

// `deleteMany` devolve a contagem em vez de lançar erro (como `delete` faz com P2025),
// então "não existe" vira `false` e a decisão de responder 404 fica com o service.
export async function deleteSessionNoteById(id: string): Promise<boolean> {
  const { count } = await prisma.sessionNote.deleteMany({ where: { id } });
  return count > 0;
}
