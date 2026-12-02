import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Encounter } from '../domain/campaign';
import type { PcInput } from '../domain/combat';
import { useCampaignStore } from '../stores/campaign-store';
import { useCombatStore } from '../stores/combat-store';
import { activeEncounterFixture, campaignFixture } from '../test-fixtures/campaign.fixture';
import CombatPage from './CombatPage';

const rollInitiativesMock = vi.fn<() => Promise<void>>();
const nextTurnMock = vi.fn<() => Promise<void>>();
const addPcMock = vi.fn<(pcInput: PcInput) => Promise<void>>();
const endCombatMock = vi.fn<() => Promise<void>>();
const retrySaveMock = vi.fn<() => Promise<void>>();

function renderPage(encounters: Encounter[] = [activeEncounterFixture]) {
  // A página lê o encontro da campanha; as ações do combate são trocadas por simulações.
  useCampaignStore.setState({ campaign: { ...campaignFixture, encounters } });
  useCombatStore.setState({
    isSaving: false,
    saveErrorMessage: null,
    rollInitiatives: rollInitiativesMock,
    nextTurn: nextTurnMock,
    addPc: addPcMock,
    endCombat: endCombatMock,
    retrySave: retrySaveMock,
  });
  render(<CombatPage />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('CombatPage: lista e turno', () => {
  it('mostra os combatentes na ordem da lista, a rodada e o turno atual', () => {
    renderPage([{ ...activeEncounterFixture, turnIndex: 1, round: 2 }]);

    const items = within(screen.getByRole('list', { name: 'Ordem de iniciativa' })).getAllByRole(
      'listitem',
    );
    expect(items.map((item) => item.textContent)).toEqual([
      '—Goblin 1PNJ',
      '—Goblin 2PNJ',
      '15ElaraPJ',
    ]);
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Rodada 2')).toBeInTheDocument();
  });

  it('sem encontro ativo, mostra a mensagem da issue', () => {
    renderPage([{ ...activeEncounterFixture, isActive: false }]);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Nenhum combate ativo. Carregue um encontro na aba Encontros.',
    );
  });

  it('os botões chamam as ações do combate', async () => {
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Rolar Iniciativas' }));
    await user.click(screen.getByRole('button', { name: 'Próximo Turno' }));
    await user.click(screen.getByRole('button', { name: 'Encerrar Combate' }));

    expect(rollInitiativesMock).toHaveBeenCalledTimes(1);
    expect(nextTurnMock).toHaveBeenCalledTimes(1);
    expect(endCombatMock).toHaveBeenCalledTimes(1);
  });
});

describe('CombatPage: atalho Espaço', () => {
  it('Espaço avança o turno', async () => {
    const user = renderPage();

    await user.keyboard(' ');

    expect(nextTurnMock).toHaveBeenCalledTimes(1);
  });

  it('Espaço não avança o turno enquanto o mestre digita', async () => {
    const user = renderPage();

    await user.type(screen.getByRole('textbox', { name: 'Nome do PJ' }), 'Thorin Escudo');

    expect(nextTurnMock).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Nome do PJ' })).toHaveValue('Thorin Escudo');
  });

  it('Espaço num botão aciona só o botão', async () => {
    const user = renderPage();
    screen.getByRole('button', { name: 'Rolar Iniciativas' }).focus();

    await user.keyboard(' ');

    expect(rollInitiativesMock).toHaveBeenCalledTimes(1);
    expect(nextTurnMock).not.toHaveBeenCalled();
  });
});

describe('CombatPage: adicionar PJ', () => {
  it('adiciona o PJ só pelo teclado e limpa o formulário', async () => {
    const user = renderPage();

    await user.click(screen.getByRole('textbox', { name: 'Nome do PJ' }));
    await user.keyboard('  Thorin ');
    await user.tab();
    await user.keyboard('12{Enter}');

    expect(addPcMock).toHaveBeenCalledWith({ name: 'Thorin', initiative: 12 });
    expect(screen.getByRole('textbox', { name: 'Nome do PJ' })).toHaveValue('');
  });

  it('mostra o erro de cada campo e não adiciona', async () => {
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Adicionar PJ' }));

    expect(screen.getByRole('textbox', { name: 'Nome do PJ' })).toHaveAccessibleDescription(
      'Campo obrigatório.',
    );
    expect(screen.getByRole('spinbutton', { name: 'Iniciativa' })).toHaveAccessibleDescription(
      'Campo obrigatório.',
    );
    expect(addPcMock).not.toHaveBeenCalled();
  });
});

describe('CombatPage: salvamento', () => {
  it('desativa as ações enquanto salva', () => {
    renderPage();
    act(() => useCombatStore.setState({ isSaving: true }));

    expect(screen.getByRole('button', { name: 'Próximo Turno' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Salvando combate…');
  });

  it('mostra o erro do envio e "Tentar novamente" chama retrySave', async () => {
    const user = renderPage();
    act(() => useCombatStore.setState({ saveErrorMessage: 'Não foi possível conectar à API.' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'O combate não foi salvo: Não foi possível conectar à API.',
    );
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(retrySaveMock).toHaveBeenCalledTimes(1);
  });
});
