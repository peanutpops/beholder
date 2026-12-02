import type { Campaign, CampaignSummary } from '../domain/campaign';

const API_URL = import.meta.env.VITE_API_URL;

interface ApiErrorBody {
  error?: { message?: string };
}

// Toda resposta de erro da API segue { error: { code, message, details } } (contrato, Padrão de Erro).
async function readErrorMessage(response: Response): Promise<string> {
  const fallbackMessage = `Erro inesperado (HTTP ${response.status}).`;
  try {
    const errorBody = (await response.json()) as ApiErrorBody;
    return errorBody.error?.message ?? fallbackMessage;
  } catch (parseError) {
    // Corpo sem JSON (ex.: página de erro do Render enquanto acorda).
    console.error(parseError);
    return fallbackMessage;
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
    throw new Error(await readErrorMessage(response));
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export function fetchCampaigns(): Promise<CampaignSummary[]> {
  return request('/campaigns');
}

export function fetchCampaign(campaignId: string): Promise<Campaign> {
  return request(`/campaigns/${campaignId}`);
}

export type HealthStatus = 'ok' | 'db-down';

// Fica fora de request(): /health não está em /api/v1 e o 503 não segue o formato de erro do contrato.
// Lança erro se a API não responder; 503 significa API no ar e banco fora.
export async function fetchHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_URL}/health`);
  return response.ok ? 'ok' : 'db-down';
}
