import { useState } from 'react';
import Button from '../components/Button';
import MonsterForm from '../components/MonsterForm';
import StatusMessage from '../components/StatusMessage';
import type { Monster } from '../domain/campaign';
import { useCampaignStore } from '../stores/campaign-store';

function formatBonus(bonus: number): string {
  return bonus >= 0 ? `+${bonus}` : String(bonus);
}

interface MonsterTableProps {
  monsters: Monster[];
  onEdit: (monster: Monster) => void;
  onDelete: (monster: Monster) => void;
}

function MonsterTable({ monsters, onEdit, onDelete }: MonsterTableProps) {
  if (monsters.length === 0) {
    return <StatusMessage kind="empty" message="Nenhum monstro cadastrado." />;
  }
  return (
    <table className="w-full text-left [&_td]:px-2 [&_th]:px-2">
      <thead className="border-b border-beholder-purple text-sm text-violet-300">
        <tr>
          <th className="py-2">Nome</th>
          <th>CA</th>
          <th>PV</th>
          <th>Deslocamento</th>
          <th>Iniciativa</th>
          <th>
            <span className="sr-only">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {monsters.map((monster) => (
          <tr key={monster.id} className="border-b border-beholder-purple/30">
            <td className="py-2 wrap-anywhere">{monster.name}</td>
            <td>{monster.ac}</td>
            <td>{monster.maxHp}</td>
            <td>{monster.speed}</td>
            <td>{formatBonus(monster.initiativeBonus)}</td>
            <td>
              <div className="flex justify-end gap-2 py-2">
                <Button onClick={() => onEdit(monster)} aria-label={`Editar ${monster.name}`}>
                  Editar
                </Button>
                <Button onClick={() => onDelete(monster)} aria-label={`Excluir ${monster.name}`}>
                  Excluir
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface Feedback {
  kind: 'success' | 'error';
  message: string;
}

export default function BestiaryPage() {
  // O layout só mostra a página com a campanha carregada.
  const monsters = useCampaignStore((state) => state.campaign!.monsters);
  const removeMonster = useCampaignStore((state) => state.removeMonster);
  const [editingMonster, setEditingMonster] = useState<Monster | null>(null);
  // Trocar a key recria o formulário: limpa os campos depois de salvar e carrega o monstro escolhido.
  const [formKey, setFormKey] = useState(0);
  // Avisa o resultado de salvar ou excluir; role="status" faz o leitor de tela anunciar.
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  function openForm(monster: Monster | null) {
    setEditingMonster(monster);
    setFormKey((key) => key + 1);
    setFeedback(null);
  }

  function handleSaved(monsterName: string) {
    openForm(null);
    setFeedback({ kind: 'success', message: `${monsterName} salvo.` });
  }

  async function handleDelete(monster: Monster) {
    // ADR-003: as instâncias já criadas em encontros são cópias e não são apagadas.
    const isConfirmed = window.confirm(
      `Excluir ${monster.name} do bestiário? Os monstros já colocados em encontros continuam lá.`,
    );
    if (!isConfirmed) {
      return;
    }
    try {
      await removeMonster(monster.id);
      if (editingMonster?.id === monster.id) {
        openForm(null);
      }
      setFeedback({ kind: 'success', message: `${monster.name} excluído.` });
    } catch (error) {
      setFeedback({ kind: 'error', message: (error as Error).message });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">Bestiário</h2>
      {feedback && <StatusMessage kind={feedback.kind} message={feedback.message} />}
      <MonsterTable monsters={monsters} onEdit={openForm} onDelete={handleDelete} />
      <MonsterForm
        key={formKey}
        monster={editingMonster}
        // Fora da primeira montagem, leva o foco ao Nome (ao editar e depois de salvar).
        autoFocus={formKey > 0}
        onSaved={handleSaved}
        onCancel={() => openForm(null)}
      />
    </div>
  );
}
