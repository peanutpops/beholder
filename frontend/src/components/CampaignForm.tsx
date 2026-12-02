import { useState, type FormEvent } from 'react';
import type { CampaignInput } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import Button from './Button';
import { toFieldErrors } from './field-errors';
import FormField from './FormField';
import StatusMessage from './StatusMessage';

const EMPTY_CAMPAIGN: CampaignInput = { name: '', system: '' };

export default function CampaignForm() {
  const saveCampaign = useCampaignStore((state) => state.saveCampaign);
  const [formValues, setFormValues] = useState(EMPTY_CAMPAIGN);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    setErrorMessage(null);
    try {
      // A store cria e já abre a campanha nova; o formulário fica limpo para a próxima.
      await saveCampaign(formValues);
      setFormValues(EMPTY_CAMPAIGN);
    } catch (error) {
      setFieldErrors(toFieldErrors(error));
      setErrorMessage((error as Error).message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <h3 className="text-lg font-semibold">Nova campanha</h3>
      {isSaving && (
        <StatusMessage
          kind="loading"
          message="Criando campanha… (o servidor pode levar até 1 minuto para acordar)"
        />
      )}
      {errorMessage && <StatusMessage kind="error" message={errorMessage} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Nome da campanha"
          maxLength={100}
          value={formValues.name}
          error={fieldErrors.name}
          onChange={(event) => setFormValues({ ...formValues, name: event.target.value })}
        />
        <FormField
          label="Sistema base (ex.: D&D 5e)"
          maxLength={50}
          value={formValues.system}
          error={fieldErrors.system}
          onChange={(event) => setFormValues({ ...formValues, system: event.target.value })}
        />
      </div>
      <div>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Criando…' : 'Criar campanha'}
        </Button>
      </div>
    </form>
  );
}
