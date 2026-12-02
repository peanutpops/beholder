import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteCampaignById,
  findAllCampaigns,
  findCampaignById,
  findCampaignDetailsById,
  insertCampaign,
} from '../repositories/campaign.repository.js';
import { CampaignNotFoundError } from '../errors/campaign-not-found-error.js';
import {
  createCampaign,
  deleteCampaign,
  getCampaignDetails,
  listCampaigns,
} from './campaign.service.js';
import { campaignDetailsFixture } from '../test-fixtures/campaign-details.fixture.js';

vi.mock('../repositories/campaign.repository.js', () => ({
  findAllCampaigns: vi.fn(),
  findCampaignById: vi.fn(),
  findCampaignDetailsById: vi.fn(),
  deleteCampaignById: vi.fn(),
  insertCampaign: vi.fn(),
}));

const findAllCampaignsMock = vi.mocked(findAllCampaigns);
const findCampaignByIdMock = vi.mocked(findCampaignById);
const deleteCampaignByIdMock = vi.mocked(deleteCampaignById);
const insertCampaignMock = vi.mocked(insertCampaign);
const findCampaignDetailsByIdMock = vi.mocked(findCampaignDetailsById);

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

describe('deleteCampaign', () => {
  const campaignId = '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40';

  beforeEach(() => {
    findCampaignByIdMock.mockReset();
    deleteCampaignByIdMock.mockReset();
  });

  it('verifica existência e remove a campanha quando encontrada', async () => {
    findCampaignByIdMock.mockResolvedValue({ id: campaignId });
    deleteCampaignByIdMock.mockResolvedValue();

    await expect(deleteCampaign(campaignId)).resolves.toBeUndefined();

    expect(findCampaignByIdMock).toHaveBeenCalledWith(campaignId);
    expect(deleteCampaignByIdMock).toHaveBeenCalledWith(campaignId);
  });

  it('lança CampaignNotFoundError quando a campanha não existe', async () => {
    findCampaignByIdMock.mockResolvedValue(null);

    await expect(deleteCampaign(campaignId)).rejects.toThrow(CampaignNotFoundError);

    expect(deleteCampaignByIdMock).not.toHaveBeenCalled();
  });

  it('propaga o erro quando o repositório falha', async () => {
    findCampaignByIdMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(deleteCampaign(campaignId)).rejects.toThrow('conexão recusada');
  });
});

describe('createCampaign', () => {
  beforeEach(() => {
    insertCampaignMock.mockReset();
  });

  it('grava a campanha pelo repositório e devolve a campanha criada', async () => {
    const campaignInput = { name: 'A Maldição de Strahd', system: 'D&D 5e' };
    const createdCampaign = { id: '0b6f4d1e-7c2a-4f3b-9a1d-2e5c8f7a6b40', ...campaignInput };
    insertCampaignMock.mockResolvedValue(createdCampaign);

    await expect(createCampaign(campaignInput)).resolves.toEqual(createdCampaign);
    expect(insertCampaignMock).toHaveBeenCalledWith(campaignInput);
  });

  it('propaga o erro do repositório', async () => {
    insertCampaignMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(createCampaign({ name: 'Tormenta', system: 'Tormenta20' })).rejects.toThrow(
      'conexão recusada',
    );
  });
});

describe('getCampaignDetails', () => {
  const campaignId = campaignDetailsFixture.id;

  beforeEach(() => {
    findCampaignDetailsByIdMock.mockReset();
  });

  it('devolve a árvore da campanha encontrada pelo repositório', async () => {
    findCampaignDetailsByIdMock.mockResolvedValue(campaignDetailsFixture);

    await expect(getCampaignDetails(campaignId)).resolves.toEqual(campaignDetailsFixture);
    expect(findCampaignDetailsByIdMock).toHaveBeenCalledWith(campaignId);
  });

  it('lança CampaignNotFoundError quando a campanha não existe', async () => {
    findCampaignDetailsByIdMock.mockResolvedValue(null);

    await expect(getCampaignDetails(campaignId)).rejects.toThrow(CampaignNotFoundError);
  });

  it('propaga o erro do repositório', async () => {
    findCampaignDetailsByIdMock.mockRejectedValue(new Error('conexão recusada'));

    await expect(getCampaignDetails(campaignId)).rejects.toThrow('conexão recusada');
  });
});
