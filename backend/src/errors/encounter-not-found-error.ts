import { NotFoundError } from './not-found-error.js';

export class EncounterNotFoundError extends NotFoundError {
  constructor() {
    super('Encontro não encontrado.');
  }
}
