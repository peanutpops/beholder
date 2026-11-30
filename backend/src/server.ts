import { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express from 'express';

const prisma = new PrismaClient();
const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') }));

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'connected' });
  } catch (error) {
    console.error('[health] Banco de dados indisponível:', error);
    res.status(503).json({ status: 'error', db: 'disconnected' });
  }
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`API ouvindo na porta ${port}`));
