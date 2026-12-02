import { useState } from 'react';
import EncounterBuilder from '../components/EncounterBuilder';
import EncounterCard from '../components/EncounterCard';
import StatusMessage from '../components/StatusMessage';
import type { Encounter, EncounterMonsterInput, NewEncounterInput } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';

interface EncountersPageProps {
  // Carregar um encontro leva o mestre para a aba Combate.
  onOpenCombat: () => void;
}

interface Feedback {
  kind: 'loading' | 'success' | 'error';
  message: string;
}

const LOADING_FEEDBACK: Feedback = { kind: 'loading', message: 'Processando…' };

function buildDeleteConfirmation(encounter: Encounter): string {
  const activeNote = encounter.isActive ? ' Ele é o combate ativo.' : '';
  return `Excluir o encontro ${encounter.name}?${activeNote} Os combatentes serão excluídos.`;
}

export default function EncountersPage({ onOpenCombat }: EncountersPageProps) {
  // O layout só mostra a página com a campanha carregada.
  const { monsters, encounters } = useCampaignStore((state) => state.campaign!);
  const { saveEncounter, addMonsters, loadEncounter, removeEncounter } = useCampaignStore();
  const [isBusy, setIsBusy] = useState(false);
  // Resultado da última ação; role="status"/"alert" faz o leitor de tela anunciar.
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  // Trocar a key recria o construtor: limpa nome e lista depois de salvar.
  const [builderKey, setBuilderKey] = useState(0);

  // Mostra a message do contrato (400, 404, 409) quando a ação falha. Devolve se deu certo.
  async function runAction(action: () => Promise<void>, successMessage?: string) {
    setIsBusy(true);
    setFeedback(null);
    try {
      await action();
      setFeedback(successMessage ? { kind: 'success', message: successMessage } : null);
      return true;
    } catch (error) {
      setFeedback({ kind: 'error', message: (error as Error).message });
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSave(newEncounterInput: NewEncounterInput) {
    const isSaved = await runAction(
      () => saveEncounter(newEncounterInput),
      `Encontro ${newEncounterInput.name} salvo.`,
    );
    if (isSaved) {
      setBuilderKey((key) => key + 1);
    }
  }

  function handleAddMonster(encounter: Encounter, entry: EncounterMonsterInput) {
    return runAction(
      () => addMonsters(encounter.id, [entry]),
      `Monstros adicionados a ${encounter.name}.`,
    );
  }

  async function handleLoad(encounter: Encounter) {
    const isLoaded = await runAction(() => loadEncounter(encounter));
    if (isLoaded) {
      onOpenCombat();
    }
  }

  async function handleDelete(encounter: Encounter) {
    const isConfirmed = window.confirm(buildDeleteConfirmation(encounter));
    if (!isConfirmed) {
      return;
    }
    await runAction(() => removeEncounter(encounter.id), `Encontro ${encounter.name} excluído.`);
  }

  const status = isBusy ? LOADING_FEEDBACK : feedback;
  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">Encontros</h2>
      {status && <StatusMessage kind={status.kind} message={status.message} />}
      {encounters.length === 0 ? (
        <StatusMessage kind="empty" message="Nenhum encontro cadastrado." />
      ) : (
        <ul aria-label="Encontros da campanha" className="flex flex-col gap-4">
          {encounters.map((encounter) => (
            <li key={encounter.id}>
              <EncounterCard
                encounter={encounter}
                monsters={monsters}
                isDisabled={isBusy}
                onLoad={handleLoad}
                onDelete={handleDelete}
                onAddMonster={handleAddMonster}
              />
            </li>
          ))}
        </ul>
      )}
      <EncounterBuilder
        key={builderKey}
        monsters={monsters}
        isDisabled={isBusy}
        onSave={handleSave}
      />
    </div>
  );
}
