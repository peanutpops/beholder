import cors from 'cors';
import express from 'express';
import { handleError } from './middlewares/error-handler.js';
import { prisma } from './repositories/prisma-client.js';
import { campaignRouter } from './routes/campaign.routes.js';
import { encounterRouter } from './routes/encounter.routes.js';
import { monsterRouter } from './routes/monster.routes.js';
import { sessionNoteRouter } from './routes/session-note.routes.js';

export const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') }));
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'connected' });
  } catch (error) {
    console.error('[health] Banco de dados indisponível:', error);
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

app.use('/api/v1/campaigns', campaignRouter);
app.use('/api/v1/encounters', encounterRouter);
app.use('/api/v1/monsters', monsterRouter);
app.use('/api/v1/notes', sessionNoteRouter);

app.use(handleError);
