import { Router } from 'express';
import { handleListCampaigns } from '../controllers/campaign.controller.js';

export const campaignRouter = Router();

campaignRouter.get('/', handleListCampaigns);
