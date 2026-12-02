import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Campaign, MonsterInput } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import { campaignFixture, goblinFixture } from '../test-fixtures/campaign.fixture';
import BestiaryPage from './BestiaryPage';

const saveMonsterMock = vi.fn<(monsterInput: MonsterInput, monsterId?: string) => Promise<void>>();
const removeMonsterMock = vi.fn<(monsterId: string) => Promise<void>>();
const confirmMock = vi.fn<(message?: string) => boolean>();

const wolf = { ...goblinFixture, id: '8c1f2e3d-4b5a-4c6d-9e8f-7a6b5c4d3e21', name: 'Lobo' };

function renderPage(campaign: Campaign = campaignFixture) {
  // A página lê a campanha da store; as ações que gravam são trocadas por simulações.
  useCampaignStore.setState({
    campaign,
    saveMonster: saveMonsterMock,
    removeMonster: removeMonsterMock,
  });
  render(<BestiaryPage />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('confirm', confirmMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('BestiaryPage: lista', () => {
  it('mostra nome, CA, PV, deslocamento e iniciativa com sinal', () => {
    renderPage({ ...campaignFixture, monsters: [goblinFixture, { ...wolf, initiativeBonus: -1 }] });

    const rows = screen.getAllByRole('row');
    expect(
      within(rows[1])
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Goblin', '15', '7', '9 m', '+2', 'EditarExcluir']);
    expect(within(rows[2]).getByRole('cell', { name: '-1' })).toBeInTheDocument();
  });

  it('mostra "Nenhum monstro cadastrado." quando o bestiário está vazio', () => {
    renderPage({ ...campaignFixture, monsters: [] });

    expect(screen.getByRole('status')).toHaveTextContent('Nenhum monstro cadastrado.');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('BestiaryPage: editar e salvar', () => {
  it('Editar carrega o monstro no formulário e leva o foco ao Nome', async () => {
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Editar Goblin' }));

    expect(screen.getByRole('heading', { name: 'Editar Goblin' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveFocus();
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Goblin');
  });

  it('depois de salvar, mostra "<nome> salvo." e volta ao formulário de monstro novo', async () => {
    saveMonsterMock.mockResolvedValue();
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Editar Goblin' }));
    await user.click(screen.getByRole('button', { name: 'Salvar monstro' }));

    expect(await screen.findByText('Goblin salvo.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Novo monstro' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('');
  });

  it('Cancelar edição volta ao formulário de monstro novo', async () => {
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Editar Goblin' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar edição' }));

    expect(screen.getByRole('heading', { name: 'Novo monstro' })).toBeInTheDocument();
  });
});

describe('BestiaryPage: excluir', () => {
  it('pede confirmação, avisando dos encontros, e exclui', async () => {
    confirmMock.mockReturnValue(true);
    removeMonsterMock.mockResolvedValue();
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir Goblin' }));

    expect(confirmMock).toHaveBeenCalledWith(expect.stringContaining('continuam lá'));
    expect(removeMonsterMock).toHaveBeenCalledWith(goblinFixture.id);
    expect(await screen.findByText('Goblin excluído.')).toBeInTheDocument();
  });

  it('não exclui quando o mestre cancela a confirmação', async () => {
    confirmMock.mockReturnValue(false);
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir Goblin' }));

    expect(removeMonsterMock).not.toHaveBeenCalled();
  });

  it('mostra o erro da exclusão', async () => {
    confirmMock.mockReturnValue(true);
    removeMonsterMock.mockRejectedValue(new Error('Monstro não encontrado.'));
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir Goblin' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Monstro não encontrado.');
  });

  it('ao excluir o monstro em edição, o formulário volta a monstro novo', async () => {
    confirmMock.mockReturnValue(true);
    removeMonsterMock.mockResolvedValue();
    const user = renderPage({ ...campaignFixture, monsters: [goblinFixture, wolf] });

    await user.click(screen.getByRole('button', { name: 'Editar Lobo' }));
    await user.click(screen.getByRole('button', { name: 'Excluir Lobo' }));

    expect(await screen.findByRole('heading', { name: 'Novo monstro' })).toBeInTheDocument();
  });
});
