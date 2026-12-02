import beholderLogo from './assets/beholder-logo.webp';
import { useEffect, useState, type ComponentType } from 'react';
import StatusMessage from './components/StatusMessage';
import BestiaryPage from './pages/BestiaryPage';
import CampaignPage from './pages/CampaignPage';
import CombatPage from './pages/CombatPage';
import EncountersPage from './pages/EncountersPage';
import Health from './pages/Health';
import { useCampaignStore } from './stores/campaign-store';

type TabId = 'campaign' | 'bestiary' | 'encounters' | 'combat';
// A página de status não é aba do menu: só o link do rodapé leva a ela.
type ViewId = TabId | 'health';

// Só a página de Encontros usa `onOpenCombat`; as outras ignoram as props.
interface PageProps {
  onOpenCombat: () => void;
}

const TABS: { id: TabId; label: string; page: ComponentType<PageProps> }[] = [
  { id: 'campaign', label: 'Campanha', page: CampaignPage },
  { id: 'bestiary', label: 'Bestiário', page: BestiaryPage },
  { id: 'encounters', label: 'Encontros', page: EncountersPage },
  { id: 'combat', label: 'Combate', page: CombatPage },
];

function CampaignView({ tabId, onOpenCombat }: { tabId: TabId; onOpenCombat: () => void }) {
  const { campaign, isLoading, errorMessage, reloadCampaign } = useCampaignStore();
  if (isLoading) {
    return (
      <StatusMessage
        kind="loading"
        message="Carregando campanha… (o servidor pode levar até 1 minuto para acordar)"
      />
    );
  }
  if (errorMessage) {
    return <StatusMessage kind="error" message={errorMessage} onRetry={reloadCampaign} />;
  }
  // A aba Campanha abre mesmo sem campanha: é nela que se cria a primeira.
  if (!campaign && tabId !== 'campaign') {
    return <StatusMessage kind="empty" message="Nenhuma campanha cadastrada." />;
  }
  const Page = TABS.find((tab) => tab.id === tabId)!.page;
  return <Page onOpenCombat={onOpenCombat} />;
}

export default function App() {
  const [viewId, setViewId] = useState<ViewId>('campaign');
  const campaignName = useCampaignStore((state) => state.campaign?.name);
  const loadCampaigns = useCampaignStore((state) => state.loadCampaigns);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  return (
    <div className="flex min-h-screen flex-col bg-beholder-night text-violet-50">
      <header className="flex items-center gap-4 bg-beholder-purple/20 px-6 py-3">
        {/* alt vazio: a logo é decorativa, o nome já está no <h1> ao lado. */}
        <img src={beholderLogo} alt="" className="h-12 w-auto" />
        <h1 className="text-2xl font-bold tracking-wide">Beholder</h1>
        <span className="text-beholder-pink">{campaignName ?? 'Nenhuma campanha selecionada'}</span>
      </header>

      <nav aria-label="Menu principal" className="flex gap-1 border-b border-beholder-purple px-6">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-current={viewId === tab.id ? 'page' : undefined}
            onClick={() => setViewId(tab.id)}
            className="border-b-2 border-transparent px-4 py-3 font-medium text-violet-300 hover:text-white focus-visible:outline-2 focus-visible:outline-beholder-pink aria-[current=page]:border-beholder-pink aria-[current=page]:text-beholder-pink"
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 p-6">
        {viewId === 'health' ? (
          <Health />
        ) : (
          <CampaignView tabId={viewId} onOpenCombat={() => setViewId('combat')} />
        )}
      </main>

      <footer className="border-t border-beholder-purple/50 px-6 py-3 text-sm text-violet-300">
        <button
          type="button"
          onClick={() => setViewId('health')}
          className="underline hover:text-beholder-pink focus-visible:outline-2 focus-visible:outline-beholder-pink"
        >
          Status da API
        </button>
      </footer>
    </div>
  );
}
