import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNote, deleteNote, fetchCampaign, updateNote } from '../services/api';
import { campaignFixture, noteFixture } from '../test-fixtures/campaign.fixture';
import { useCampaignStore } from './campaign-store';

// Separado de campaign-store.test.ts só pelo limite de 300 linhas por arquivo (AGENTS.md, seção 5).
vi.mock('../services/api', () => ({
  fetchCampaign: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  useCampaignStore.setState(useCampaignStore.getInitialState());
});

describe('saveNote e removeNote', () => {
  const noteInput = { title: noteFixture.title, content: noteFixture.content };

  beforeEach(() => {
    useCampaignStore.setState({ campaign: campaignFixture });
    vi.mocked(fetchCampaign).mockResolvedValue(campaignFixture);
  });

  it('sem noteId, cria a nota na campanha atual e recarrega', async () => {
    await useCampaignStore.getState().saveNote(noteInput);

    expect(createNote).toHaveBeenCalledWith(campaignFixture.id, noteInput);
    expect(updateNote).not.toHaveBeenCalled();
    expect(fetchCampaign).toHaveBeenCalledWith(campaignFixture.id);
  });

  it('com noteId, edita a nota e recarrega', async () => {
    await useCampaignStore.getState().saveNote(noteInput, noteFixture.id);

    expect(updateNote).toHaveBeenCalledWith(noteFixture.id, noteInput);
    expect(createNote).not.toHaveBeenCalled();
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('repassa o erro da gravação sem recarregar', async () => {
    vi.mocked(createNote).mockRejectedValue(new Error('Dados inválidos.'));

    await expect(useCampaignStore.getState().saveNote(noteInput)).rejects.toThrow(
      'Dados inválidos.',
    );
    expect(fetchCampaign).not.toHaveBeenCalled();
  });

  it('exclui a nota e recarrega', async () => {
    await useCampaignStore.getState().removeNote(noteFixture.id);

    expect(deleteNote).toHaveBeenCalledWith(noteFixture.id);
    expect(fetchCampaign).toHaveBeenCalled();
  });

  it('repassa o erro da exclusão sem recarregar', async () => {
    vi.mocked(deleteNote).mockRejectedValue(new Error('Nota não encontrada.'));

    await expect(useCampaignStore.getState().removeNote(noteFixture.id)).rejects.toThrow(
      'Nota não encontrada.',
    );
    expect(fetchCampaign).not.toHaveBeenCalled();
  });
});
