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

const TABS: { id: TabId; label: string; page: ComponentType }[] = [
  { id: 'campaign', label: 'Campanha', page: CampaignPage },
  { id: 'bestiary', label: 'Bestiário', page: BestiaryPage },
  { id: 'encounters', label: 'Encontros', page: EncountersPage },
  { id: 'combat', label: 'Combate', page: CombatPage },
];

function CampaignView({ tabId }: { tabId: TabId }) {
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
  if (!campaign) {
    return <StatusMessage kind="empty" message="Nenhuma campanha cadastrada." />;
  }
  const Page = TABS.find((tab) => tab.id === tabId)!.page;
  return <Page />;
}

export default function App() {
  const [viewId, setViewId] = useState<ViewId>('campaign');
  const campaignName = useCampaignStore((state) => state.campaign?.name);
  const loadFirstCampaign = useCampaignStore((state) => state.loadFirstCampaign);

  useEffect(() => {
    loadFirstCampaign();
  }, [loadFirstCampaign]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="flex items-baseline gap-3 bg-slate-900 px-6 py-4 text-white">
        <h1 className="text-2xl font-bold">Beholder</h1>
        <span className="text-slate-300">{campaignName ?? 'Nenhuma campanha selecionada'}</span>
      </header>

      <nav
        aria-label="Menu principal"
        className="flex gap-1 border-b border-slate-300 bg-white px-6"
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-current={viewId === tab.id ? 'page' : undefined}
            onClick={() => setViewId(tab.id)}
            className="border-b-2 border-transparent px-4 py-3 font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 aria-[current=page]:border-indigo-600 aria-[current=page]:text-indigo-700"
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 p-6">
        {viewId === 'health' ? <Health /> : <CampaignView tabId={viewId} />}
      </main>

      <footer className="border-t border-slate-300 px-6 py-3 text-sm text-slate-500">
        <button
          type="button"
          onClick={() => setViewId('health')}
          className="underline hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          Status da API
        </button>
      </footer>
    </div>
  );
}
