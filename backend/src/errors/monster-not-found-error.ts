import { NotFoundError } from './not-found-error.js';

export class MonsterNotFoundError extends NotFoundError {
  constructor() {
    super('Monstro não encontrado.');
  }
}
