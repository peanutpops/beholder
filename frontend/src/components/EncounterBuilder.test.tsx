import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Monster, NewEncounterInput } from '../domain/campaign';
import { goblinFixture, wolfFixture } from '../test-fixtures/campaign.fixture';
import EncounterBuilder from './EncounterBuilder';

const onSaveMock = vi.fn<(newEncounterInput: NewEncounterInput) => void>();

function renderBuilder(options: { monsters?: Monster[]; isDisabled?: boolean } = {}) {
  const { monsters = [goblinFixture, wolfFixture], isDisabled = false } = options;
  render(<EncounterBuilder monsters={monsters} isDisabled={isDisabled} onSave={onSaveMock} />);
  return userEvent.setup();
}

type UserSession = ReturnType<typeof userEvent.setup>;

async function addMonster(user: UserSession, search: string, quantity: string) {
  await user.clear(screen.getByRole('searchbox', { name: 'Buscar monstro' }));
  await user.type(screen.getByRole('searchbox', { name: 'Buscar monstro' }), search);
  await user.clear(screen.getByRole('spinbutton', { name: 'Quantidade' }));
  await user.type(screen.getByRole('spinbutton', { name: 'Quantidade' }), quantity);
  await user.click(screen.getByRole('button', { name: 'Adicionar' }));
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('EncounterBuilder: montar e salvar', () => {
  it('busca "Goblin", adiciona 3 instâncias e salva o encontro com a lista montada', async () => {
    const user = renderBuilder();

    await user.type(screen.getByRole('textbox', { name: 'Nome do encontro' }), 'Emboscada');
    await addMonster(user, 'Goblin', '3');
    expect(
      within(screen.getByRole('list', { name: 'Monstros do encontro' })).getByText('Goblin × 3'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar encontro' }));

    expect(onSaveMock).toHaveBeenCalledWith({
      name: 'Emboscada',
      monsters: [{ monsterId: goblinFixture.id, quantity: 3 }],
    });
  });

  it('soma a quantidade quando o mesmo monstro é adicionado de novo', async () => {
    const user = renderBuilder();

    await addMonster(user, 'Goblin', '2');
    await addMonster(user, 'Goblin', '1');

    expect(screen.getByText('Goblin × 3')).toBeInTheDocument();
  });

  it('Remover tira o monstro da lista', async () => {
    const user = renderBuilder();
    await addMonster(user, 'Lobo', '1');

    await user.click(screen.getByRole('button', { name: 'Remover Lobo' }));

    expect(screen.queryByRole('list', { name: 'Monstros do encontro' })).not.toBeInTheDocument();
    expect(screen.getByText('Nenhum monstro adicionado ainda.')).toBeInTheDocument();
  });

  it('exige o nome do encontro', async () => {
    const user = renderBuilder();

    await user.click(screen.getByRole('button', { name: 'Salvar encontro' }));

    expect(screen.getByRole('textbox', { name: 'Nome do encontro' })).toHaveAccessibleDescription(
      'Campo obrigatório.',
    );
    expect(onSaveMock).not.toHaveBeenCalled();
  });
});

describe('EncounterBuilder: busca e quantidade', () => {
  it('o campo de busca filtra os monstros oferecidos pelo nome', async () => {
    const user = renderBuilder();

    await user.type(screen.getByRole('searchbox', { name: 'Buscar monstro' }), 'lob');

    const select = screen.getByRole('combobox', { name: 'Monstro' });
    const options = within(select).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Lobo']);
  });

  it('avisa quando nenhum monstro combina e bloqueia o Adicionar', async () => {
    const user = renderBuilder();

    await user.type(screen.getByRole('searchbox', { name: 'Buscar monstro' }), 'dragão');

    expect(screen.getByText('Nenhum monstro encontrado para essa busca.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar' })).toBeDisabled();
  });

  it('avisa quando o bestiário está vazio', () => {
    renderBuilder({ monsters: [] });

    expect(screen.getByText('Nenhum monstro cadastrado no Bestiário.')).toBeInTheDocument();
  });

  it('recusa quantidade zero e não adiciona nada', async () => {
    const user = renderBuilder();

    await addMonster(user, 'Goblin', '0');

    expect(screen.getByRole('spinbutton', { name: 'Quantidade' })).toHaveAccessibleDescription(
      'Informe um número inteiro maior que zero.',
    );
    expect(screen.queryByRole('list', { name: 'Monstros do encontro' })).not.toBeInTheDocument();
  });

  it('bloqueia Adicionar e Salvar enquanto a página está gravando', () => {
    renderBuilder({ isDisabled: true });

    expect(screen.getByRole('button', { name: 'Adicionar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Salvar encontro' })).toBeDisabled();
  });
});
