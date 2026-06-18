import cron from 'node-cron';
import { Queue } from 'bullmq';
import parser from 'cron-parser';
import dotenv from 'dotenv';
import { prisma } from './db.js';

dotenv.config();

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

const jobQueue = new Queue('jobs', { connection });

console.log('⏰ Scheduler started — polling every minute...');

// Run every minute
cron.schedule('* * * * *', async () => {
  const now = new Date();
  console.log(`[${now.toISOString()}] Checking for due jobs...`);

  const dueJobs = await prisma.job.findMany({
    where: { status: 'ACTIVE', nextRunAt: { lte: now } },
    take: 1000,
  });

  for (const job of dueJobs) {
    try {
      const nextRunAt = parser.parseExpression(job.cronExpr).next().toDate();
      await prisma.job.update({
        where: { id: job.id },
        data: { nextRunAt, lastRunAt: now },
      });
      await jobQueue.add('execute', { jobId: job.id }, {
        attempts: job.maxRetries,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      });
      console.log(`  ➜ Queued job: ${job.name}`);
    } catch (err) {
      console.error(`Error scheduling ${job.id}:`, err.message);
    }
  }
  if (dueJobs.length) console.log(`✅ Scheduled ${dueJobs.length} jobs`);
});