import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Encounter } from '../domain/campaign';
import { updateEncounter } from '../services/api';
import { activeEncounterFixture, campaignFixture } from '../test-fixtures/campaign.fixture';
import { useCampaignStore } from './campaign-store';
import { findActiveEncounter, useCombatStore } from './combat-store';

vi.mock('../services/api', () => ({ updateEncounter: vi.fn() }));

const savedPcId = '4b6d8f0a-2c4e-4a6b-9d8f-0a2c4e6a8b15';

function loadCampaignWith(encounter: Encounter) {
  useCampaignStore.setState({ campaign: { ...campaignFixture, encounters: [encounter] } });
}

function encounterInCampaign() {
  return useCampaignStore.getState().campaign!.encounters[0];
}

beforeEach(() => {
  vi.resetAllMocks();
  useCampaignStore.setState(useCampaignStore.getInitialState());
  useCombatStore.setState(useCombatStore.getInitialState());
  loadCampaignWith(activeEncounterFixture);
});

describe('combat-store: atualização na hora e envio do PUT', () => {
  it('nextTurn muda a tela antes da resposta e envia o encontro completo', async () => {
    let resolveSave!: (encounter: Encounter) => void;
    vi.mocked(updateEncounter).mockReturnValue(new Promise((resolve) => (resolveSave = resolve)));

    const advancing = useCombatStore.getState().nextTurn();

    expect(findActiveEncounter()?.turnIndex).toBe(1);
    expect(useCombatStore.getState().isSaving).toBe(true);
    const { id, ...expectedInput } = { ...activeEncounterFixture, turnIndex: 1 };
    expect(updateEncounter).toHaveBeenCalledWith(id, expectedInput);

    resolveSave({ ...activeEncounterFixture, turnIndex: 1 });
    await advancing;
    expect(useCombatStore.getState().isSaving).toBe(false);
  });

  it('rollInitiatives ordena a lista e envia a nova ordem', async () => {
    vi.mocked(updateEncounter).mockImplementation(async (id, input) => ({ id, ...input }));

    await useCombatStore.getState().rollInitiatives();

    const sentCombatants = vi.mocked(updateEncounter).mock.calls[0][1].combatants;
    const initiatives = sentCombatants.map((combatant) => combatant.initiative!);
    expect(initiatives).toEqual([...initiatives].sort((first, second) => second - first));
  });

  it('addPc envia o PJ sem id e guarda o id que o servidor devolve', async () => {
    vi.mocked(updateEncounter).mockImplementation(async (id, input) => ({
      id,
      ...input,
      combatants: input.combatants.map((combatant) => ({ ...combatant, id: savedPcId })),
    }));

    await useCombatStore.getState().addPc({ name: 'Thorin', initiative: 30 });

    expect(vi.mocked(updateEncounter).mock.calls[0][1].combatants[0]).not.toHaveProperty('id');
    expect(encounterInCampaign().combatants[0]).toMatchObject({ name: 'Thorin', id: savedPcId });
  });

  it('endCombat desativa o encontro e libera a campanha', async () => {
    vi.mocked(updateEncounter).mockImplementation(async (id, input) => ({ id, ...input }));

    await useCombatStore.getState().endCombat();

    expect(vi.mocked(updateEncounter).mock.calls[0][1].isActive).toBe(false);
    expect(findActiveEncounter()).toBeUndefined();
  });

  it('sem encontro ativo, não faz nada', async () => {
    loadCampaignWith({ ...activeEncounterFixture, isActive: false });

    await useCombatStore.getState().nextTurn();

    expect(updateEncounter).not.toHaveBeenCalled();
  });
});

describe('combat-store: erro e "Tentar novamente"', () => {
  it('mantém a mudança na tela e guarda a mensagem quando o PUT falha', async () => {
    vi.mocked(updateEncounter).mockRejectedValue(new Error('Não foi possível conectar à API.'));

    await useCombatStore.getState().nextTurn();

    expect(findActiveEncounter()?.turnIndex).toBe(1);
    expect(useCombatStore.getState()).toMatchObject({
      isSaving: false,
      saveErrorMessage: 'Não foi possível conectar à API.',
    });
  });

  it('retrySave reenvia o mesmo estado e limpa o erro', async () => {
    vi.mocked(updateEncounter).mockRejectedValueOnce(new Error('Erro interno do servidor.'));
    await useCombatStore.getState().endCombat();
    vi.mocked(updateEncounter).mockImplementation(async (id, input) => ({ id, ...input }));

    await useCombatStore.getState().retrySave();

    expect(updateEncounter).toHaveBeenCalledTimes(2);
    expect(vi.mocked(updateEncounter).mock.calls[1][1].isActive).toBe(false);
    expect(useCombatStore.getState()).toMatchObject({
      saveErrorMessage: null,
      unsavedEncounter: null,
    });
  });
});
