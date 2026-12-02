// Contrato, seção 5: no máximo um encontro ativo por campanha. O middleware converte em 409.
export class ActiveEncounterConflictError extends Error {
  constructor() {
    super('Já existe um encontro ativo nesta campanha.');
    this.name = new.target.name;
  }
}
