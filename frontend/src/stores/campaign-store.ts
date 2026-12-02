import { create } from 'zustand';
import type { Campaign } from '../domain/campaign';
import { fetchCampaign, fetchCampaigns } from '../services/api';

interface CampaignState {
  campaign: Campaign | null;
  isLoading: boolean;
  errorMessage: string | null;
  loadFirstCampaign: () => Promise<void>;
  reloadCampaign: () => Promise<void>;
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
}));
