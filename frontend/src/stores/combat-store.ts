import { create } from 'zustand';
import type { Encounter } from '../domain/campaign';
import { addPc, advanceTurn, endCombat, rollInitiatives, type PcInput } from '../domain/combat';
import { updateEncounter } from '../services/api';
import { useCampaignStore } from './campaign-store';

interface CombatState {
  isSaving: boolean;
  saveErrorMessage: string | null;
  // Guardado para o "Tentar novamente": depois de encerrar, o encontro não é mais o ativo.
  unsavedEncounter: Encounter | null;
  rollInitiatives: () => Promise<void>;
  nextTurn: () => Promise<void>;
  addPc: (pcInput: PcInput) => Promise<void>;
  endCombat: () => Promise<void>;
  retrySave: () => Promise<void>;
}

// O encontro continua dentro da campanha (fonte única): a aba Encontros vê a mesma mudança.
export function findActiveEncounter(): Encounter | undefined {
  return useCampaignStore.getState().campaign?.encounters.find((encounter) => encounter.isActive);
}

function replaceEncounter(updatedEncounter: Encounter) {
  const { campaign } = useCampaignStore.getState();
  if (!campaign) {
    return;
  }
  const encounters = campaign.encounters.map((encounter) =>
    encounter.id === updatedEncounter.id ? updatedEncounter : encounter,
  );
  useCampaignStore.setState({ campaign: { ...campaign, encounters } });
}

export const useCombatStore = create<CombatState>()((set, get) => {
  async function saveEncounter(encounter: Encounter) {
    set({ isSaving: true });
    try {
      const { id, ...encounterInput } = encounter;
      // A resposta traz o id dos PJs criados pelo servidor; as ações ficam bloqueadas enquanto
      // salva, então ela não sobrescreve uma mudança mais nova.
      replaceEncounter(await updateEncounter(id, encounterInput));
      set({ isSaving: false, saveErrorMessage: null, unsavedEncounter: null });
    } catch (error) {
      set({
        isSaving: false,
        saveErrorMessage: (error as Error).message,
        unsavedEncounter: encounter,
      });
    }
  }

  // ADR-004: a tela muda na hora (atualização otimista) e o PUT sai em seguida, sem debounce.
  async function changeActiveEncounter(change: (encounter: Encounter) => Encounter) {
    const activeEncounter = findActiveEncounter();
    if (!activeEncounter || get().isSaving) {
      return;
    }
    const updatedEncounter = change(activeEncounter);
    replaceEncounter(updatedEncounter);
    await saveEncounter(updatedEncounter);
  }

  return {
    isSaving: false,
    saveErrorMessage: null,
    unsavedEncounter: null,
    rollInitiatives: () => changeActiveEncounter((encounter) => rollInitiatives(encounter)),
    nextTurn: () => changeActiveEncounter(advanceTurn),
    addPc: (pcInput) => changeActiveEncounter((encounter) => addPc(encounter, pcInput)),
    endCombat: () => changeActiveEncounter(endCombat),
    retrySave: async () => {
      const { unsavedEncounter, isSaving } = get();
      if (unsavedEncounter && !isSaving) {
        await saveEncounter(unsavedEncounter);
      }
    },
  };
});
