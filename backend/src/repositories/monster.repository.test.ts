import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteMonsterById,
  findCampaignMonstersByIds,
  findMonsterById,
} from './monster.repository.js';
import { prisma } from './prisma-client.js';

// Sem banco (Etapa 4 pendente), validamos a consulta montada para o Prisma.
vi.mock('./prisma-client.js', () => ({
  prisma: {
    monster: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

const findUniqueMock = vi.mocked(prisma.monster.findUnique);
const findManyMock = vi.mocked(prisma.monster.findMany);
const deleteMock = vi.mocked(prisma.monster.delete);
const monsterId = '5a2e7c90-1d4b-4e8f-9c3a-6b7d8e9f0a12';

describe('findMonsterById', () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
    findUniqueMock.mockResolvedValue(null as never);
  });

  it('busca apenas o id do monstro pelo identificador', async () => {
    await findMonsterById(monsterId);

    expect(findUniqueMock).toHaveBeenCalledWith({
      where: { id: monsterId },
      select: { id: true },
    });
  });

  it('devolve null quando o monstro não existe', async () => {
    await expect(findMonsterById(monsterId)).resolves.toBeNull();
  });
});

describe('deleteMonsterById', () => {
  beforeEach(() => {
    deleteMock.mockReset();
    deleteMock.mockResolvedValue({ id: monsterId } as never);
  });

  it('remove apenas o molde em monsters para preservar snapshots via ON DELETE SET NULL', async () => {
    await deleteMonsterById(monsterId);

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: monsterId } });
  });
});

describe('findCampaignMonstersByIds', () => {
  beforeEach(() => {
    findManyMock.mockReset();
    findManyMock.mockResolvedValue([] as never);
  });

  it('filtra pelos ids e pela campanha, para não trazer moldes de outra campanha', async () => {
    const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

    await findCampaignMonstersByIds(campaignId, [monsterId]);

    expect(findManyMock).toHaveBeenCalledTimes(1);
    expect(findManyMock.mock.calls[0][0]?.where).toEqual({
      campaignId,
      id: { in: [monsterId] },
    });
  });
});
