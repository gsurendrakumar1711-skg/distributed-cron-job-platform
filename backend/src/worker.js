import { Worker } from 'bullmq';
import axios from 'axios';
import dotenv from 'dotenv';
import { prisma } from './db.js';
import { sendJobNotification } from './email.js';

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

    if (!dbJob || dbJob.status !== 'ACTIVE') {
      return;
    }

    const execution = await prisma.execution.create({
      data: {
        jobId,
        status: 'RUNNING',
        attempt: job.attemptsMade + 1,
      },
    });

    console.log(`▶️ Executing: ${dbJob.name} (${dbJob.jobType}) attempt ${execution.attempt}`);

    const start = Date.now();

    try {
      if (dbJob.jobType === 'EMAIL') {
        const emailResult = await sendJobNotification({
          to: dbJob.emailTo,
          subject: dbJob.emailSubject,
          message: dbJob.emailMessage,
        });

        if (!emailResult.sent) {
          throw new Error(emailResult.reason);
        }

        await prisma.execution.update({
          where: { id: execution.id },
          data: {
            status: 'SUCCESS',
            finishedAt: new Date(),
            duration: Date.now() - start,
            statusCode: 200,
            response: 'Scheduled email sent successfully',
          },
        });

        console.log(`✅ Email sent: ${dbJob.name}`);
        return;
      }

      const res = await axios({
        url: dbJob.url,
        method: dbJob.method,
        headers: dbJob.headers || {},
        data: dbJob.body,
        timeout: dbJob.timeout,
      });

      const updatedExecution = await prisma.execution.update({
        where: { id: execution.id },
        data: {
          status: 'SUCCESS',
          finishedAt: new Date(),
          duration: Date.now() - start,
          statusCode: res.status,
          response: JSON.stringify(res.data).slice(0, 5000),
        },
      });

      if (dbJob.notifyEmail && dbJob.notifyOnSuccess) {
        await sendJobNotification({
          to: dbJob.notifyEmail,
          subject: `Cron Job Success - ${dbJob.name}`,
          message: `
Your scheduled HTTP job executed successfully.

Job Name: ${dbJob.name}
Job Type: ${dbJob.jobType}
Status: SUCCESS
Status Code: ${res.status}
Duration: ${updatedExecution.duration} ms
Attempt: ${updatedExecution.attempt}
Time: ${new Date().toLocaleString()}
          `,
        });
      }

      console.log(`✅ Success: ${dbJob.name} (${res.status})`);
    } catch (err) {
      const isTimeout = err.code === 'ECONNABORTED';
      const status = isTimeout ? 'TIMEOUT' : 'FAILED';

      const updatedExecution = await prisma.execution.update({
        where: { id: execution.id },
        data: {
          status,
          finishedAt: new Date(),
          duration: Date.now() - start,
          statusCode: err.response?.status,
          error: err.message,
        },
      });

      if (dbJob.jobType === 'HTTP') {
        const shouldNotify =
          dbJob.notifyEmail &&
          ((status === 'FAILED' && dbJob.notifyOnFailure) ||
            (status === 'TIMEOUT' && dbJob.notifyOnTimeout));

        if (shouldNotify) {
          await sendJobNotification({
            to: dbJob.notifyEmail,
            subject: `Cron Job ${status} - ${dbJob.name}`,
            message: `
Your scheduled HTTP job execution has an issue.

Job Name: ${dbJob.name}
Job Type: ${dbJob.jobType}
Status: ${status}
Error: ${err.message}
Attempt: ${updatedExecution.attempt}
Duration: ${updatedExecution.duration} ms
Time: ${new Date().toLocaleString()}
            `,
          });
        }
      }

      console.log(`❌ ${status}: ${dbJob.name} — ${err.message}`);

      throw err;
    }
  },
  {
    connection,
    concurrency: 10,
  }
);

worker.on('failed', (job, err) => {
  console.error(`Job ${job.id} failed permanently:`, err.message);
});