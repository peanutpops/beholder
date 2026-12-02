import { Router } from 'express';
import {
  handleCreateCampaign,
  handleDeleteCampaign,
  handleGetCampaign,
  handleListCampaigns,
} from '../controllers/campaign.controller.js';

export const campaignRouter = Router();

campaignRouter.get('/', handleListCampaigns);
campaignRouter.post('/', handleCreateCampaign);
campaignRouter.get('/:id', handleGetCampaign);
campaignRouter.delete('/:id', handleDeleteCampaign);
