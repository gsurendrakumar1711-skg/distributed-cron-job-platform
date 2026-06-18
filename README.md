\# ⏰ Distributed Cron Job Scheduling Platform



A full-stack distributed cron job scheduling platform built using React, Node.js, Express, PostgreSQL, Prisma, Redis, BullMQ, and Docker.



This project allows users to create scheduled jobs using cron expressions. The scheduler checks for due jobs, pushes them into a Redis-backed BullMQ queue, and worker services execute the jobs asynchronously. Execution results are stored in PostgreSQL and displayed on the dashboard.



\---



\## 🚀 Features



\* Create cron-based scheduled jobs

\* Supports multiple job types:



&#x20; \* `WEBHOOK` — calls an external API/webhook URL

&#x20; \* `LOG\_MESSAGE` — stores a scheduled custom message in execution logs

\* Cron expression validation

\* Separate scheduler service

\* Redis queue using BullMQ

\* Worker-based job execution

\* PostgreSQL database persistence

\* Prisma ORM integration

\* Pause, resume, and delete jobs

\* Execution history tracking

\* Status, duration, HTTP code, and output logs

\* Docker Compose setup for PostgreSQL and Redis

\* React dashboard for job management



\---



\## 🛠️ Tech Stack



\### Frontend



\* React

\* Vite

\* Axios

\* CSS



\### Backend



\* Node.js

\* Express.js

\* Prisma ORM

\* Zod validation



\### Infrastructure



\* PostgreSQL

\* Redis

\* BullMQ

\* Docker Compose



\---



\## 🏗️ Architecture



```text

React Frontend

&#x20;    ↓

Express Backend API

&#x20;    ↓

PostgreSQL Database

&#x20;    ↓

Scheduler Service

&#x20;    ↓

Redis Queue / BullMQ

&#x20;    ↓

Worker Service

&#x20;    ↓

Webhook Execution / Log Message Execution

&#x20;    ↓

Execution Logs Stored in PostgreSQL

```



\---



\## 📁 Project Structure



```text

cron-platform/

├── backend/

│   ├── prisma/

│   │   └── schema.prisma

│   ├── src/

│   │   ├── db.js

│   │   ├── index.js

│   │   ├── scheduler.js

│   │   └── worker.js

│   ├── package.json

│   └── .gitignore

├── frontend/

│   ├── src/

│   │   ├── App.jsx

│   │   ├── main.jsx

│   │   └── index.css

│   ├── index.html

│   ├── vite.config.js

│   ├── package.json

│   └── .gitignore

├── screenshots/

├── docker-compose.yml

├── .gitignore

└── README.md

```



\---



\## ⚙️ How It Works



1\. User creates a job from the React dashboard.

2\. Backend API validates the cron expression.

3\. Job details are stored in PostgreSQL.

4\. Scheduler service runs every minute and checks for due jobs.

5\. Due jobs are pushed into Redis queue using BullMQ.

6\. Worker service consumes jobs from the queue.

7\. Worker executes the job based on job type:



&#x20;  \* `WEBHOOK` calls an external API URL.

&#x20;  \* `LOG\_MESSAGE` stores a custom message in execution logs.

8\. Execution result is saved in PostgreSQL.

9\. Frontend displays job status, duration, response code, and output logs.



\---



\## 🧪 Cron Expression Examples



| Schedule              | Cron Expression |

| --------------------- | --------------- |

| Every minute          | `\* \* \* \* \*`     |

| Every 2 minutes       | `\*/2 \* \* \* \*`   |

| Every 5 minutes       | `\*/5 \* \* \* \*`   |

| Every hour            | `0 \* \* \* \*`     |

| Every day at 9 AM     | `0 9 \* \* \*`     |

| Every Monday at 10 AM | `0 10 \* \* 1`    |



\---



\## ▶️ Run Locally



\### 1. Clone the repository



```bash

git clone https://github.com/YOUR\_USERNAME/distributed-cron-job-platform.git

cd distributed-cron-job-platform

```



\### 2. Start PostgreSQL and Redis



Make sure Docker Desktop is running.



```bash

docker compose up -d

```



Check containers:



```bash

docker ps

```



Expected containers:



```text

cron\_postgres

cron\_redis

```



\---



\### 3. Backend Setup



```bash

cd backend

npm install

```



Create a `.env` file inside the `backend` folder:



```env

DATABASE\_URL="postgresql://postgres:password@localhost:5432/cronplatform"

REDIS\_HOST="localhost"

REDIS\_PORT=6379

PORT=4000

```



Run Prisma:



```bash

npx prisma db push

npx prisma generate

```



Start backend API:



```bash

npm run dev

```



Backend runs on:



```text

http://localhost:4000

```



\---



\### 4. Start Scheduler



Open a new terminal:



```bash

cd backend

npm run scheduler

```



\---



\### 5. Start Worker



Open a new terminal:



```bash

cd backend

npm run worker

```



\---



\### 6. Frontend Setup



Open a new terminal:



```bash

cd frontend

npm install

npm run dev

```



Frontend runs on:



```text

http://localhost:5173

```



\---



\## 🧪 Testing the Project



\### Test 1: LOG\_MESSAGE Job



Create a job:



```text

Job Name: Test Scheduled Message

Job Type: LOG\_MESSAGE

Cron Expression: \* \* \* \* \*

Message: Hi Surendra, this scheduled message was executed successfully.

```



Expected output in logs:



```text

Status: SUCCESS

Output: Hi Surendra, this scheduled message was executed successfully.

```



\---



\### Test 2: WEBHOOK Job



Create a job:



```text

Job Name: Test Webhook Job

Job Type: WEBHOOK

Cron Expression: \* \* \* \* \*

Webhook URL: https://httpbin.org/post

Method: POST

```



Expected output in logs:



```text

Status: SUCCESS

Code: 200

Output: Webhook executed successfully with status 200

```



\---



\## 📸 Screenshots



\### Docker Containers Running



!\[Docker Containers](screenshots/01-docker-containers-running.png)



\### Project Dashboard



!\[Project Dashboard](screenshots/02-project-dashboard.png)



\### Create Log Message Job



!\[Create Log Message Job](screenshots/03-create-log-message-job.png)



\### Log Message Success Logs



!\[Log Message Logs](screenshots/04-log-message-success-logs.png)



\### Create Webhook Job



!\[Create Webhook Job](screenshots/05-create-webhook-job.png)



\### Webhook Success Logs



!\[Webhook Logs](screenshots/06-webhook-success-logs.png)



\### Scheduler Terminal



!\[Scheduler Terminal](screenshots/07-scheduler-terminal-running.png)



\### Worker Terminal



!\[Worker Terminal](screenshots/08-worker-terminal-running.png)



\---



\## 🧠 Key Learning Outcomes



Through this project, I learned:



\* How distributed job scheduling systems work

\* How to separate API, scheduler, and worker responsibilities

\* How Redis queues help in asynchronous job processing

\* How BullMQ handles retries and worker execution

\* How PostgreSQL stores durable job and execution data

\* How Prisma simplifies database operations

\* How Docker Compose manages local infrastructure

\* How to build a full-stack dashboard for backend systems



\---



\## 💬 Interview Explanation



This project is a distributed cron job scheduling platform. Users create jobs with cron expressions from the React frontend. The Express backend validates and stores those jobs in PostgreSQL. A separate scheduler service checks for due jobs every minute and pushes them into a Redis-backed BullMQ queue. Worker services consume jobs from the queue and execute them asynchronously. The platform supports webhook jobs and scheduled log-message jobs. Every execution is tracked with status, duration, HTTP code, and output logs.



The system is distributed because API, scheduler, worker, Redis, and PostgreSQL are separate components. Multiple workers can be added to scale job execution.



\---



\## 🔮 Future Improvements



\* JWT authentication

\* User-specific job ownership

\* Run Now button

\* Email notification job type

\* Slack/Discord notification support

\* Dashboard analytics

\* Dead-letter queue for permanently failed jobs

\* Kubernetes deployment

\* AWS EC2 or ECS deployment

\* Worker autoscaling



\---



\## 👨‍💻 Author



Surendra Kumar Gude



\---



