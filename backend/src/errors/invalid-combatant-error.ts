export interface InvalidCombatantDetail {
  field: string;
  message: string;
}

// Regra que o Zod não consegue checar sozinho porque depende do banco: o `id` enviado no
// PUT /encounters/:id precisa ser de um combatente deste encontro. O middleware converte em 400.
export class InvalidCombatantError extends Error {
  readonly details: InvalidCombatantDetail[];

  constructor(details: InvalidCombatantDetail[]) {
    super('Dados inválidos.');
    this.name = new.target.name;
    this.details = details;
  }
}
