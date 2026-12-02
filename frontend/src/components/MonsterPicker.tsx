import { useState } from 'react';
import type { EncounterMonsterInput, Monster } from '../domain/campaign';
import { filterMonstersByName, parseQuantity } from '../domain/encounter-builder';
import Button from './Button';
import FormField from './FormField';
import SelectField from './SelectField';

interface MonsterPickerProps {
  monsters: Monster[];
  isDisabled: boolean;
  onAdd: (entry: EncounterMonsterInput) => void;
}

// Serve ao construtor (monta a lista antes de salvar) e a cada encontro salvo (adiciona direto).
export default function MonsterPicker({ monsters, isDisabled, onAdd }: MonsterPickerProps) {
  const [searchText, setSearchText] = useState('');
  const [selectedMonsterId, setSelectedMonsterId] = useState('');
  const [quantityText, setQuantityText] = useState('1');
  const [quantityError, setQuantityError] = useState<string>();

  const matchingMonsters = filterMonstersByName(monsters, searchText);
  // Se o monstro escolhido saiu do filtro, vale o primeiro que sobrou.
  const monsterId =
    matchingMonsters.find((monster) => monster.id === selectedMonsterId)?.id ??
    matchingMonsters[0]?.id;

  function handleAdd() {
    const quantity = parseQuantity(quantityText);
    if (monsterId === undefined) {
      return;
    }
    if (quantity === null) {
      setQuantityError('Informe um número inteiro maior que zero.');
      return;
    }
    setQuantityError(undefined);
    setQuantityText('1');
    onAdd({ monsterId, quantity });
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm text-violet-300">Adicionar monstros</legend>
      <div className="flex flex-wrap items-start gap-3">
        <FormField
          label="Buscar monstro"
          type="search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <SelectField
          label="Monstro"
          value={monsterId ?? ''}
          disabled={matchingMonsters.length === 0}
          onChange={(event) => setSelectedMonsterId(event.target.value)}
        >
          {matchingMonsters.map((monster) => (
            <option key={monster.id} value={monster.id}>
              {monster.name}
            </option>
          ))}
        </SelectField>
        <FormField
          label="Quantidade"
          type="number"
          min={1}
          step={1}
          value={quantityText}
          error={quantityError}
          onChange={(event) => setQuantityText(event.target.value)}
        />
        <Button
          onClick={handleAdd}
          disabled={isDisabled || monsterId === undefined}
          className="mt-6"
        >
          Adicionar
        </Button>
      </div>
      {matchingMonsters.length === 0 && (
        <p className="text-sm text-violet-300 italic">
          {monsters.length === 0
            ? 'Nenhum monstro cadastrado no Bestiário.'
            : 'Nenhum monstro encontrado para essa busca.'}
        </p>
      )}
    </fieldset>
  );
}
