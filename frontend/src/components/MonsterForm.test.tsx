import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Monster, MonsterInput } from '../domain/campaign';
import { ApiError } from '../services/api';
import { useCampaignStore } from '../stores/campaign-store';
import { goblinFixture, goblinInputFixture } from '../test-fixtures/campaign.fixture';
import MonsterForm from './MonsterForm';

const saveMonsterMock = vi.fn<(monsterInput: MonsterInput, monsterId?: string) => Promise<void>>();
const onSaved = vi.fn();
const onCancel = vi.fn();

function renderForm(monster: Monster | null) {
  render(<MonsterForm monster={monster} autoFocus={false} onSaved={onSaved} onCancel={onCancel} />);
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  // Só a ação usada pelo formulário é trocada; o resto da store fica como está.
  useCampaignStore.setState({ saveMonster: saveMonsterMock });
});

describe('MonsterForm: erros 400', () => {
  it('mostra a mensagem geral e a de cada campo, inclusive dentro da segunda ação', async () => {
    saveMonsterMock.mockRejectedValue(
      new ApiError('Dados inválidos.', [
        { field: 'name', message: 'Campo obrigatório.' },
        { field: 'actions.1.name', message: 'Deve ter no máximo 100 caracteres.' },
      ]),
    );
    const user = renderForm(null);

    await user.click(screen.getByRole('button', { name: 'Adicionar ação' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar ação' }));
    await user.click(screen.getByRole('button', { name: 'Salvar monstro' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Dados inválidos.');
    const nameField = screen.getByRole('textbox', { name: 'Nome' });
    expect(nameField).toHaveAttribute('aria-invalid', 'true');
    expect(nameField).toHaveAccessibleDescription('Campo obrigatório.');

    const firstAction = screen.getByRole('group', { name: 'Ação 1' });
    const secondAction = screen.getByRole('group', { name: 'Ação 2' });
    expect(within(firstAction).getByRole('textbox', { name: 'Nome da ação' })).not.toHaveAttribute(
      'aria-invalid',
    );
    expect(
      within(secondAction).getByRole('textbox', { name: 'Nome da ação' }),
    ).toHaveAccessibleDescription('Deve ter no máximo 100 caracteres.');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('limpa os erros das ações ao remover uma, porque os índices mudam', async () => {
    saveMonsterMock.mockRejectedValue(
      new ApiError('Dados inválidos.', [
        { field: 'actions.0.name', message: 'Campo obrigatório.' },
      ]),
    );
    const user = renderForm(null);

    await user.click(screen.getByRole('button', { name: 'Adicionar ação' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar ação' }));
    await user.click(screen.getByRole('button', { name: 'Salvar monstro' }));
    expect(await screen.findByText('Campo obrigatório.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remover ação 1' }));

    expect(screen.queryByText('Campo obrigatório.')).not.toBeInTheDocument();
  });
});

describe('MonsterForm: outros erros', () => {
  it('mostra a mensagem no topo sem apagar o que foi digitado', async () => {
    saveMonsterMock.mockRejectedValue(new Error('Não foi possível conectar à API.'));
    const user = renderForm(null);

    await user.type(screen.getByRole('textbox', { name: 'Nome' }), 'Lobo');
    await user.click(screen.getByRole('button', { name: 'Salvar monstro' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar à API.');
    expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveValue('Lobo');
    expect(screen.getByRole('button', { name: 'Salvar monstro' })).toBeEnabled();
  });
});

describe('MonsterForm: salvar e cancelar', () => {
  it('cria pelo teclado: converte os campos e avisa o nome salvo, sem espaços nas pontas', async () => {
    saveMonsterMock.mockResolvedValue();
    const user = renderForm(null);

    await user.click(screen.getByRole('textbox', { name: 'Nome' }));
    await user.keyboard('  Lobo {Tab}13{Tab}11{Tab}12 m{Tab}2{Enter}');

    expect(saveMonsterMock).toHaveBeenCalledWith(
      { name: '  Lobo ', ac: 13, maxHp: 11, speed: '12 m', initiativeBonus: 2, actions: [] },
      undefined,
    );
    expect(onSaved).toHaveBeenCalledWith('Lobo');
  });

  it('edita: carrega o monstro e salva com o id dele', async () => {
    saveMonsterMock.mockResolvedValue();
    const user = renderForm(goblinFixture);

    expect(screen.getByRole('heading', { name: 'Editar Goblin' })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'CA' })).toHaveValue(15);
    await user.click(screen.getByRole('button', { name: 'Salvar monstro' }));

    expect(saveMonsterMock).toHaveBeenCalledWith(goblinInputFixture, goblinFixture.id);
  });

  it('"Cancelar edição" só aparece ao editar e chama onCancel', async () => {
    const user = renderForm(goblinFixture);

    await user.click(screen.getByRole('button', { name: 'Cancelar edição' }));

    expect(onCancel).toHaveBeenCalled();
    expect(saveMonsterMock).not.toHaveBeenCalled();
  });

  it('não mostra "Cancelar edição" num monstro novo', () => {
    renderForm(null);

    expect(screen.queryByRole('button', { name: 'Cancelar edição' })).not.toBeInTheDocument();
  });
});
