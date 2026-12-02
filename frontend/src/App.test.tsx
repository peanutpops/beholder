import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import type { Encounter } from './domain/campaign';
import { fetchHealth } from './services/api';
import { useCampaignStore } from './stores/campaign-store';
import { campaignFixture, savedEncounterFixture } from './test-fixtures/campaign.fixture';

// Só a página de status chama a API diretamente pelo App; a store tem as ações trocadas abaixo.
vi.mock('./services/api', () => ({ fetchHealth: vi.fn() }));

const loadCampaignsMock = vi.fn<() => Promise<void>>();
const reloadCampaignMock = vi.fn<() => Promise<void>>();

function renderApp(state: Partial<ReturnType<typeof useCampaignStore.getState>> = {}) {
  useCampaignStore.setState({
    ...useCampaignStore.getInitialState(),
    loadCampaigns: loadCampaignsMock,
    reloadCampaign: reloadCampaignMock,
    ...state,
  });
  render(<App />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('App: estados da campanha', () => {
  it('carrega a primeira campanha ao abrir', () => {
    renderApp();

    expect(loadCampaignsMock).toHaveBeenCalledTimes(1);
  });

  it('avisa que o servidor pode levar até 1 minuto enquanto carrega', () => {
    renderApp({ isLoading: true });

    expect(screen.getByRole('status')).toHaveTextContent('pode levar até 1 minuto');
  });

  it('mostra o erro com "Tentar novamente", que recarrega a campanha', async () => {
    const user = renderApp({ errorMessage: 'Não foi possível conectar à API.' });

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível conectar à API.');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(reloadCampaignMock).toHaveBeenCalled();
  });

  it('mostra "Nenhuma campanha cadastrada." sem campanha', () => {
    renderApp();

    expect(screen.getByRole('status')).toHaveTextContent('Nenhuma campanha cadastrada.');
    expect(screen.getByText('Nenhuma campanha selecionada')).toBeInTheDocument();
  });

  it('sem campanha, a aba Campanha mostra o formulário e as outras só o aviso', async () => {
    const user = renderApp();

    expect(screen.getByRole('button', { name: 'Criar campanha' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bestiário' }));

    expect(screen.getByRole('status')).toHaveTextContent('Nenhuma campanha cadastrada.');
    expect(screen.queryByRole('button', { name: 'Criar campanha' })).not.toBeInTheDocument();
  });
});

describe('App: abas', () => {
  it('mostra o nome da campanha no cabeçalho e abre na aba Campanha', () => {
    renderApp({ campaign: campaignFixture });

    expect(screen.getByText('Mina Perdida')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Campanha' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('troca de aba pelo teclado (Tab e Enter) e marca a aba ativa', async () => {
    const user = renderApp({ campaign: campaignFixture });

    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Bestiário' })).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(screen.getByRole('heading', { name: 'Bestiário' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bestiário' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('button', { name: 'Campanha' })).not.toHaveAttribute('aria-current');
  });
});

describe('App: carregar encontro', () => {
  it('Carregar Encontro, na aba Encontros, leva à aba Combate', async () => {
    const loadEncounterMock = vi.fn<(encounter: Encounter) => Promise<void>>();
    loadEncounterMock.mockResolvedValue(undefined);
    const user = renderApp({
      campaign: { ...campaignFixture, encounters: [savedEncounterFixture] },
      loadEncounter: loadEncounterMock,
    });

    await user.click(screen.getByRole('button', { name: 'Encontros' }));
    await user.click(screen.getByRole('button', { name: 'Carregar Encontro Emboscada' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Combate' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );
    expect(loadEncounterMock).toHaveBeenCalledWith(savedEncounterFixture);
  });
});

describe('App: página de status', () => {
  it('abre pelo rodapé mesmo sem campanha carregada', async () => {
    vi.mocked(fetchHealth).mockResolvedValue('ok');
    const user = renderApp({ errorMessage: 'Não foi possível conectar à API.' });

    await user.click(screen.getByRole('button', { name: 'Status da API' }));

    expect(await screen.findByText('API OK · Banco OK')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
