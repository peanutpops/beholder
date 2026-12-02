import { prisma } from './prisma-client.js';

export interface SessionNoteInput {
  title: string;
  content: string;
}

export interface SessionNote {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
}

// `createdAt` vem do `@default(now())` do banco: a HU01 pede a nota "salva com a data atual" do servidor.
export async function insertSessionNote(
  campaignId: string,
  noteInput: SessionNoteInput,
): Promise<SessionNote> {
  return prisma.sessionNote.create({
    data: {
      campaignId,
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

export async function updateSessionNoteById(
  id: string,
  noteInput: SessionNoteInput,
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
