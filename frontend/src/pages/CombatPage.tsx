import { useHotkeys } from 'react-hotkeys-hook';
import Button from '../components/Button';
import PcForm from '../components/PcForm';
import StatusMessage from '../components/StatusMessage';
import type { Encounter } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import { useCombatStore } from '../stores/combat-store';

function CombatantList({ encounter }: { encounter: Encounter }) {
  if (encounter.combatants.length === 0) {
    return <StatusMessage kind="empty" message="Nenhum participante neste combate." />;
  }
  return (
    <ol aria-label="Ordem de iniciativa" className="flex flex-col gap-2">
      {encounter.combatants.map((combatant, index) => (
        <li
          // PJ recém-adicionado ainda não tem id: o servidor o cria no PUT.
          key={combatant.id ?? `new-pc-${index}`}
          aria-current={index === encounter.turnIndex ? 'step' : undefined}
          className="flex items-center gap-4 rounded border border-beholder-purple px-4 py-2 aria-[current=step]:border-beholder-pink aria-[current=step]:bg-beholder-pink/10"
        >
          <span className="w-10 text-right text-lg font-bold">{combatant.initiative ?? '—'}</span>
          <span className="flex-1">{combatant.name}</span>
          <span className="text-sm text-violet-300">{combatant.type === 'pc' ? 'PJ' : 'PNJ'}</span>
        </li>
      ))}
    </ol>
  );
}

function SaveStatus() {
  const { isSaving, saveErrorMessage, retrySave } = useCombatStore();
  if (saveErrorMessage) {
    return (
      <StatusMessage
        kind="error"
        message={`O combate não foi salvo: ${saveErrorMessage}`}
        onRetry={isSaving ? undefined : retrySave}
      />
    );
  }
  return isSaving ? <StatusMessage kind="loading" message="Salvando combate…" /> : null;
}

export default function CombatPage() {
  const encounter = useCampaignStore((state) =>
    state.campaign?.encounters.find((campaignEncounter) => campaignEncounter.isActive),
  );
  const { isSaving, rollInitiatives, nextTurn, addPc, endCombat } = useCombatStore();
  const hasCombatants = (encounter?.combatants.length ?? 0) > 0;

  // Desligado em campos de formulário (padrão da biblioteca) e em botões: neles o Espaço já
  // aciona o próprio botão, e o turno não pode avançar junto.
  useHotkeys('space', () => nextTurn(), {
    enabled: hasCombatants && !isSaving,
    preventDefault: true,
    ignoreEventWhen: (event) => event.target instanceof HTMLButtonElement,
  });

  if (!encounter) {
    return (
      <section className="flex flex-col gap-4">
        <SaveStatus />
        <StatusMessage
          kind="empty"
          message="Nenhum combate ativo. Carregue um encontro na aba Encontros."
        />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-4">
        <h2 className="text-xl font-semibold">{encounter.name}</h2>
        <p className="text-beholder-pink">Rodada {encounter.round}</p>
      </div>
      <SaveStatus />
      <div className="flex flex-wrap gap-2">
        <Button onClick={rollInitiatives} disabled={isSaving || !hasCombatants}>
          Rolar Iniciativas
        </Button>
        <Button onClick={nextTurn} disabled={isSaving || !hasCombatants}>
          Próximo Turno
        </Button>
        <Button onClick={endCombat} disabled={isSaving}>
          Encerrar Combate
        </Button>
      </div>
      <p className="text-sm text-violet-300">Atalho: Espaço avança o turno.</p>
      <CombatantList encounter={encounter} />
      <PcForm isDisabled={isSaving} onAdd={addPc} />
    </section>
  );
}
