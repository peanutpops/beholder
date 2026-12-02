import { useState, type FormEvent } from 'react';
import type { SessionNote, SessionNoteInput } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import Button from './Button';
import { toFieldErrors } from './field-errors';
import FormField from './FormField';
import StatusMessage from './StatusMessage';
import TextAreaField from './TextAreaField';

interface NoteFormProps {
  // null = criar uma nota nova.
  note: SessionNote | null;
  autoFocus: boolean;
  onSaved: (noteTitle: string) => void;
  onCancel: () => void;
}

export default function NoteForm({ note, autoFocus, onSaved, onCancel }: NoteFormProps) {
  const saveNote = useCampaignStore((state) => state.saveNote);
  const [formValues, setFormValues] = useState<SessionNoteInput>({
    title: note?.title ?? '',
    content: note?.content ?? '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    setErrorMessage(null);
    try {
      await saveNote(formValues, note?.id);
      onSaved(formValues.title.trim());
    } catch (error) {
      setFieldErrors(toFieldErrors(error));
      setErrorMessage((error as Error).message);
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <h3 className="text-lg font-semibold">{note ? `Editar ${note.title}` : 'Nova nota'}</h3>
      {errorMessage && <StatusMessage kind="error" message={errorMessage} />}
      <FormField
        label="Título"
        autoFocus={autoFocus}
        maxLength={150}
        value={formValues.title}
        error={fieldErrors.title}
        onChange={(event) => setFormValues({ ...formValues, title: event.target.value })}
      />
      <TextAreaField
        label="Texto"
        maxLength={10000}
        value={formValues.content}
        error={fieldErrors.content}
        onChange={(event) => setFormValues({ ...formValues, content: event.target.value })}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Salvando…' : 'Salvar nota'}
        </Button>
        {note && <Button onClick={onCancel}>Cancelar edição</Button>}
      </div>
    </form>
  );
}
