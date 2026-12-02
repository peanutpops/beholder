import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addEncounterMonsters,
  createEncounter,
  createMonster,
  deleteEncounter,
  deleteMonster,
  fetchCampaign,
  fetchCampaigns,
  updateEncounter,
  updateMonster,
} from '../services/api';
import {
  activeEncounterFixture,
  campaignFixture,
  goblinFixture,
  goblinInputFixture,
  savedEncounterFixture,
} from '../test-fixtures/campaign.fixture';
import { useCampaignStore } from './campaign-store';

vi.mock('../services/api', () => ({
  fetchCampaigns: vi.fn(),
  fetchCampaign: vi.fn(),
  createMonster: vi.fn(),
  updateMonster: vi.fn(),
  deleteMonster: vi.fn(),
  createEncounter: vi.fn(),
  addEncounterMonsters: vi.fn(),
  updateEncounter: vi.fn(),
  deleteEncounter: vi.fn(),
}));

const campaignSummary = {
  id: campaignFixture.id,
  name: campaignFixture.name,
  system: campaignFixture.system,
  updatedAt: '2026-12-01T20:00:00.000Z',
};

beforeEach(() => {
  vi.resetAllMocks();
  useCampaignStore.setState(useCampaignStore.getInitialState());
});

describe('loadFirstCampaign', () => {
  it('carrega a primeira campanha da lista', async () => {
    vi.mocked(fetchCampaigns).mockResolvedValue([campaignSummary]);
    vi.mocked(fetchCampaign).mockResolvedValue(campaignFixture);

    await useCampaignStore.getState().loadFirstCampaign();

    expect(fetchCampaign).toHaveBeenCalledWith(campaignFixture.id);
    expect(useCampaignStore.getState()).toMatchObject({
      campaign: campaignFixture,
      isLoading: false,
      errorMessage: null,
    });
  });

  it('fica sem campanha quando a lista está vazia', async () => {
    vi.mocked(fetchCampaigns).mockResolvedValue([]);

    await useCampaignStore.getState().loadFirstCampaign();

    expect(fetchCampaign).not.toHaveBeenCalled();
    expect(useCampaignStore.getState()).toMatchObject({ campaign: null, isLoading: false });
  });

  it('guarda a mensagem do erro e desliga o carregamento', async () => {
    vi.mocked(fetchCampaigns).mockRejectedValue(new Error('Não foi possível conectar à API.'));

    await useCampaignStore.getState().loadFirstCampaign();

    expect(useCampaignStore.getState()).toMatchObject({
      errorMessage: 'Não foi possível conectar à API.',
      isLoading: false,
    });
  });
});

describe('reloadCampaign', () => {
  it('recarrega a campanha atual sem ligar o carregamento', async () => {
    const updatedCampaign = { ...campaignFixture, monsters: [] };
    useCampaignStore.setState({ campaign: campaignFixture, errorMessage: 'erro antigo' });
    vi.mocked(fetchCampaign).mockResolvedValue(updatedCampaign);

    const reloading = useCampaignStore.getState().reloadCampaign();
    expect(useCampaignStore.getState().isLoading).toBe(false);
    await reloading;

    expect(useCampaignStore.getState()).toMatchObject({
      campaign: updatedCampaign,
      errorMessage: null,
    });
  });

  it('sem campanha carregada, faz o carregamento inicial', async () => {
    vi.mocked(fetchCampaigns).mockResolvedValue([]);

    await useCampaignStore.getState().reloadCampaign();

    expect(fetchCampaigns).toHaveBeenCalled();
  });

  it('guarda a mensagem do erro', async () => {
    useCampaignStore.setState({ campaign: campaignFixture });
    vi.mocked(fetchCampaign).mockRejectedValue(new Error('Erro interno do servidor.'));

    await useCampaignStore.getState().reloadCampaign();

    expect(useCampaignStore.getState().errorMessage).toBe('Erro interno do servidor.');
  });
});

describe('saveMonster e removeMonster', () => {
  beforeEach(() => {
    useCampaignStore.setState({ campaign: campaignFixture });
    vi.mocked(fetchCampaign).mockResolvedValue(campaignFixture);
  });

  it('sem monsterId, cria o monstro na campanha atual e recarrega', async () => {
    await useCampaignStore.getState().saveMonster(goblinInputFixture);

    expect(createMonster).toHaveBeenCalledWith(campaignFixture.id, goblinInputFixture);
    expect(updateMonster).not.toHaveBeenCalled();
    expect(fetchCampaign).toHaveBeenCalledWith(campaignFixture.id);
  });

  it('com monsterId, edita o monstro e recarrega', async () => {
    await useCampaignStore.getState().saveMonster(goblinInputFixture, goblinFixture.id);

    expect(updateMonster).toHaveBeenCalledWith(goblinFixture.id, goblinInputFixture);
    expect(createMonster).not.toHaveBeenCalled();
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('repassa o erro da gravação sem recarregar', async () => {
    const saveError = new Error('Dados inválidos.');
    vi.mocked(createMonster).mockRejectedValue(saveError);

    await expect(useCampaignStore.getState().saveMonster(goblinInputFixture)).rejects.toBe(
      saveError,
    );
    expect(fetchCampaign).not.toHaveBeenCalled();
  });

  it('exclui o monstro e recarrega', async () => {
    await useCampaignStore.getState().removeMonster(goblinFixture.id);

    expect(deleteMonster).toHaveBeenCalledWith(goblinFixture.id);
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('repassa o erro da exclusão sem recarregar', async () => {
    vi.mocked(deleteMonster).mockRejectedValue(new Error('Monstro não encontrado.'));

    await expect(useCampaignStore.getState().removeMonster(goblinFixture.id)).rejects.toThrow(
      'Monstro não encontrado.',
    );
    expect(fetchCampaign).not.toHaveBeenCalled();
  });
});

describe('saveEncounter e addMonsters', () => {
  const monsters = [{ monsterId: goblinFixture.id, quantity: 3 }];

  beforeEach(() => {
    useCampaignStore.setState({ campaign: campaignFixture });
    vi.mocked(fetchCampaign).mockResolvedValue(campaignFixture);
  });

  it('saveEncounter cria o encontro na campanha atual e recarrega', async () => {
    await useCampaignStore.getState().saveEncounter({ name: 'Emboscada', monsters });

    expect(createEncounter).toHaveBeenCalledWith(campaignFixture.id, {
      name: 'Emboscada',
      monsters,
    });
    expect(fetchCampaign).toHaveBeenCalledWith(campaignFixture.id);
  });

  it('addMonsters adiciona ao encontro existente e recarrega', async () => {
    await useCampaignStore.getState().addMonsters(savedEncounterFixture.id, monsters[0]);

    expect(addEncounterMonsters).toHaveBeenCalledWith(savedEncounterFixture.id, monsters[0]);
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('repassa o erro da criação sem recarregar', async () => {
    vi.mocked(createEncounter).mockRejectedValue(new Error('Dados inválidos.'));

    await expect(useCampaignStore.getState().saveEncounter({ name: '', monsters })).rejects.toThrow(
      'Dados inválidos.',
    );
    expect(fetchCampaign).not.toHaveBeenCalled();
  });

  it('repassa o erro de addMonsters sem recarregar', async () => {
    vi.mocked(addEncounterMonsters).mockRejectedValue(new Error('Monstro não encontrado.'));

    await expect(
      useCampaignStore.getState().addMonsters(savedEncounterFixture.id, monsters[0]),
    ).rejects.toThrow('Monstro não encontrado.');
    expect(fetchCampaign).not.toHaveBeenCalled();
  });
});

describe('loadEncounter e removeEncounter', () => {
  beforeEach(() => {
    useCampaignStore.setState({
      campaign: { ...campaignFixture, encounters: [savedEncounterFixture] },
    });
    vi.mocked(fetchCampaign).mockResolvedValue(campaignFixture);
  });

  it('loadEncounter envia o PUT com a lista completa e isActive true, e recarrega', async () => {
    await useCampaignStore.getState().loadEncounter(savedEncounterFixture);

    const { id, ...encounterInput } = savedEncounterFixture;
    expect(updateEncounter).toHaveBeenCalledWith(id, { ...encounterInput, isActive: true });
    expect(vi.mocked(updateEncounter).mock.calls[0][1].combatants).toEqual(
      savedEncounterFixture.combatants,
    );
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('loadEncounter não grava nada quando o encontro já é o ativo', async () => {
    await useCampaignStore.getState().loadEncounter(activeEncounterFixture);

    expect(updateEncounter).not.toHaveBeenCalled();
    expect(fetchCampaign).not.toHaveBeenCalled();
  });

  it('loadEncounter repassa o 409 de encontro ativo sem recarregar', async () => {
    const conflictMessage = 'Já existe um encontro ativo nesta campanha.';
    vi.mocked(updateEncounter).mockRejectedValue(new Error(conflictMessage));

    await expect(useCampaignStore.getState().loadEncounter(savedEncounterFixture)).rejects.toThrow(
      conflictMessage,
    );
    expect(fetchCampaign).not.toHaveBeenCalled();
  });

  it('removeEncounter exclui o encontro e recarrega', async () => {
    await useCampaignStore.getState().removeEncounter(savedEncounterFixture.id);

    expect(deleteEncounter).toHaveBeenCalledWith(savedEncounterFixture.id);
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('removeEncounter repassa o erro da exclusão sem recarregar', async () => {
    vi.mocked(deleteEncounter).mockRejectedValue(new Error('Encontro não encontrado.'));

    await expect(
      useCampaignStore.getState().removeEncounter(savedEncounterFixture.id),
    ).rejects.toThrow('Encontro não encontrado.');
    expect(fetchCampaign).not.toHaveBeenCalled();
  });
});
