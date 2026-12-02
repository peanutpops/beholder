import { useState, type FormEvent } from 'react';
import type { Monster } from '../domain/campaign';
import { ApiError } from '../services/api';
import { useCampaignStore } from '../stores/campaign-store';
import Button from './Button';
import FormField from './FormField';
import MonsterActionFields from './MonsterActionFields';
import StatusMessage from './StatusMessage';
import {
  EMPTY_ACTION,
  toMonsterFormValues,
  toMonsterInput,
  type ActionFormValues,
  type MonsterFormValues,
} from './monster-form-values';

interface MonsterFormProps {
  // null = criar um monstro novo.
  monster: Monster | null;
  autoFocus: boolean;
  onSaved: (monsterName: string) => void;
  onCancel: () => void;
}

function toFieldErrors(error: ApiError): Record<string, string> {
  return Object.fromEntries(error.details.map((detail) => [detail.field, detail.message]));
}

export default function MonsterForm({ monster, autoFocus, onSaved, onCancel }: MonsterFormProps) {
  const saveMonster = useCampaignStore((state) => state.saveMonster);
  const [formValues, setFormValues] = useState(() => toMonsterFormValues(monster));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const setField = (field: keyof MonsterFormValues, value: string) =>
    setFormValues({ ...formValues, [field]: value });

  const setAction = (index: number, action: ActionFormValues) =>
    setFormValues({
      ...formValues,
      actions: formValues.actions.map((item, i) => (i === index ? action : item)),
    });

  // Os erros das ações apontam índices (`actions.1.name`), que mudam ao adicionar ou remover.
  const replaceActions = (actions: ActionFormValues[]) => {
    setFormValues({ ...formValues, actions });
    setFieldErrors({});
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    setErrorMessage(null);
    try {
      await saveMonster(toMonsterInput(formValues), monster?.id);
      onSaved(formValues.name.trim());
    } catch (error) {
      const isValidationError = error instanceof ApiError && error.details.length > 0;
      setFieldErrors(isValidationError ? toFieldErrors(error) : {});
      setErrorMessage((error as Error).message);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <h3 className="text-lg font-semibold">
        {monster ? `Editar ${monster.name}` : 'Novo monstro'}
      </h3>
      {errorMessage && <StatusMessage kind="error" message={errorMessage} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <FormField
          label="Nome"
          autoFocus={autoFocus}
          value={formValues.name}
          error={fieldErrors.name}
          onChange={(event) => setField('name', event.target.value)}
        />
        <FormField
          label="CA"
          type="number"
          value={formValues.ac}
          error={fieldErrors.ac}
          onChange={(event) => setField('ac', event.target.value)}
        />
        <FormField
          label="PV máximo"
          type="number"
          value={formValues.maxHp}
          error={fieldErrors.maxHp}
          onChange={(event) => setField('maxHp', event.target.value)}
        />
        <FormField
          label="Deslocamento (ex.: 9 m)"
          value={formValues.speed}
          error={fieldErrors.speed}
          onChange={(event) => setField('speed', event.target.value)}
        />
        <FormField
          label="Bônus de iniciativa"
          type="number"
          value={formValues.initiativeBonus}
          error={fieldErrors.initiativeBonus}
          onChange={(event) => setField('initiativeBonus', event.target.value)}
        />
      </div>

      {formValues.actions.map((action, index) => (
        <MonsterActionFields
          key={index}
          index={index}
          action={action}
          fieldErrors={fieldErrors}
          onChange={(changedAction) => setAction(index, changedAction)}
          onRemove={() => replaceActions(formValues.actions.filter((_, i) => i !== index))}
        />
      ))}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => replaceActions([...formValues.actions, EMPTY_ACTION])}>
          Adicionar ação
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Salvando…' : 'Salvar monstro'}
        </Button>
        {monster && <Button onClick={onCancel}>Cancelar edição</Button>}
      </div>
    </form>
  );
}
