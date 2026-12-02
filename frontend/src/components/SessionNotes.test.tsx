import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionNote, SessionNoteInput } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';
import { campaignFixture, noteFixture } from '../test-fixtures/campaign.fixture';
import SessionNotes from './SessionNotes';

const saveNoteMock = vi.fn<(noteInput: SessionNoteInput, noteId?: string) => Promise<void>>();
const removeNoteMock = vi.fn<(noteId: string) => Promise<void>>();
const confirmMock = vi.fn<(message?: string) => boolean>();

function renderNotes(notes: SessionNote[] = [noteFixture]) {
  useCampaignStore.setState({
    campaign: { ...campaignFixture, notes },
    saveNote: saveNoteMock,
    removeNote: removeNoteMock,
  });
  render(<SessionNotes />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('confirm', confirmMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SessionNotes: lista', () => {
  it('mostra título, data de criação e texto de cada nota', () => {
    renderNotes();

    const note = screen.getByRole('article', { name: 'Sessão 1' });
    const expectedDate = new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(noteFixture.createdAt));
    expect(within(note).getByText(expectedDate)).toHaveAttribute('datetime', noteFixture.createdAt);
    expect(within(note).getByText(noteFixture.content)).toBeInTheDocument();
  });

  it('mostra "Nenhuma nota registrada." quando não há notas', () => {
    renderNotes([]);

    expect(screen.getByRole('status')).toHaveTextContent('Nenhuma nota registrada.');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});

describe('SessionNotes: editar e salvar', () => {
  it('Editar carrega a nota no formulário e leva o foco ao Título', async () => {
    const user = renderNotes();

    await user.click(screen.getByRole('button', { name: 'Editar Sessão 1' }));

    expect(screen.getByRole('heading', { name: 'Editar Sessão 1' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Título' })).toHaveFocus();
  });

  it('depois de salvar, avisa e volta ao formulário de nota nova', async () => {
    saveNoteMock.mockResolvedValue();
    const user = renderNotes();

    await user.click(screen.getByRole('button', { name: 'Editar Sessão 1' }));
    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(await screen.findByText('Sessão 1 salva.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nova nota' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Título' })).toHaveValue('');
  });
});

describe('SessionNotes: excluir', () => {
  it('pede confirmação e exclui', async () => {
    confirmMock.mockReturnValue(true);
    removeNoteMock.mockResolvedValue();
    const user = renderNotes();

    await user.click(screen.getByRole('button', { name: 'Excluir Sessão 1' }));

    expect(confirmMock).toHaveBeenCalledWith('Excluir a nota Sessão 1?');
    expect(removeNoteMock).toHaveBeenCalledWith(noteFixture.id);
    expect(await screen.findByText('Sessão 1 excluída.')).toBeInTheDocument();
  });

  it('não exclui quando o mestre cancela a confirmação', async () => {
    confirmMock.mockReturnValue(false);
    const user = renderNotes();

    await user.click(screen.getByRole('button', { name: 'Excluir Sessão 1' }));

    expect(removeNoteMock).not.toHaveBeenCalled();
  });

  it('mostra o erro da exclusão', async () => {
    confirmMock.mockReturnValue(true);
    removeNoteMock.mockRejectedValue(new Error('Nota não encontrada.'));
    const user = renderNotes();

    await user.click(screen.getByRole('button', { name: 'Excluir Sessão 1' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Nota não encontrada.');
  });
});
