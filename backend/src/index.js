import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { z } from 'zod';
import parser from 'cron-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from './db.js';
import { authMiddleware } from './middleware/auth.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Cron Platform API v2',
  });
});
// --------------------
// Demo HTTP endpoints for testing jobs
// --------------------

app.get('/api/demo/success', (req, res) => {
  res.status(200).json({
    message: 'GET request successful',
    method: 'GET',
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/demo/create', (req, res) => {
  res.status(201).json({
    message: 'POST create request successful',
    method: 'POST',
    receivedBody: req.body || {},
    timestamp: new Date().toISOString(),
  });
});

app.put('/api/demo/update/:id', (req, res) => {
  res.status(200).json({
    message: 'PUT update request successful',
    method: 'PUT',
    id: req.params.id,
    receivedBody: req.body || {},
    timestamp: new Date().toISOString(),
  });
});

app.delete('/api/demo/delete/:id', (req, res) => {
  res.status(200).json({
    message: 'DELETE request successful',
    method: 'DELETE',
    id: req.params.id,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/demo/fail', (req, res) => {
  res.status(500).json({
    message: 'Intentional failure for retry testing',
    method: 'GET',
    timestamp: new Date().toISOString(),
  });
});

// Register user
app.post('/api/auth/register', async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(6),
    });

    const data = schema.parse(req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: hashedPassword,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: 'User registered successfully',
      user,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Login user
app.post('/api/auth/login', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
    });

    const data = schema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isPasswordValid = await bcrypt.compare(data.password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get logged-in user
app.get('/api/auth/me', authMiddleware, async (req, res) => {
  res.json({ user: req.user });
});

// Create a job
app.post('/api/jobs', authMiddleware, async (req, res) => {
  try {
    const schema = z
      .object({
        name: z.string().min(1),
        cronExpr: z.string(),

        jobType: z.enum(['HTTP', 'EMAIL']).default('HTTP'),

        // HTTP job fields
        url: z.string().url().optional().or(z.literal('')),
        method: z.enum(['GET', 'POST', 'PUT', 'DELETE']).default('POST'),
        headers: z.record(z.string()).optional(),
        body: z.any().optional(),

        // Email job fields
        emailTo: z.string().email().optional().or(z.literal('')),
        emailSubject: z.string().optional(),
        emailMessage: z.string().optional(),

        maxRetries: z.number().min(0).max(10).default(3),

        // HTTP notification fields
        notifyEmail: z.string().email().optional().or(z.literal('')),
        notifyOnSuccess: z.boolean().default(false),
        notifyOnFailure: z.boolean().default(true),
        notifyOnTimeout: z.boolean().default(true),
      })
      .superRefine((data, ctx) => {
        if (data.jobType === 'HTTP') {
          if (!data.url) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Webhook URL is required for HTTP jobs',
              path: ['url'],
            });
          }
        }

        if (data.jobType === 'EMAIL') {
          if (!data.emailTo) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Receiver email is required for email jobs',
              path: ['emailTo'],
            });
          }

          if (!data.emailSubject || data.emailSubject.trim() === '') {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Email subject is required for email jobs',
              path: ['emailSubject'],
            });
          }

          if (!data.emailMessage || data.emailMessage.trim() === '') {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Email message is required for email jobs',
              path: ['emailMessage'],
            });
          }
        }
      });

    const data = schema.parse(req.body);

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
        jobType: data.jobType,

        url: data.jobType === 'HTTP' ? data.url : null,
        method: data.jobType === 'HTTP' ? data.method : 'POST',
        headers: data.headers,
        body: data.body,

        emailTo: data.jobType === 'EMAIL' ? data.emailTo : null,
        emailSubject: data.jobType === 'EMAIL' ? data.emailSubject : null,
        emailMessage: data.jobType === 'EMAIL' ? data.emailMessage : null,

        maxRetries: data.maxRetries,

        notifyEmail: data.jobType === 'HTTP' ? data.notifyEmail || null : null,
        notifyOnSuccess: data.jobType === 'HTTP' ? data.notifyOnSuccess : false,
        notifyOnFailure: data.jobType === 'HTTP' ? data.notifyOnFailure : false,
        notifyOnTimeout: data.jobType === 'HTTP' ? data.notifyOnTimeout : false,

        nextRunAt,
        userId: req.user.id,
      },
    });

    res.status(201).json(job);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// List logged-in user's jobs
app.get('/api/jobs', authMiddleware, async (req, res) => {
  try {
    const jobs = await prisma.job.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { executions: true },
        },
      },
    });

    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single job with executions
app.get('/api/jobs/:id', authMiddleware, async (req, res) => {
  try {
    const job = await prisma.job.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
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
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pause / Resume job
app.patch('/api/jobs/:id/toggle', authMiddleware, async (req, res) => {
  try {
    const job = await prisma.job.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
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
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete job
app.delete('/api/jobs/:id', authMiddleware, async (req, res) => {
  try {
    const job = await prisma.job.findFirst({
      where: {
        id: req.params.id,
        userId: req.user.id,
      },
    });

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    await prisma.job.delete({
      where: { id: job.id },
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Dashboard analytics
app.get('/api/dashboard/metrics', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;

    const totalJobs = await prisma.job.count({
      where: { userId },
    });

    const activeJobs = await prisma.job.count({
      where: { userId, status: 'ACTIVE' },
    });

    const pausedJobs = await prisma.job.count({
      where: { userId, status: 'PAUSED' },
    });

    const httpJobs = await prisma.job.count({
      where: { userId, jobType: 'HTTP' },
    });

    const emailJobs = await prisma.job.count({
      where: { userId, jobType: 'EMAIL' },
    });

    const successfulExecutions = await prisma.execution.count({
      where: {
        status: 'SUCCESS',
        job: { userId },
      },
    });

    const failedExecutions = await prisma.execution.count({
      where: {
        status: 'FAILED',
        job: { userId },
      },
    });

    const timeoutExecutions = await prisma.execution.count({
      where: {
        status: 'TIMEOUT',
        job: { userId },
      },
    });

    const avgDuration = await prisma.execution.aggregate({
      where: {
        job: { userId },
        duration: { not: null },
      },
      _avg: {
        duration: true,
      },
    });

    res.json({
      totalJobs,
      activeJobs,
      pausedJobs,
      httpJobs,
      emailJobs,
      successfulExecutions,
      failedExecutions,
      timeoutExecutions,
      averageDuration: Math.round(avgDuration._avg.duration || 0),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`✅ API running on http://localhost:${PORT}`);
});