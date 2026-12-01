import { NotFoundError } from './not-found-error.js';

export class SessionNoteNotFoundError extends NotFoundError {
  constructor() {
    super('Nota de sessão não encontrada.');
  }
}
