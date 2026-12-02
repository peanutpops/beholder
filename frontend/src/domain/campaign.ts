// Formato do GET /api/v1/campaigns/:id (contrato da API, seções 2 e 5).

export interface CampaignSummary {
  id: string;
  name: string;
  system: string;
  updatedAt: string;
}

// Corpo do POST /campaigns.
export interface CampaignInput {
  name: string;
  system: string;
}

export interface SessionNote {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

// Corpo do POST /campaigns/:id/notes e do PUT /notes/:id.
export interface SessionNoteInput {
  title: string;
  content: string;
}

export interface MonsterAction {
  name: string;
  attackBonus?: number;
  damageFormula?: string;
  description?: string;
}

export interface Monster {
  id: string;
  name: string;
  ac: number;
  maxHp: number;
  speed: string;
  initiativeBonus: number;
  actions: MonsterAction[];
}

// Corpo do POST /campaigns/:id/monsters e do PUT /monsters/:id. Números vazios no formulário
// ficam undefined (omitidos no JSON) para a API responder "Campo obrigatório." no campo certo.
export interface MonsterInput {
  name: string;
  ac?: number;
  maxHp?: number;
  speed: string;
  initiativeBonus?: number;
  actions: MonsterAction[];
}

// Estatísticas anuláveis porque PJs (`type = 'pc'`) só exigem nome e iniciativa (HU04).
// `id` fica ausente só no PJ recém-adicionado, até a resposta do PUT /encounters/:id trazer o id.
export interface Combatant {
  id?: string;
  type: 'monster' | 'pc';
  templateId: string | null;
  name: string;
  initiative: number | null;
  initiativeBonus: number | null;
  ac: number | null;
  maxHp: number | null;
  currentHp: number | null;
  tempHp: number;
  speed: string | null;
  conditions: string[];
  actions: MonsterAction[];
}

export interface Encounter {
  id: string;
  name: string;
  round: number;
  turnIndex: number;
  isActive: boolean;
  combatants: Combatant[];
}

// Corpo do PUT /encounters/:id: o estado completo do combate (ADR-004).
export type EncounterInput = Omit<Encounter, 'id'>;

// `quantity` instâncias do molde `monsterId`. Vai no POST /campaigns/:id/encounters e no
// POST /encounters/:id/monsters; a numeração ("Goblin 1", "Goblin 2") é feita pelo backend.
export interface EncounterMonsterInput {
  monsterId: string;
  quantity: number;
}

// Corpo do POST /campaigns/:id/encounters.
export interface NewEncounterInput {
  name: string;
  monsters: EncounterMonsterInput[];
}

export interface Campaign {
  id: string;
  name: string;
  system: string;
  notes: SessionNote[];
  monsters: Monster[];
  encounters: Encounter[];
}
