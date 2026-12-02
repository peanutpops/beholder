import { create } from 'zustand';
import type {
  Campaign,
  Encounter,
  EncounterMonsterInput,
  MonsterInput,
  NewEncounterInput,
} from '../domain/campaign';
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

interface CampaignState {
  campaign: Campaign | null;
  isLoading: boolean;
  errorMessage: string | null;
  loadFirstCampaign: () => Promise<void>;
  reloadCampaign: () => Promise<void>;
  saveMonster: (monsterInput: MonsterInput, monsterId?: string) => Promise<void>;
  removeMonster: (monsterId: string) => Promise<void>;
  saveEncounter: (newEncounterInput: NewEncounterInput) => Promise<void>;
  addMonsters: (encounterId: string, monsterEntry: EncounterMonsterInput) => Promise<void>;
  loadEncounter: (encounter: Encounter) => Promise<void>;
  removeEncounter: (encounterId: string) => Promise<void>;
}

type EncounterActions = Pick<
  CampaignState,
  'saveEncounter' | 'addMonsters' | 'loadEncounter' | 'removeEncounter'
>;

// Não capturam o erro, pelo mesmo motivo de saveMonster: a tela mostra a mensagem do contrato
// (400, 404, 409). Todas recarregam a campanha porque as instâncias e a numeração nascem no
// servidor (ADR-003).
function createEncounterActions(get: () => CampaignState): EncounterActions {
  return {
    saveEncounter: async (newEncounterInput) => {
      await createEncounter(get().campaign!.id, newEncounterInput);
      await get().reloadCampaign();
    },
    addMonsters: async (encounterId, monsterEntry) => {
      await addEncounterMonsters(encounterId, monsterEntry);
      await get().reloadCampaign();
    },
    // Carregar = PUT com isActive: true. O corpo leva a lista completa de `combatants`, senão o
    // servidor removeria quem ficou de fora. Se já é o ativo, não há nada a gravar.
    loadEncounter: async (encounter) => {
      if (encounter.isActive) {
        return;
      }
      const { id, ...encounterInput } = encounter;
      await updateEncounter(id, { ...encounterInput, isActive: true });
      await get().reloadCampaign();
    },
    removeEncounter: async (encounterId) => {
      await deleteEncounter(encounterId);
      await get().reloadCampaign();
    },
  };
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

  ...createEncounterActions(get),
}));
