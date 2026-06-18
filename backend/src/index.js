import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { z } from 'zod';
import parser from 'cron-parser';
import { prisma } from './db.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Cron Platform API' });
});

app.post('/api/jobs', async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(1),
      cronExpr: z.string(),
      type: z.enum(['WEBHOOK', 'LOG_MESSAGE']).default('WEBHOOK'),

      url: z.string().url().optional().or(z.literal('')),
      method: z.enum(['GET', 'POST', 'PUT', 'DELETE']).default('POST'),
      headers: z.record(z.string()).optional(),
      body: z.any().optional(),

      message: z.string().optional(),
      maxRetries: z.coerce.number().min(0).max(10).default(3),
    });

    const data = schema.parse(req.body);

    if (data.type === 'WEBHOOK' && !data.url) {
      return res.status(400).json({ error: 'Webhook URL is required for WEBHOOK jobs' });
    }

    if (data.type === 'LOG_MESSAGE' && !data.message) {
      return res.status(400).json({ error: 'Message is required for LOG_MESSAGE jobs' });
    }

    let nextRunAt;

    try {
      nextRunAt = parser.parseExpression(data.cronExpr).next().toDate();
    } catch {
      return res.status(400).json({ error: 'Invalid cron expression' });
    }

    const job = await prisma.job.create({
      data: {
        name: data.name,
        cronExpr: data.cronExpr,
        type: data.type,
        url: data.type === 'WEBHOOK' ? data.url : null,
        method: data.method,
        headers: data.headers,
        body: data.body,
        message: data.type === 'LOG_MESSAGE' ? data.message : null,
        maxRetries: data.maxRetries,
        nextRunAt,
      },
    });

    res.json(job);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/jobs', async (req, res) => {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { executions: true } } },
  });

  res.json(jobs);
});

app.get('/api/jobs/:id', async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: req.params.id },
    include: {
      executions: {
        orderBy: { startedAt: 'desc' },
        take: 50,
      },
    },
  });

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  res.json(job);
});

app.patch('/api/jobs/:id/toggle', async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: req.params.id },
  });

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  const newStatus = job.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';

  const updated = await prisma.job.update({
    where: { id: job.id },
    data: { status: newStatus },
  });

  res.json(updated);
});

app.delete('/api/jobs/:id', async (req, res) => {
  await prisma.job.delete({
    where: { id: req.params.id },
  });

  res.json({ success: true });
});

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`✅ API running on http://localhost:${PORT}`);
});