import { Router } from 'express';
import {
  handleCreateCampaign,
  handleDeleteCampaign,
  handleGetCampaign,
  handleListCampaigns,
} from '../controllers/campaign.controller.js';
import { handleCreateEncounter } from '../controllers/encounter.controller.js';
import { handleCreateMonster } from '../controllers/monster.controller.js';
import { handleCreateSessionNote } from '../controllers/session-note.controller.js';

export const campaignRouter = Router();

campaignRouter.get('/', handleListCampaigns);
campaignRouter.post('/', handleCreateCampaign);
campaignRouter.get('/:id', handleGetCampaign);
campaignRouter.delete('/:id', handleDeleteCampaign);
campaignRouter.post('/:id/notes', handleCreateSessionNote);
campaignRouter.post('/:id/monsters', handleCreateMonster);
campaignRouter.post('/:id/encounters', handleCreateEncounter);
