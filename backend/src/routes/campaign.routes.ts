import { Router } from 'express';
import {
  handleCreateCampaign,
  handleDeleteCampaign,
  handleListCampaigns,
} from '../controllers/campaign.controller.js';

export const campaignRouter = Router();

campaignRouter.get('/', handleListCampaigns);
campaignRouter.post('/', handleCreateCampaign);
campaignRouter.delete('/:id', handleDeleteCampaign);
