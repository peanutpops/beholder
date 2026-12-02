import { useId } from 'react';
import type { Encounter, EncounterMonsterInput, Monster } from '../domain/campaign';
import Button from './Button';
import MonsterPicker from './MonsterPicker';

interface EncounterCardProps {
  encounter: Encounter;
  monsters: Monster[];
  isDisabled: boolean;
  onLoad: (encounter: Encounter) => void;
  onDelete: (encounter: Encounter) => void;
  onAddMonster: (encounter: Encounter, entry: EncounterMonsterInput) => void;
}

function CombatantNames({ encounter }: { encounter: Encounter }) {
  if (encounter.combatants.length === 0) {
    return <p className="text-sm text-violet-300 italic">Nenhum combatente neste encontro.</p>;
  }
  return (
    <ul aria-label={`Combatentes de ${encounter.name}`} className="flex flex-wrap gap-2">
      {encounter.combatants.map((combatant, index) => (
        <li
          // PJ recém-adicionado ainda não tem id: o servidor o cria no PUT.
          key={combatant.id ?? `new-pc-${index}`}
          className="rounded border border-beholder-purple/60 px-2 py-1 text-sm"
        >
          {combatant.type === 'pc' ? `${combatant.name} (PJ)` : combatant.name}
        </li>
      ))}
    </ul>
  );
}

export default function EncounterCard({
  encounter,
  monsters,
  isDisabled,
  onLoad,
  onDelete,
  onAddMonster,
}: EncounterCardProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded border border-beholder-purple p-4"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h3 id={headingId} className="text-lg font-semibold wrap-anywhere">
          {encounter.name}
        </h3>
        {encounter.isActive && (
          <span className="rounded bg-beholder-pink/20 px-2 py-0.5 text-sm text-beholder-pink">
            Ativo
          </span>
        )}
      </div>
      <CombatantNames encounter={encounter} />
      <MonsterPicker
        monsters={monsters}
        isDisabled={isDisabled}
        onAdd={(entry) => onAddMonster(encounter, entry)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => onLoad(encounter)}
          disabled={isDisabled}
          aria-label={`Carregar Encontro ${encounter.name}`}
        >
          Carregar Encontro
        </Button>
        <Button
          onClick={() => onDelete(encounter)}
          disabled={isDisabled}
          aria-label={`Excluir ${encounter.name}`}
        >
          Excluir
        </Button>
      </div>
    </section>
  );
}
