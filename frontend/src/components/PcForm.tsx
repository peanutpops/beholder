import { useState, type FormEvent } from 'react';
import type { PcInput } from '../domain/combat';
import Button from './Button';
import FormField from './FormField';

interface PcFormProps {
  isDisabled: boolean;
  onAdd: (pcInput: PcInput) => void;
}

interface PcFieldErrors {
  name?: string;
  initiative?: string;
}

// Validação no cliente, com as mensagens do contrato: o PUT só sai depois que o PJ já aparece na
// lista (ADR-004), então um 400 não teria como apontar o campo do formulário.
function validatePc(name: string, initiative: string): PcFieldErrors {
  const fieldErrors: PcFieldErrors = {};
  if (name.trim() === '') {
    fieldErrors.name = 'Campo obrigatório.';
  }
  if (initiative.trim() === '') {
    fieldErrors.initiative = 'Campo obrigatório.';
  } else if (!Number.isInteger(Number(initiative))) {
    fieldErrors.initiative = 'Deve ser um número inteiro.';
  }
  return fieldErrors;
}

export default function PcForm({ isDisabled, onAdd }: PcFormProps) {
  const [name, setName] = useState('');
  const [initiative, setInitiative] = useState('');
  const [fieldErrors, setFieldErrors] = useState<PcFieldErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validatePc(name, initiative);
    setFieldErrors(errors);
    if (errors.name || errors.initiative) {
      return;
    }
    onAdd({ name: name.trim(), initiative: Number(initiative) });
    setName('');
    setInitiative('');
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3" noValidate>
      <h3 className="w-full text-lg font-semibold">Adicionar PJ</h3>
      <FormField
        label="Nome do PJ"
        maxLength={100}
        value={name}
        error={fieldErrors.name}
        onChange={(event) => setName(event.target.value)}
      />
      <FormField
        label="Iniciativa"
        type="number"
        step={1}
        value={initiative}
        error={fieldErrors.initiative}
        onChange={(event) => setInitiative(event.target.value)}
      />
      <Button type="submit" disabled={isDisabled}>
        Adicionar PJ
      </Button>
    </form>
  );
}
