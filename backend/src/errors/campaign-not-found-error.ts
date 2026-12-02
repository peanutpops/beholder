import { NotFoundError } from './not-found-error.js';

export class CampaignNotFoundError extends NotFoundError {
  constructor() {
    super('Campanha não encontrada.');
  }
}
