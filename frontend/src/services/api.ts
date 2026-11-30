const API_URL = import.meta.env.VITE_API_URL;

export type HealthStatus = 'ok' | 'db-down';

// Lança erro se a API não responder; 503 significa API no ar e banco fora.
export async function fetchHealth(): Promise<HealthStatus> {
  const response = await fetch(`${API_URL}/health`);
  return response.ok ? 'ok' : 'db-down';
}
