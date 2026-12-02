import { useState } from 'react';
import Button from '../components/Button';
import CampaignForm from '../components/CampaignForm';
import SelectField from '../components/SelectField';
import SessionNotes from '../components/SessionNotes';
import StatusMessage from '../components/StatusMessage';
import type { Campaign } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';

const WAKE_UP_NOTICE = '(o servidor pode levar até 1 minuto para acordar)';

function CampaignSelector({ campaign }: { campaign: Campaign }) {
  const campaigns = useCampaignStore((state) => state.campaigns);
  const selectCampaign = useCampaignStore((state) => state.selectCampaign);
  const removeCampaign = useCampaignStore((state) => state.removeCampaign);
  // Carregamento local: a página continua na tela enquanto troca ou exclui (não "pisca").
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function runWithLoading(message: string, action: () => Promise<void>) {
    setLoadingMessage(`${message} ${WAKE_UP_NOTICE}`);
    setErrorMessage(null);
    try {
      await action();
    } catch (error) {
      setErrorMessage((error as Error).message);
    } finally {
      setLoadingMessage(null);
    }
  }

  function handleChange(campaignId: string) {
    // As outras abas leem a campanha da store: passam a mostrar a escolhida.
    return runWithLoading('Carregando campanha…', () => selectCampaign(campaignId));
  }

  function handleDelete() {
    const isConfirmed = window.confirm(
      `Excluir a campanha ${campaign.name}? As notas, os monstros e os encontros dela também serão apagados.`,
    );
    if (!isConfirmed) {
      return;
    }
    return runWithLoading('Excluindo campanha…', () => removeCampaign(campaign.id));
  }

  return (
    <div className="flex flex-col gap-3">
      {loadingMessage && <StatusMessage kind="loading" message={loadingMessage} />}
      {errorMessage && <StatusMessage kind="error" message={errorMessage} />}
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Campanha atual"
          value={campaign.id}
          disabled={loadingMessage !== null}
          onChange={(event) => handleChange(event.target.value)}
        >
          {campaigns.map((campaignSummary) => (
            <option key={campaignSummary.id} value={campaignSummary.id}>
              {campaignSummary.name} ({campaignSummary.system})
            </option>
          ))}
        </SelectField>
        <Button onClick={handleDelete} disabled={loadingMessage !== null}>
          Excluir campanha
        </Button>
      </div>
    </div>
  );
}

export default function CampaignPage() {
  // Diferente das outras abas, esta abre sem campanha: é aqui que se cria a primeira.
  const campaign = useCampaignStore((state) => state.campaign);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">Campanha</h2>
      {campaign ? (
        <CampaignSelector campaign={campaign} />
      ) : (
        <StatusMessage kind="empty" message="Nenhuma campanha cadastrada." />
      )}
      <CampaignForm />
      {/* A key recria as notas ao trocar de campanha: descarta a nota que estava em edição. */}
      {campaign && <SessionNotes key={campaign.id} />}
    </div>
  );
}
