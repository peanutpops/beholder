import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CampaignInput } from '../domain/campaign';
import { ApiError } from '../services/api';
import { useCampaignStore } from '../stores/campaign-store';
import CampaignForm from './CampaignForm';

const saveCampaignMock = vi.fn<(campaignInput: CampaignInput) => Promise<void>>();

function renderForm() {
  render(<CampaignForm />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  useCampaignStore.setState({ saveCampaign: saveCampaignMock });
});

describe('CampaignForm', () => {
  it('cria pelo teclado com nome e sistema base', async () => {
    saveCampaignMock.mockResolvedValue();
    const user = renderForm();

    await user.click(screen.getByRole('textbox', { name: 'Nome da campanha' }));
    await user.keyboard('Mina Perdida{Tab}D&D 5e{Enter}');

    expect(saveCampaignMock).toHaveBeenCalledWith({ name: 'Mina Perdida', system: 'D&D 5e' });
    expect(screen.getByRole('textbox', { name: 'Nome da campanha' })).toHaveValue('');
  });

  it('mostra o aviso de carregamento enquanto cria', async () => {
    saveCampaignMock.mockReturnValue(new Promise(() => {}));
    const user = renderForm();

    await user.click(screen.getByRole('button', { name: 'Criar campanha' }));

    expect(screen.getByRole('status')).toHaveTextContent('pode levar até 1 minuto');
    expect(screen.getByRole('button', { name: 'Criando…' })).toBeDisabled();
  });

  it('mostra a mensagem geral e a de cada campo no 400', async () => {
    saveCampaignMock.mockRejectedValue(
      new ApiError('Dados inválidos.', [
        { field: 'name', message: 'Campo obrigatório.' },
        { field: 'system', message: 'Campo obrigatório.' },
      ]),
    );
    const user = renderForm();

    await user.click(screen.getByRole('button', { name: 'Criar campanha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Dados inválidos.');
    for (const label of ['Nome da campanha', 'Sistema base (ex.: D&D 5e)']) {
      const field = screen.getByRole('textbox', { name: label });
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription('Campo obrigatório.');
    }
    expect(screen.getByRole('button', { name: 'Criar campanha' })).toBeEnabled();
  });

  it('mostra outros erros sem marcar campos e sem apagar o que foi digitado', async () => {
    saveCampaignMock.mockRejectedValue(new Error('Não foi possível conectar à API.'));
    const user = renderForm();

    await user.type(screen.getByRole('textbox', { name: 'Nome da campanha' }), 'Mina');
    await user.click(screen.getByRole('button', { name: 'Criar campanha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar à API.');
    const nameField = screen.getByRole('textbox', { name: 'Nome da campanha' });
    expect(nameField).toHaveValue('Mina');
    expect(nameField).not.toHaveAttribute('aria-invalid');
  });
});
