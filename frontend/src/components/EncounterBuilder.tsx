import { useState } from 'react';
import type { EncounterMonsterInput, Monster, NewEncounterInput } from '../domain/campaign';
import { addToDraft, removeFromDraft } from '../domain/encounter-builder';
import Button from './Button';
import FormField from './FormField';
import MonsterPicker from './MonsterPicker';

interface EncounterBuilderProps {
  monsters: Monster[];
  isDisabled: boolean;
  onSave: (newEncounterInput: NewEncounterInput) => void;
}

interface DraftListProps {
  monsters: Monster[];
  draft: EncounterMonsterInput[];
  onRemove: (monsterId: string) => void;
}

function DraftList({ monsters, draft, onRemove }: DraftListProps) {
  if (draft.length === 0) {
    return <p className="text-sm text-violet-300 italic">Nenhum monstro adicionado ainda.</p>;
  }
  return (
    <ul aria-label="Monstros do encontro" className="flex flex-col gap-2">
      {draft.map((entry) => {
        const monsterName =
          monsters.find((monster) => monster.id === entry.monsterId)?.name ?? 'Monstro removido';
        return (
          <li key={entry.monsterId} className="flex items-center gap-3">
            <span className="wrap-anywhere">{`${monsterName} × ${entry.quantity}`}</span>
            <Button onClick={() => onRemove(entry.monsterId)} aria-label={`Remover ${monsterName}`}>
              Remover
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

// Monta a lista na tela e só então manda tudo de uma vez; quem salva é a página.
export default function EncounterBuilder({ monsters, isDisabled, onSave }: EncounterBuilderProps) {
  const [name, setName] = useState('');
  const [draft, setDraft] = useState<EncounterMonsterInput[]>([]);
  const [nameError, setNameError] = useState<string>();

  function handleSave() {
    if (name.trim() === '') {
      setNameError('Campo obrigatório.');
      return;
    }
    setNameError(undefined);
    onSave({ name: name.trim(), monsters: draft });
  }

  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">Novo encontro</h3>
      <FormField
        label="Nome do encontro"
        value={name}
        error={nameError}
        onChange={(event) => setName(event.target.value)}
      />
      <MonsterPicker
        monsters={monsters}
        isDisabled={isDisabled}
        onAdd={(entry) => setDraft((current) => addToDraft(current, entry))}
      />
      <DraftList
        monsters={monsters}
        draft={draft}
        onRemove={(monsterId) => setDraft((current) => removeFromDraft(current, monsterId))}
      />
      <div>
        <Button onClick={handleSave} disabled={isDisabled}>
          Salvar encontro
        </Button>
      </div>
    </section>
  );
}
