import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Campaign } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import { campaignFixture } from '../test-fixtures/campaign.fixture';
import CampaignPage from './CampaignPage';

const selectCampaignMock = vi.fn<(campaignId?: string) => Promise<void>>();
const removeCampaignMock = vi.fn<(campaignId: string) => Promise<void>>();
const confirmMock = vi.fn<(message?: string) => boolean>();

const otherCampaignSummary = {
  id: '4e7a9c1b-3d5f-4a2c-8b6e-0f1a2b3c4d55',
  name: 'Torre do Mago',
  system: 'Tormenta20',
  updatedAt: '2026-11-30T20:00:00.000Z',
};
const campaignSummary = { ...campaignFixture, updatedAt: '2026-12-01T20:00:00.000Z' };

function renderPage(campaign: Campaign | null = campaignFixture) {
  useCampaignStore.setState({
    campaigns: campaign ? [campaignSummary, otherCampaignSummary] : [],
    campaign,
    selectCampaign: selectCampaignMock,
    removeCampaign: removeCampaignMock,
  });
  render(<CampaignPage />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('confirm', confirmMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CampaignPage: sem campanha', () => {
  it('mostra "Nenhuma campanha cadastrada." e o formulário para criar a primeira', () => {
    renderPage(null);

    expect(screen.getByRole('status')).toHaveTextContent('Nenhuma campanha cadastrada.');
    expect(screen.getByRole('button', { name: 'Criar campanha' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Notas de sessão' })).not.toBeInTheDocument();
  });
});

describe('CampaignPage: menu de campanhas', () => {
  it('lista as campanhas com o sistema e marca a selecionada', () => {
    renderPage();

    const select = screen.getByRole('combobox', { name: 'Campanha atual' });
    expect(select).toHaveValue(campaignFixture.id);
    expect(
      within(select)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Mina Perdida (D&D 5e)', 'Torre do Mago (Tormenta20)']);
  });

  it('troca de campanha pelo teclado', async () => {
    const user = renderPage();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Campanha atual' }),
      'Torre do Mago (Tormenta20)',
    );

    expect(selectCampaignMock).toHaveBeenCalledWith(otherCampaignSummary.id);
  });

  it('enquanto troca, a página continua na tela com o aviso de carregamento', async () => {
    selectCampaignMock.mockReturnValue(new Promise(() => {}));
    const user = renderPage();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Campanha atual' }),
      'Torre do Mago (Tormenta20)',
    );

    // Busca pelo texto: a lista vazia de notas também é um role="status".
    expect(screen.getByText(/Carregando campanha… .*pode levar até 1 minuto/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Campanha atual' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Excluir campanha' })).toBeDisabled();
    expect(screen.getByRole('heading', { name: 'Notas de sessão' })).toBeInTheDocument();
  });

  it('mostra o erro da troca e libera o menu', async () => {
    selectCampaignMock.mockRejectedValue(new Error('Não foi possível conectar à API.'));
    const user = renderPage();

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Campanha atual' }),
      'Torre do Mago (Tormenta20)',
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar à API.');
    expect(screen.getByRole('combobox', { name: 'Campanha atual' })).toBeEnabled();
  });
});

describe('CampaignPage: excluir campanha', () => {
  it('pede confirmação avisando que notas, monstros e encontros também serão apagados', async () => {
    confirmMock.mockReturnValue(true);
    removeCampaignMock.mockResolvedValue();
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir campanha' }));

    expect(confirmMock).toHaveBeenCalledWith(
      expect.stringContaining('notas, os monstros e os encontros'),
    );
    expect(removeCampaignMock).toHaveBeenCalledWith(campaignFixture.id);
  });

  it('não exclui quando o mestre cancela a confirmação', async () => {
    confirmMock.mockReturnValue(false);
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir campanha' }));

    expect(removeCampaignMock).not.toHaveBeenCalled();
  });

  it('mostra o erro da exclusão', async () => {
    confirmMock.mockReturnValue(true);
    removeCampaignMock.mockRejectedValue(new Error('Campanha não encontrada.'));
    const user = renderPage();

    await user.click(screen.getByRole('button', { name: 'Excluir campanha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Campanha não encontrada.');
  });
});
