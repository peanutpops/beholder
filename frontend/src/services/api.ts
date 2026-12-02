import type {
  Campaign,
  CampaignInput,
  CampaignSummary,
  Encounter,
  EncounterInput,
  EncounterMonsterInput,
  Monster,
  MonsterInput,
  NewEncounterInput,
  SessionNote,
  SessionNoteInput,
} from '../domain/campaign';

const API_URL = import.meta.env.VITE_API_URL;

// Um item de `details` do 400: `field` traz o caminho completo (ex.: `actions.1.name`).
export interface ValidationDetail {
  field: string;
  message: string;
}

// Guarda os `details` para que os formulários mostrem a mensagem de cada campo.
export class ApiError extends Error {
  details: ValidationDetail[];

  constructor(message: string, details: ValidationDetail[] = []) {
    super(message);
    this.details = details;
  }
}

interface ApiErrorBody {
  error?: { message?: string; details?: ValidationDetail[] };
}

// Toda resposta de erro da API segue { error: { code, message, details } } (contrato, Padrão de Erro).
async function readApiError(response: Response): Promise<ApiError> {
  const fallbackMessage = `Erro inesperado (HTTP ${response.status}).`;
  try {
    const errorBody = (await response.json()) as ApiErrorBody;
    return new ApiError(errorBody.error?.message ?? fallbackMessage, errorBody.error?.details);
  } catch (parseError) {
    // Corpo sem JSON (ex.: página de erro do Render enquanto acorda).
    console.error(parseError);
    return new ApiError(fallbackMessage);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    // Content-Type só com corpo: num GET ele forçaria uma requisição extra de CORS (preflight).
    const headers = init?.body ? { 'Content-Type': 'application/json' } : undefined;
    response = await fetch(`${API_URL}/api/v1${path}`, { ...init, headers });
  } catch (networkError) {
    throw new Error('Não foi possível conectar à API.', { cause: networkError });
  }
  if (!response.ok) {
    throw await readApiError(response);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export function fetchCampaigns(): Promise<CampaignSummary[]> {
  return request('/campaigns');
}

export function fetchCampaign(campaignId: string): Promise<Campaign> {
  return request(`/campaigns/${campaignId}`);
}

// A resposta do 201 traz só `{ id, name, system }`, sem as listas da carga completa.
export function createCampaign(campaignInput: CampaignInput): Promise<CampaignSummary> {
  return request('/campaigns', { method: 'POST', body: JSON.stringify(campaignInput) });
}

// O servidor apaga em cascata as notas, os monstros e os encontros da campanha.
export function deleteCampaign(campaignId: string): Promise<void> {
  return request(`/campaigns/${campaignId}`, { method: 'DELETE' });
}

export function createNote(
  campaignId: string,
  sessionNoteInput: SessionNoteInput,
): Promise<SessionNote> {
  return request(`/campaigns/${campaignId}/notes`, {
    method: 'POST',
    body: JSON.stringify(sessionNoteInput),
  });
}

export function updateNote(
  noteId: string,
  sessionNoteInput: SessionNoteInput,
): Promise<SessionNote> {
  return request(`/notes/${noteId}`, { method: 'PUT', body: JSON.stringify(sessionNoteInput) });
}

export function deleteNote(noteId: string): Promise<void> {
  return request(`/notes/${noteId}`, { method: 'DELETE' });
}

export function createMonster(campaignId: string, monsterInput: MonsterInput): Promise<Monster> {
  return request(`/campaigns/${campaignId}/monsters`, {
    method: 'POST',
    body: JSON.stringify(monsterInput),
  });
}

export function updateMonster(monsterId: string, monsterInput: MonsterInput): Promise<Monster> {
  return request(`/monsters/${monsterId}`, { method: 'PUT', body: JSON.stringify(monsterInput) });
}

export function deleteMonster(monsterId: string): Promise<void> {
  return request(`/monsters/${monsterId}`, { method: 'DELETE' });
}

export function createEncounter(
  campaignId: string,
  newEncounterInput: NewEncounterInput,
): Promise<Encounter> {
  return request(`/campaigns/${campaignId}/encounters`, {
    method: 'POST',
    body: JSON.stringify(newEncounterInput),
  });
}

// O servidor copia o molde para o encontro (snapshot, ADR-003) e continua a numeração dos nomes.
// O corpo é um único item `{ monsterId, quantity }` (contrato, seção 5), não uma lista.
export function addEncounterMonsters(
  encounterId: string,
  monsterEntry: EncounterMonsterInput,
): Promise<Encounter> {
  return request(`/encounters/${encounterId}/monsters`, {
    method: 'POST',
    body: JSON.stringify(monsterEntry),
  });
}

export function deleteEncounter(encounterId: string): Promise<void> {
  return request(`/encounters/${encounterId}`, { method: 'DELETE' });
}

// A lista `combatants` é completa: quem não estiver nela é removido do encontro (contrato, seção 5).
export function updateEncounter(
  encounterId: string,
  encounterInput: EncounterInput,
): Promise<Encounter> {
  return request(`/encounters/${encounterId}`, {
    method: 'PUT',
    body: JSON.stringify(encounterInput),
  });
}

export type HealthStatus = 'ok' | 'db-down';

// Fica fora de request(): /health não está em /api/v1 e o 503 não segue o formato de erro do contrato.
// Lança erro se a API não responder; 503 significa API no ar e banco fora.
export async function fetchHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_URL}/health`);
  return response.ok ? 'ok' : 'db-down';
}
