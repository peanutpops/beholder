import Button from './Button';
import FormField from './FormField';
import type { ActionFormValues } from './monster-form-values';

interface MonsterActionFieldsProps {
  index: number;
  action: ActionFormValues;
  fieldErrors: Record<string, string>;
  onChange: (action: ActionFormValues) => void;
  onRemove: () => void;
}

export default function MonsterActionFields({
  index,
  action,
  fieldErrors,
  onChange,
  onRemove,
}: MonsterActionFieldsProps) {
  const actionNumber = index + 1;
  // O `field` do 400 usa o índice da lista (ex.: `actions.1.name`).
  const errorOf = (field: keyof ActionFormValues) => fieldErrors[`actions.${index}.${field}`];

  return (
    <fieldset className="grid gap-3 rounded border border-beholder-purple/50 p-4 sm:grid-cols-2">
      <legend className="px-1 text-sm font-semibold text-violet-200">Ação {actionNumber}</legend>
      <FormField
        label="Nome da ação"
        value={action.name}
        error={errorOf('name')}
        onChange={(event) => onChange({ ...action, name: event.target.value })}
      />
      <FormField
        label="Descrição"
        value={action.description}
        error={errorOf('description')}
        onChange={(event) => onChange({ ...action, description: event.target.value })}
      />
      <FormField
        label="Bônus de ataque (opcional)"
        type="number"
        value={action.attackBonus}
        error={errorOf('attackBonus')}
        onChange={(event) => onChange({ ...action, attackBonus: event.target.value })}
      />
      <FormField
        label="Fórmula de dano (opcional, ex.: 1d6+2)"
        value={action.damageFormula}
        error={errorOf('damageFormula')}
        onChange={(event) => onChange({ ...action, damageFormula: event.target.value })}
      />
      <div className="sm:col-span-2">
        <Button onClick={onRemove} aria-label={`Remover ação ${actionNumber}`}>
          Remover ação
        </Button>
      </div>
    </fieldset>
  );
}
