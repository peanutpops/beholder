import { Router } from 'express';
import { handleDeleteCampaign, handleListCampaigns } from '../controllers/campaign.controller.js';

export const campaignRouter = Router();

campaignRouter.get('/', handleListCampaigns);
campaignRouter.delete('/:id', handleDeleteCampaign);
