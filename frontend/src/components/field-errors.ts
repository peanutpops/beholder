import { ApiError } from '../services/api';

// Mapa campo → mensagem a partir dos `details` do 400 (ex.: { name: 'Campo obrigatório.' }).
// Outros erros (404, rede) não marcam campos: o formulário mostra só a mensagem geral.
export function toFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) {
    return {};
  }
  return Object.fromEntries(error.details.map((detail) => [detail.field, detail.message]));
}
