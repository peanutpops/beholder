import { create } from 'zustand';
import type { Campaign, MonsterInput } from '../domain/campaign';
import {
  createMonster,
  deleteMonster,
  fetchCampaign,
  fetchCampaigns,
  updateMonster,
} from '../services/api';

interface CampaignState {
  campaign: Campaign | null;
  isLoading: boolean;
  errorMessage: string | null;
  loadFirstCampaign: () => Promise<void>;
  reloadCampaign: () => Promise<void>;
  saveMonster: (monsterInput: MonsterInput, monsterId?: string) => Promise<void>;
  removeMonster: (monsterId: string) => Promise<void>;
}

export const useCampaignStore = create<CampaignState>()((set, get) => ({
  campaign: null,
  isLoading: false,
  errorMessage: null,

  // Provisório: enquanto a tela de campanhas não existe, abre a primeira da lista
  // (a API ordena por atualização mais recente).
  loadFirstCampaign: async () => {
    set({ isLoading: true, errorMessage: null });
    try {
      const campaigns = await fetchCampaigns();
      const campaign = campaigns.length > 0 ? await fetchCampaign(campaigns[0].id) : null;
      set({ campaign, isLoading: false });
    } catch (error) {
      set({ errorMessage: (error as Error).message, isLoading: false });
    }
  },

  // Sem isLoading: depois de uma gravação a tela atual continua visível enquanto recarrega.
  reloadCampaign: async () => {
    const { campaign } = get();
    if (!campaign) {
      return get().loadFirstCampaign();
    }
    try {
      set({ campaign: await fetchCampaign(campaign.id), errorMessage: null });
    } catch (error) {
      set({ errorMessage: (error as Error).message });
    }
  },

  // Com monsterId edita o molde; sem, cria na campanha atual. Não captura o erro (diferente das
  // ações acima) porque o formulário precisa dos `details` para marcar cada campo.
  saveMonster: async (monsterInput, monsterId) => {
    if (monsterId) {
      await updateMonster(monsterId, monsterInput);
    } else {
      await createMonster(get().campaign!.id, monsterInput);
    }
    await get().reloadCampaign();
  },

  // Não captura o erro, pelo mesmo motivo de saveMonster: a tela mostra a mensagem.
  removeMonster: async (monsterId) => {
    await deleteMonster(monsterId);
    await get().reloadCampaign();
  },
}));
