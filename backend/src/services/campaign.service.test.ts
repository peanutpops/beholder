import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findAllCampaigns } from '../repositories/campaign.repository.js';
import { listCampaigns } from './campaign.service.js';

vi.mock('../repositories/campaign.repository.js', () => ({ findAllCampaigns: vi.fn() }));

const findAllCampaignsMock = vi.mocked(findAllCampaigns);

describe('listCampaigns', () => {
  beforeEach(() => {
    findAllCampaignsMock.mockReset();
  });

  it('devolve as campanhas encontradas pelo repositório', async () => {
    const campaigns = [
      {
        id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40',
        name: 'A Maldição de Strahd',
        system: 'D&D 5e',
        updatedAt: new Date('2026-11-30T20:00:00.000Z'),
      },
    ];
    findAllCampaignsMock.mockResolvedValue(campaigns);

    await expect(listCampaigns()).resolves.toEqual(campaigns);
  });

  it('devolve lista vazia quando não há campanhas', async () => {
    findAllCampaignsMock.mockResolvedValue([]);

    await expect(listCampaigns()).resolves.toEqual([]);
  });

  it('propaga o erro do repositório', async () => {
    findAllCampaignsMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(listCampaigns()).rejects.toThrow('conexão recusada');
  });
});
