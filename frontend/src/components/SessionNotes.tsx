import { useState } from 'react';
import type { SessionNote } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import Button from './Button';
import NoteForm from './NoteForm';
import StatusMessage from './StatusMessage';

const DATE_FORMAT = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

interface NoteListProps {
  notes: SessionNote[];
  onEdit: (note: SessionNote) => void;
  onDelete: (note: SessionNote) => void;
}

function NoteList({ notes, onEdit, onDelete }: NoteListProps) {
  if (notes.length === 0) {
    return <StatusMessage kind="empty" message="Nenhuma nota registrada." />;
  }
  // A API já devolve as notas da mais recente para a mais antiga (contrato, seção 2).
  return (
    <ul aria-label="Notas de sessão" className="flex flex-col gap-3">
      {notes.map((note) => (
        <li key={note.id} className="rounded border border-beholder-purple/50 p-4">
          <article aria-label={note.title} className="flex flex-col gap-2">
            <h4 className="font-semibold wrap-anywhere">{note.title}</h4>
            <time dateTime={note.createdAt} className="text-sm text-violet-300">
              {DATE_FORMAT.format(new Date(note.createdAt))}
            </time>
            <p className="whitespace-pre-wrap wrap-anywhere">{note.content}</p>
            <div className="flex gap-2">
              <Button onClick={() => onEdit(note)} aria-label={`Editar ${note.title}`}>
                Editar
              </Button>
              <Button onClick={() => onDelete(note)} aria-label={`Excluir ${note.title}`}>
                Excluir
              </Button>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

interface Feedback {
  kind: 'success' | 'error';
  message: string;
}

export default function SessionNotes() {
  // O layout só mostra esta seção com a campanha carregada.
  const notes = useCampaignStore((state) => state.campaign!.notes);
  const removeNote = useCampaignStore((state) => state.removeNote);
  const [editingNote, setEditingNote] = useState<SessionNote | null>(null);
  // Trocar a key recria o formulário: limpa os campos depois de salvar e carrega a nota escolhida.
  const [formKey, setFormKey] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  function openForm(note: SessionNote | null) {
    setEditingNote(note);
    setFormKey((key) => key + 1);
    setFeedback(null);
  }

  function handleSaved(noteTitle: string) {
    openForm(null);
    setFeedback({ kind: 'success', message: `${noteTitle} salva.` });
  }

  async function handleDelete(note: SessionNote) {
    if (!window.confirm(`Excluir a nota ${note.title}?`)) {
      return;
    }
    try {
      await removeNote(note.id);
      if (editingNote?.id === note.id) {
        openForm(null);
      }
      setFeedback({ kind: 'success', message: `${note.title} excluída.` });
    } catch (error) {
      setFeedback({ kind: 'error', message: (error as Error).message });
    }
  }

  return (
    <section aria-labelledby="session-notes-title" className="flex flex-col gap-4">
      <h3 id="session-notes-title" className="text-lg font-semibold">
        Notas de sessão
      </h3>
      {feedback && <StatusMessage kind={feedback.kind} message={feedback.message} />}
      <NoteList notes={notes} onEdit={openForm} onDelete={handleDelete} />
      <NoteForm
        key={formKey}
        note={editingNote}
        autoFocus={formKey > 0}
        onSaved={handleSaved}
        onCancel={() => openForm(null)}
      />
    </section>
  );
}
