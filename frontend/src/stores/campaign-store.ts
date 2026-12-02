import { create } from 'zustand';
import type {
  Campaign,
  CampaignInput,
  CampaignSummary,
  Encounter,
  EncounterMonsterInput,
  MonsterInput,
  NewEncounterInput,
  SessionNoteInput,
} from '../domain/campaign';
import {
  addEncounterMonsters,
  createCampaign,
  createEncounter,
  createMonster,
  createNote,
  deleteCampaign,
  deleteEncounter,
  deleteMonster,
  deleteNote,
  fetchCampaign,
  fetchCampaigns,
  updateEncounter,
  updateMonster,
  updateNote,
} from '../services/api';

interface CampaignState {
  // Lista do menu de seleção (GET /campaigns).
  campaigns: CampaignSummary[];
  campaign: Campaign | null;
  isLoading: boolean;
  errorMessage: string | null;
  loadCampaigns: () => Promise<void>;
  selectCampaign: (campaignId?: string) => Promise<void>;
  reloadCampaign: () => Promise<void>;
  saveCampaign: (campaignInput: CampaignInput) => Promise<void>;
  removeCampaign: (campaignId: string) => Promise<void>;
  saveNote: (sessionNoteInput: SessionNoteInput, noteId?: string) => Promise<void>;
  removeNote: (noteId: string) => Promise<void>;
  saveMonster: (monsterInput: MonsterInput, monsterId?: string) => Promise<void>;
  removeMonster: (monsterId: string) => Promise<void>;
  saveEncounter: (newEncounterInput: NewEncounterInput) => Promise<void>;
  addMonsters: (encounterId: string, monsterEntry: EncounterMonsterInput) => Promise<void>;
  loadEncounter: (encounter: Encounter) => Promise<void>;
  removeEncounter: (encounterId: string) => Promise<void>;
}

type CampaignActions = Pick<
  CampaignState,
  'selectCampaign' | 'saveCampaign' | 'removeCampaign' | 'saveNote' | 'removeNote'
>;

// Busca o menu e abre `campaignId`; sem ele, abre a primeira da lista (a API ordena por
// atualização mais recente), ou nenhuma se a lista estiver vazia.
async function fetchCampaignSelection(campaignId?: string) {
  const campaigns = await fetchCampaigns();
  const selectedCampaignId = campaignId ?? campaigns[0]?.id;
  const campaign = selectedCampaignId ? await fetchCampaign(selectedCampaignId) : null;
  return { campaigns, campaign };
}

// Não capturam o erro da gravação, pelo mesmo motivo de saveMonster: o formulário mostra os
// `details` do 400 e a tela mostra a mensagem do 404.
function createCampaignActions(
  set: (partialState: Partial<CampaignState>) => void,
  get: () => CampaignState,
): CampaignActions {
  return {
    // Sem isLoading: a página continua na tela (sem "piscar") e mostra o próprio carregamento.
    selectCampaign: async (campaignId) => {
      set(await fetchCampaignSelection(campaignId));
    },
    // A campanha criada passa a ser a selecionada (HU01: "gera um painel isolado para ela").
    saveCampaign: async (campaignInput) => {
      const createdCampaign = await createCampaign(campaignInput);
      await get().selectCampaign(createdCampaign.id);
    },
    // Sem id, selectCampaign abre a primeira que sobrou, ou fica sem campanha.
    removeCampaign: async (campaignId) => {
      await deleteCampaign(campaignId);
      await get().selectCampaign();
    },
    saveNote: async (sessionNoteInput, noteId) => {
      if (noteId) {
        await updateNote(noteId, sessionNoteInput);
      } else {
        await createNote(get().campaign!.id, sessionNoteInput);
      }
      await get().reloadCampaign();
    },
    removeNote: async (noteId) => {
      await deleteNote(noteId);
      await get().reloadCampaign();
    },
  };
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
  campaigns: [],
  campaign: null,
  isLoading: false,
  errorMessage: null,

  // Carga inicial do app: com isLoading, o layout mostra o aviso de até 1 minuto do Render.
  loadCampaigns: async () => {
    set({ isLoading: true, errorMessage: null });
    try {
      set({ ...(await fetchCampaignSelection()), isLoading: false });
    } catch (error) {
      set({ errorMessage: (error as Error).message, isLoading: false });
    }
  },

  // Sem isLoading: depois de uma gravação a tela atual continua visível enquanto recarrega.
  reloadCampaign: async () => {
    const { campaign } = get();
    if (!campaign) {
      return get().loadCampaigns();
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

  ...createCampaignActions(set, get),
  ...createEncounterActions(get),
}));
