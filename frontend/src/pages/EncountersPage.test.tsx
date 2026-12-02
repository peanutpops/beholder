import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Encounter, EncounterMonsterInput, NewEncounterInput } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import {
  activeEncounterFixture,
  campaignFixture,
  goblinFixture,
  savedEncounterFixture,
  wolfFixture,
} from '../test-fixtures/campaign.fixture';
import EncountersPage from './EncountersPage';

const saveEncounterMock = vi.fn<(newEncounterInput: NewEncounterInput) => Promise<void>>();
const addMonstersMock =
  vi.fn<(encounterId: string, monsterEntry: EncounterMonsterInput) => Promise<void>>();
const loadEncounterMock = vi.fn<(encounter: Encounter) => Promise<void>>();
const removeEncounterMock = vi.fn<(encounterId: string) => Promise<void>>();
const confirmMock = vi.fn<(message?: string) => boolean>();
const onOpenCombatMock = vi.fn<() => void>();

const conflictMessage = 'Já existe um encontro ativo nesta campanha.';

function renderPage(encounters: Encounter[] = [savedEncounterFixture]) {
  // A página lê a campanha da store; as ações que gravam são trocadas por simulações.
  useCampaignStore.setState({
    campaign: { ...campaignFixture, monsters: [goblinFixture, wolfFixture], encounters },
    saveEncounter: saveEncounterMock,
    addMonsters: addMonstersMock,
    loadEncounter: loadEncounterMock,
    removeEncounter: removeEncounterMock,
  });
  render(<EncountersPage onOpenCombat={onOpenCombatMock} />);
  return userEvent.setup();
}

function savedEncounterRegion() {
  return within(screen.getByRole('region', { name: 'Emboscada' }));
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('confirm', confirmMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EncountersPage: lista', () => {
  it('mostra os combatentes de cada encontro', () => {
    renderPage([savedEncounterFixture, activeEncounterFixture]);

    const goblinItems = savedEncounterRegion().getAllByRole('listitem');
    expect(goblinItems.map((item) => item.textContent)).toEqual(['Goblin 1', 'Goblin 2']);
    const activeRegion = within(screen.getByRole('region', { name: 'Emboscada na estrada' }));
    expect(activeRegion.getByText('Elara (PJ)')).toBeInTheDocument();
  });

  it('marca só o encontro ativo', () => {
    renderPage([savedEncounterFixture, activeEncounterFixture]);

    expect(savedEncounterRegion().queryByText('Ativo')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Emboscada na estrada' })).getByText('Ativo'),
    ).toBeInTheDocument();
  });

  it('mostra "Nenhum encontro cadastrado." sem encontros', () => {
    renderPage([]);

    expect(screen.getByRole('status')).toHaveTextContent('Nenhum encontro cadastrado.');
    expect(screen.queryByRole('list', { name: 'Encontros da campanha' })).not.toBeInTheDocument();
  });
});

describe('EncountersPage: criar encontro', () => {
  async function fillBuilder(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByRole('textbox', { name: 'Nome do encontro' }), 'Ponte');
    await user.type(screen.getByRole('searchbox', { name: 'Buscar monstro' }), 'Lobo');
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    await user.click(screen.getByRole('button', { name: 'Salvar encontro' }));
  }

  it('salva, avisa e limpa o construtor', async () => {
    const user = renderPage([]);

    await fillBuilder(user);

    expect(saveEncounterMock).toHaveBeenCalledWith({
      name: 'Ponte',
      monsters: [{ monsterId: wolfFixture.id, quantity: 1 }],
    });
    expect(await screen.findByText('Encontro Ponte salvo.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nome do encontro' })).toHaveValue('');
  });

  it('mostra a message do erro e mantém a lista montada', async () => {
    saveEncounterMock.mockRejectedValue(new Error('Dados inválidos.'));
    const user = renderPage([]);

    await fillBuilder(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Dados inválidos.');
    expect(screen.getByRole('textbox', { name: 'Nome do encontro' })).toHaveValue('Ponte');
    expect(screen.getByText('Lobo × 1')).toBeInTheDocument();
  });
});

describe('EncountersPage: encontro salvo', () => {
  it('adiciona mais monstros ao encontro existente', async () => {
    const user = renderPage();

    await user.type(savedEncounterRegion().getByRole('searchbox'), 'Lobo');
    await user.click(savedEncounterRegion().getByRole('button', { name: 'Adicionar' }));

    expect(addMonstersMock).toHaveBeenCalledWith(savedEncounterFixture.id, {
      monsterId: wolfFixture.id,
      quantity: 1,
    });
    expect(await screen.findByText('Monstros adicionados a Emboscada.')).toBeInTheDocument();
  });

  it('Carregar Encontro ativa o encontro e leva à aba Combate', async () => {
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Carregar Encontro Emboscada' }));

    expect(loadEncounterMock).toHaveBeenCalledWith(savedEncounterFixture);
    await waitFor(() => expect(onOpenCombatMock).toHaveBeenCalled());
  });

  it('mostra a mensagem do 409 e fica na aba Encontros', async () => {
    loadEncounterMock.mockRejectedValue(new Error(conflictMessage));
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Carregar Encontro Emboscada' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(conflictMessage);
    expect(onOpenCombatMock).not.toHaveBeenCalled();
  });

  it('bloqueia os botões e mostra "Processando…" enquanto grava', async () => {
    loadEncounterMock.mockReturnValue(new Promise(() => {}));
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Carregar Encontro Emboscada' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Processando…');
    expect(screen.getByRole('button', { name: 'Excluir Emboscada' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Salvar encontro' })).toBeDisabled();
  });
});

describe('EncountersPage: excluir', () => {
  it('pede confirmação e não exclui se o mestre cancelar', async () => {
    confirmMock.mockReturnValue(false);
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir Emboscada' }));

    expect(confirmMock).toHaveBeenCalledWith(expect.stringContaining('Emboscada'));
    expect(removeEncounterMock).not.toHaveBeenCalled();
  });

  it('exclui depois da confirmação e avisa', async () => {
    confirmMock.mockReturnValue(true);
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir Emboscada' }));

    expect(removeEncounterMock).toHaveBeenCalledWith(savedEncounterFixture.id);
    expect(await screen.findByText('Encontro Emboscada excluído.')).toBeInTheDocument();
  });

  it('mostra a message do 404 quando o encontro já não existe', async () => {
    confirmMock.mockReturnValue(true);
    removeEncounterMock.mockRejectedValue(new Error('Encontro não encontrado.'));
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir Emboscada' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Encontro não encontrado.');
  });
});
