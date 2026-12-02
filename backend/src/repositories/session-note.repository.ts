import { prisma } from './prisma-client.js';

export interface UpdateSessionNoteInput {
  title: string;
  content: string;
}

export interface SessionNote {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
}

export async function updateSessionNoteById(
  id: string,
  noteInput: UpdateSessionNoteInput,
): Promise<SessionNote | null> {
  const existingNote = await prisma.sessionNote.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existingNote) {
    return null;
  }

  return prisma.sessionNote.update({
    where: { id },
    data: {
      title: noteInput.title,
      content: noteInput.content,
    },
    select: {
      id: true,
      title: true,
      content: true,
      createdAt: true,
    },
  });
}

// `deleteMany` devolve a contagem em vez de lançar erro (como `delete` faz com P2025),
// então "não existe" vira `false` e a decisão de responder 404 fica com o service.
export async function deleteSessionNoteById(id: string): Promise<boolean> {
  const { count } = await prisma.sessionNote.deleteMany({ where: { id } });
  return count > 0;
}
