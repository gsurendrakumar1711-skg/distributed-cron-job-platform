import { Worker } from 'bullmq';
import axios from 'axios';
import dotenv from 'dotenv';
import { prisma } from './db.js';

dotenv.config();

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

console.log('👷 Worker started — waiting for jobs...');

const worker = new Worker(
  'jobs',
  async (job) => {
    const { jobId } = job.data;

    const dbJob = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!dbJob || dbJob.status !== 'ACTIVE') return;

    const execution = await prisma.execution.create({
      data: {
        jobId,
        status: 'RUNNING',
        attempt: job.attemptsMade + 1,
      },
    });

    console.log(`▶️ Executing: ${dbJob.name} (${dbJob.type})`);
    const start = Date.now();

    try {
      if (dbJob.type === 'LOG_MESSAGE') {
        const output = dbJob.message || 'No message provided';

        await prisma.execution.update({
          where: { id: execution.id },
          data: {
            status: 'SUCCESS',
            finishedAt: new Date(),
            duration: Date.now() - start,
            output,
            response: output,
          },
        });

        console.log(`✅ LOG_MESSAGE Success: ${output}`);
        return;
      }

      if (dbJob.type === 'WEBHOOK') {
        const res = await axios({
          url: dbJob.url,
          method: dbJob.method,
          headers: dbJob.headers || {},
          data: dbJob.body,
          timeout: dbJob.timeout,
        });

        const output = `Webhook executed successfully with status ${res.status}`;

        await prisma.execution.update({
          where: { id: execution.id },
          data: {
            status: 'SUCCESS',
            finishedAt: new Date(),
            duration: Date.now() - start,
            statusCode: res.status,
            output,
            response: JSON.stringify(res.data).slice(0, 5000),
          },
        });

        console.log(`✅ WEBHOOK Success: ${dbJob.name} (${res.status})`);
        return;
      }

      throw new Error(`Unsupported job type: ${dbJob.type}`);
    } catch (err) {
      const isTimeout = err.code === 'ECONNABORTED';

      await prisma.execution.update({
        where: { id: execution.id },
        data: {
          status: isTimeout ? 'TIMEOUT' : 'FAILED',
          finishedAt: new Date(),
          duration: Date.now() - start,
          statusCode: err.response?.status,
          output: err.message,
          error: err.message,
        },
      });

      console.log(`❌ Failed: ${dbJob.name} — ${err.message}`);
      throw err;
    }
  },
  { connection, concurrency: 10 }
);

worker.on('failed', (job, err) => {
  console.error(`Job ${job.id} failed permanently:`, err.message);
});