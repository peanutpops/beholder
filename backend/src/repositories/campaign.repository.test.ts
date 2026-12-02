import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findCampaignDetailsById } from './campaign.repository.js';
import { prisma } from './prisma-client.js';

// Sem banco (Etapa 4 pendente), a ordenação só pode ser verificada na consulta montada para o Prisma.
vi.mock('./prisma-client.js', () => ({
  prisma: { campaign: { findUnique: vi.fn() } },
}));

const findUniqueMock = vi.mocked(prisma.campaign.findUnique);
const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

describe('findCampaignDetailsById', () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
    findUniqueMock.mockResolvedValue(null as never);
  });

  it('busca a campanha pelo id em uma única consulta', async () => {
    await findCampaignDetailsById(campaignId);

    expect(findUniqueMock).toHaveBeenCalledTimes(1);
    expect(findUniqueMock.mock.calls[0][0].where).toEqual({ id: campaignId });
  });

  it('pede os combatentes de cada encontro ordenados por position', async () => {
    await findCampaignDetailsById(campaignId);

    const { select } = findUniqueMock.mock.calls[0][0];
    expect(select?.encounters).toMatchObject({
      select: { combatants: { orderBy: { position: 'asc' } } },
    });
  });

  it('devolve null quando o Prisma não encontra a campanha', async () => {
    await expect(findCampaignDetailsById(campaignId)).resolves.toBeNull();
  });
});
