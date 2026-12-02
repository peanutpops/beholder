import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionNote, SessionNoteInput } from '../domain/campaign';
import { ApiError } from '../services/api';
import { useCampaignStore } from '../stores/campaign-store';
import { noteFixture } from '../test-fixtures/campaign.fixture';
import NoteForm from './NoteForm';

const saveNoteMock = vi.fn<(noteInput: SessionNoteInput, noteId?: string) => Promise<void>>();
const onSaved = vi.fn();
const onCancel = vi.fn();

function renderForm(note: SessionNote | null) {
  render(<NoteForm note={note} autoFocus={false} onSaved={onSaved} onCancel={onCancel} />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  useCampaignStore.setState({ saveNote: saveNoteMock });
});

describe('NoteForm: erros', () => {
  it('mostra a mensagem geral e a de cada campo no 400', async () => {
    saveNoteMock.mockRejectedValue(
      new ApiError('Dados inválidos.', [
        { field: 'title', message: 'Campo obrigatório.' },
        { field: 'content', message: 'Deve ter no máximo 10000 caracteres.' },
      ]),
    );
    const user = renderForm(null);

    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Dados inválidos.');
    expect(screen.getByRole('textbox', { name: 'Título' })).toHaveAccessibleDescription(
      'Campo obrigatório.',
    );
    expect(screen.getByRole('textbox', { name: 'Texto' })).toHaveAccessibleDescription(
      'Deve ter no máximo 10000 caracteres.',
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('mostra o 404 da nota sem marcar campos', async () => {
    saveNoteMock.mockRejectedValue(new ApiError('Nota não encontrada.'));
    const user = renderForm(noteFixture);

    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Nota não encontrada.');
    expect(screen.getByRole('textbox', { name: 'Título' })).not.toHaveAttribute('aria-invalid');
  });
});

describe('NoteForm: salvar e cancelar', () => {
  it('cria pelo teclado e avisa o título salvo, sem espaços nas pontas', async () => {
    saveNoteMock.mockResolvedValue();
    const user = renderForm(null);

    await user.click(screen.getByRole('textbox', { name: 'Título' }));
    await user.keyboard(' Sessão 2 {Tab}O grupo desceu à mina.');
    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(saveNoteMock).toHaveBeenCalledWith(
      { title: ' Sessão 2 ', content: 'O grupo desceu à mina.' },
      undefined,
    );
    expect(onSaved).toHaveBeenCalledWith('Sessão 2');
  });

  it('edita: carrega a nota e salva com o id dela', async () => {
    saveNoteMock.mockResolvedValue();
    const user = renderForm(noteFixture);

    expect(screen.getByRole('heading', { name: 'Editar Sessão 1' })).toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Texto' }));
    await user.type(screen.getByRole('textbox', { name: 'Texto' }), 'Texto novo.');
    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(saveNoteMock).toHaveBeenCalledWith(
      { title: 'Sessão 1', content: 'Texto novo.' },
      noteFixture.id,
    );
  });

  it('"Cancelar edição" só aparece ao editar e chama onCancel', async () => {
    const user = renderForm(noteFixture);

    await user.click(screen.getByRole('button', { name: 'Cancelar edição' }));

    expect(onCancel).toHaveBeenCalled();
    expect(saveNoteMock).not.toHaveBeenCalled();
  });
});
