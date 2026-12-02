import type { EncounterMonsterInput, Monster } from './campaign';

// Sem diferenciar maiúsculas nem acentos: o mestre digita "ogro" e espera achar "Ôgro".
function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterMonstersByName(monsters: Monster[], searchText: string): Monster[] {
  const normalizedSearch = normalizeText(searchText);
  return monsters.filter((monster) => normalizeText(monster.name).includes(normalizedSearch));
}

// Devolve null para qualquer coisa que não seja um inteiro de 1 em diante.
export function parseQuantity(quantityText: string): number | null {
  const quantity = Number(quantityText);
  const isValid = quantityText.trim() !== '' && Number.isInteger(quantity) && quantity >= 1;
  return isValid ? quantity : null;
}

// Adicionar o mesmo monstro de novo soma na linha existente: o servidor numera as instâncias,
// então "Goblin × 2" mais "Goblin × 1" é só "Goblin × 3".
export function addToDraft(
  draft: EncounterMonsterInput[],
  entry: EncounterMonsterInput,
): EncounterMonsterInput[] {
  if (!draft.some((draftEntry) => draftEntry.monsterId === entry.monsterId)) {
    return [...draft, entry];
  }
  return draft.map((draftEntry) =>
    draftEntry.monsterId === entry.monsterId
      ? { ...draftEntry, quantity: draftEntry.quantity + entry.quantity }
      : draftEntry,
  );
}

export function removeFromDraft(
  draft: EncounterMonsterInput[],
  monsterId: string,
): EncounterMonsterInput[] {
  return draft.filter((draftEntry) => draftEntry.monsterId !== monsterId);
}
