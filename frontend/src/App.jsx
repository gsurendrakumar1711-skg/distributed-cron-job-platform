import { useState, useEffect } from 'react';
import axios from 'axios';

const API = 'http://localhost:4000';

export default function App() {
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(null);

  const [form, setForm] = useState({
    name: '',
    cronExpr: '* * * * *',
    type: 'LOG_MESSAGE',
    url: 'https://httpbin.org/post',
    method: 'POST',
    message: 'Hi Surendra, this is your scheduled cron message.',
  });

  const loadJobs = async () => {
    const { data } = await axios.get(`${API}/api/jobs`);
    setJobs(data);
  };

  useEffect(() => {
    loadJobs();
    const interval = setInterval(loadJobs, 5000);
    return () => clearInterval(interval);
  }, []);

  const createJob = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        name: form.name,
        cronExpr: form.cronExpr,
        type: form.type,
        method: form.method,
        url: form.type === 'WEBHOOK' ? form.url : '',
        message: form.type === 'LOG_MESSAGE' ? form.message : '',
      };

      await axios.post(`${API}/api/jobs`, payload);

      setForm({
        ...form,
        name: '',
        message: 'Hi Surendra, this is your scheduled cron message.',
      });

      loadJobs();
    } catch (err) {
      alert('Error: ' + (err.response?.data?.error || err.message));
    }
  };

  const toggleJob = async (id) => {
    await axios.patch(`${API}/api/jobs/${id}/toggle`);
    loadJobs();
  };

  const deleteJob = async (id) => {
    if (!confirm('Delete this job?')) return;

    await axios.delete(`${API}/api/jobs/${id}`);

    if (selected?.id === id) {
      setSelected(null);
    }

    loadJobs();
  };

  const viewJob = async (id) => {
    const { data } = await axios.get(`${API}/api/jobs/${id}`);
    setSelected(data);
  };

  const getJobTarget = (job) => {
    if (job.type === 'LOG_MESSAGE') {
      return job.message;
    }

    return job.url;
  };

  return (
    <div className="container">
      <h1>⏰ Distributed Cron Job Platform</h1>

      <div className="card">
        <h2>Create New Job</h2>

        <form onSubmit={createJob}>
          <label>Job Name</label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Send Daily Reminder"
            required
          />

          <label>Job Type</label>
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="LOG_MESSAGE">LOG_MESSAGE</option>
            <option value="WEBHOOK">WEBHOOK</option>
          </select>

          <label>Cron Expression</label>
          <input
            value={form.cronExpr}
            onChange={(e) => setForm({ ...form, cronExpr: e.target.value })}
            placeholder="* * * * *"
            required
          />

          <p className="small">
            Example: <strong>* * * * *</strong> runs every minute.
          </p>

          {form.type === 'LOG_MESSAGE' && (
            <>
              <label>Scheduled Message</label>
              <textarea
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Enter message to save in logs"
                rows="4"
                required
              />
            </>
          )}

          {form.type === 'WEBHOOK' && (
            <>
              <label>Webhook URL</label>
              <input
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://httpbin.org/post"
                required
              />

              <label>Method</label>
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </>
          )}

          <button type="submit">Create Job</button>
        </form>
      </div>

      <div className="card">
        <h2>All Jobs ({jobs.length})</h2>

        {jobs.length === 0 && (
          <p className="small">No jobs yet. Create one above.</p>
        )}

        {jobs.map((job) => (
          <div key={job.id} className="job-item">
            <div>
              <strong>{job.name}</strong>{' '}
              <span className={`badge ${job.status.toLowerCase()}`}>
                {job.status}
              </span>{' '}
              <span className="badge running">{job.type}</span>

              <div className="small">
                Cron: {job.cronExpr} · Runs: {job._count.executions}
              </div>

              <div className="small">
                Target: {getJobTarget(job)}
              </div>

              <div className="small">
                Next run: {new Date(job.nextRunAt).toLocaleString()}
              </div>
            </div>

            <div>
              <button className="secondary" onClick={() => viewJob(job.id)}>
                Logs
              </button>

              <button className="secondary" onClick={() => toggleJob(job.id)}>
                {job.status === 'ACTIVE' ? 'Pause' : 'Resume'}
              </button>

              <button className="danger" onClick={() => deleteJob(job.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="card">
          <h2>Logs: {selected.name}</h2>

          <div
            className="exec-row"
            style={{
              fontWeight: 'bold',
              gridTemplateColumns: '100px 1fr 100px 80px 2fr',
            }}
          >
            <div>Status</div>
            <div>Started At</div>
            <div>Duration</div>
            <div>Code</div>
            <div>Output</div>
          </div>

          {selected.executions.length === 0 && (
            <p className="small" style={{ padding: '1rem' }}>
              No executions yet. Wait for the next scheduled minute.
            </p>
          )}

          {selected.executions.map((execution) => (
            <div
              key={execution.id}
              className="exec-row"
              style={{
                gridTemplateColumns: '100px 1fr 100px 80px 2fr',
              }}
            >
              <div>
                <span className={`badge ${execution.status.toLowerCase()}`}>
                  {execution.status}
                </span>
              </div>

              <div>{new Date(execution.startedAt).toLocaleString()}</div>

              <div>
                {execution.duration ? `${execution.duration}ms` : '-'}
              </div>

              <div>{execution.statusCode || '-'}</div>

              <div>{execution.output || execution.error || '-'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}