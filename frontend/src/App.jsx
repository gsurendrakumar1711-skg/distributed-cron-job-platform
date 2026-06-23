import { useEffect, useState } from 'react';
import axios from 'axios';

const API = 'http://localhost:4000';

const testTemplates = {
  GET_SUCCESS: {
    name: 'GET Success Test',
    method: 'GET',
    url: 'http://localhost:4000/api/demo/success',
    maxRetries: 3,
  },
  POST_CREATE: {
    name: 'POST Create Test',
    method: 'POST',
    url: 'http://localhost:4000/api/demo/create',
    maxRetries: 3,
  },
  PUT_UPDATE: {
    name: 'PUT Update Test',
    method: 'PUT',
    url: 'http://localhost:4000/api/demo/update/1',
    maxRetries: 3,
  },
  DELETE_TEST: {
    name: 'DELETE Test',
    method: 'DELETE',
    url: 'http://localhost:4000/api/demo/delete/1',
    maxRetries: 3,
  },
  FAILURE_TEST: {
    name: 'Failure Retry Test',
    method: 'GET',
    url: 'http://localhost:4000/api/demo/fail',
    maxRetries: 1,
  },
};

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('login');

  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
  });

  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [metrics, setMetrics] = useState(null);

  const [form, setForm] = useState({
    name: '',
    cronExpr: '* * * * *',
    jobType: 'HTTP',

    url: 'http://localhost:4000/api/demo/success',
    method: 'GET',
    maxRetries: 3,

    emailTo: '',
    emailSubject: '',
    emailMessage: '',

    notifyEmail: '',
    notifyOnSuccess: false,
    notifyOnFailure: true,
    notifyOnTimeout: true,
  });

  const authHeaders = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  const loadUser = async () => {
    if (!token) return;

    try {
      const { data } = await axios.get(`${API}/api/auth/me`, authHeaders);
      setUser(data.user);
    } catch {
      logout();
    }
  };

  const loadJobs = async () => {
    if (!token) return;

    try {
      const { data } = await axios.get(`${API}/api/jobs`, authHeaders);
      setJobs(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadMetrics = async () => {
    if (!token) return;

    try {
      const { data } = await axios.get(`${API}/api/dashboard/metrics`, authHeaders);
      setMetrics(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (token) {
      loadUser();
      loadJobs();
      loadMetrics();

      const interval = setInterval(() => {
        loadJobs();
        loadMetrics();
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [token]);

  const handleAuth = async (e) => {
    e.preventDefault();

    try {
      if (authMode === 'register') {
        await axios.post(`${API}/api/auth/register`, authForm);
        alert('Registration successful. Now login.');
        setAuthMode('login');
        return;
      }

      const { data } = await axios.post(`${API}/api/auth/login`, {
        email: authForm.email,
        password: authForm.password,
      });

      localStorage.setItem('token', data.token);
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    setJobs([]);
    setSelected(null);
    setMetrics(null);
  };

  const applyTestTemplate = (key) => {
  const template = testTemplates[key];

  if (!template) return;

  setForm((prev) => ({
    ...prev,
    jobType: 'HTTP',
    name: prev.name || template.name,
    method: template.method,
    url: template.url,
    maxRetries: template.maxRetries,
    cronExpr: '* * * * *',
    notifyEmail: '',
  }));
};;

  const createJob = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        name: form.name,
        cronExpr: form.cronExpr,
        jobType: form.jobType,
        maxRetries: Number(form.maxRetries),
      };

      if (form.jobType === 'HTTP') {
        payload.url = form.url;
        payload.method = form.method;
        payload.notifyEmail = form.notifyEmail;
        payload.notifyOnSuccess = form.notifyOnSuccess;
        payload.notifyOnFailure = form.notifyOnFailure;
        payload.notifyOnTimeout = form.notifyOnTimeout;
      }

      if (form.jobType === 'EMAIL') {
        payload.emailTo = form.emailTo;
        payload.emailSubject = form.emailSubject;
        payload.emailMessage = form.emailMessage;
      }

      await axios.post(`${API}/api/jobs`, payload, authHeaders);

      setForm({
        ...form,
        name: '',
        emailTo: '',
        emailSubject: '',
        emailMessage: '',
        notifyEmail: '',
      });

      loadJobs();
      loadMetrics();
    } catch (err) {
      alert('Error: ' + (err.response?.data?.error || err.message));
    }
  };

  const toggleJob = async (id) => {
    await axios.patch(`${API}/api/jobs/${id}/toggle`, {}, authHeaders);
    loadJobs();
    loadMetrics();
  };

  const deleteJob = async (id) => {
    if (!confirm('Delete this job?')) return;

    await axios.delete(`${API}/api/jobs/${id}`, authHeaders);

    if (selected?.id === id) {
      setSelected(null);
    }

    loadJobs();
    loadMetrics();
  };

  const viewJob = async (id) => {
    const { data } = await axios.get(`${API}/api/jobs/${id}`, authHeaders);
    setSelected(data);
  };

  const getExecutionMessage = (execution) => {
    if (execution.error) {
      return execution.error;
    }

    if (!execution.response) {
      return '-';
    }

    try {
      const parsed = JSON.parse(execution.response);

      if (parsed.message) {
        return parsed.message;
      }

      if (parsed.error) {
        return parsed.error;
      }

      return JSON.stringify(parsed).slice(0, 150);
    } catch {
      return execution.response.slice(0, 150);
    }
  };

  if (!token) {
    return (
      <div className="container auth-container">
        <div className="card auth-card">
          <h1>⏰ Cron Platform</h1>
          <h2>{authMode === 'login' ? 'Login' : 'Register'}</h2>

          <form onSubmit={handleAuth}>
            {authMode === 'register' && (
              <>
                <label>Name</label>
                <input
                  value={authForm.name}
                  onChange={(e) =>
                    setAuthForm({ ...authForm, name: e.target.value })
                  }
                  placeholder="Enter your name"
                  required
                />
              </>
            )}

            <label>Email</label>
            <input
              type="email"
              value={authForm.email}
              onChange={(e) =>
                setAuthForm({ ...authForm, email: e.target.value })
              }
              placeholder="Enter email"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={authForm.password}
              onChange={(e) =>
                setAuthForm({ ...authForm, password: e.target.value })
              }
              placeholder="Enter password"
              required
            />

            <button type="submit">
              {authMode === 'login' ? 'Login' : 'Register'}
            </button>
          </form>

          <p className="small" style={{ marginTop: '1rem' }}>
            {authMode === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}{' '}
            <button
              className="link-btn"
              onClick={() =>
                setAuthMode(authMode === 'login' ? 'register' : 'login')
              }
            >
              {authMode === 'login' ? 'Register' : 'Login'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="topbar">
        <div>
          <h1>⏰ Distributed Cron Job Platform</h1>
          <p className="small">Welcome, {user?.name}</p>
        </div>

        <button className="danger" onClick={logout}>
          Logout
        </button>
      </div>

      {metrics && (
        <div className="metrics-grid">
          <div className="metric-card">
            <h3>Total Jobs</h3>
            <p>{metrics.totalJobs}</p>
          </div>

          <div className="metric-card">
            <h3>HTTP Jobs</h3>
            <p>{metrics.httpJobs}</p>
          </div>

          <div className="metric-card">
            <h3>Email Jobs</h3>
            <p>{metrics.emailJobs}</p>
          </div>

          <div className="metric-card">
            <h3>Active Jobs</h3>
            <p>{metrics.activeJobs}</p>
          </div>

          <div className="metric-card">
            <h3>Paused Jobs</h3>
            <p>{metrics.pausedJobs}</p>
          </div>

          <div className="metric-card">
            <h3>Success</h3>
            <p>{metrics.successfulExecutions}</p>
          </div>

          <div className="metric-card">
            <h3>Failed</h3>
            <p>{metrics.failedExecutions}</p>
          </div>

          <div className="metric-card">
            <h3>Avg Duration</h3>
            <p>{metrics.averageDuration} ms</p>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Create New Job</h2>

        <form onSubmit={createJob}>
          <label>Job Name</label>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Daily API Health Check"
            required
          />

          <label>Job Type</label>
          <select
            value={form.jobType}
            onChange={(e) =>
              setForm({
                ...form,
                jobType: e.target.value,
              })
            }
          >
            <option value="HTTP">HTTP / Webhook Job</option>
            <option value="EMAIL">Scheduled Email Job</option>
          </select>

          <label>Cron Expression</label>
          <input
            value={form.cronExpr}
            onChange={(e) => setForm({ ...form, cronExpr: e.target.value })}
            placeholder="* * * * *"
            required
          />

          {form.jobType === 'HTTP' && (
            <>
              <h3>HTTP / Webhook Configuration</h3>

              <label>Quick Test Template</label>
              <select defaultValue="" onChange={(e) => applyTestTemplate(e.target.value)}>
                <option value="">Select ready-made HTTP test</option>
                <option value="GET_SUCCESS">GET Success Test</option>
                <option value="POST_CREATE">POST Create Test</option>
                <option value="PUT_UPDATE">PUT Update Test</option>
                <option value="DELETE_TEST">DELETE Test</option>
                <option value="FAILURE_TEST">Failure Retry Test</option>
              </select>

              <p className="small">
                Select a template to auto-fill method and URL.
              </p>

              <label>Webhook URL</label>
              <input
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="http://localhost:4000/api/demo/success"
                required
              />

              <label>Method</label>
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
              >
                <option>GET</option>
                <option>POST</option>
                <option>PUT</option>
                <option>DELETE</option>
              </select>

              <label>Max Retries</label>
              <input
                type="number"
                min="0"
                max="10"
                value={form.maxRetries}
                onChange={(e) =>
                  setForm({ ...form, maxRetries: e.target.value })
                }
              />

              <h3>Email Alerts for HTTP Job</h3>

              <label>Notification Email</label>
              <input
                type="email"
                value={form.notifyEmail}
                onChange={(e) =>
                  setForm({ ...form, notifyEmail: e.target.value })
                }
                placeholder="example@gmail.com"
              />

              <div className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.notifyOnSuccess}
                  onChange={(e) =>
                    setForm({ ...form, notifyOnSuccess: e.target.checked })
                  }
                />
                <span>Notify on Success</span>
              </div>

              <div className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.notifyOnFailure}
                  onChange={(e) =>
                    setForm({ ...form, notifyOnFailure: e.target.checked })
                  }
                />
                <span>Notify on Failure</span>
              </div>

              <div className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.notifyOnTimeout}
                  onChange={(e) =>
                    setForm({ ...form, notifyOnTimeout: e.target.checked })
                  }
                />
                <span>Notify on Timeout</span>
              </div>
            </>
          )}

          {form.jobType === 'EMAIL' && (
            <>
              <h3>Scheduled Email Configuration</h3>

              <label>Receiver Email</label>
              <input
                type="email"
                value={form.emailTo}
                onChange={(e) => setForm({ ...form, emailTo: e.target.value })}
                placeholder="receiver@gmail.com"
                required
              />

              <label>Email Subject</label>
              <input
                value={form.emailSubject}
                onChange={(e) =>
                  setForm({ ...form, emailSubject: e.target.value })
                }
                placeholder="Daily Reminder"
                required
              />

              <label>Email Message</label>
              <textarea
                rows="5"
                value={form.emailMessage}
                onChange={(e) =>
                  setForm({ ...form, emailMessage: e.target.value })
                }
                placeholder="This is your scheduled reminder email."
                required
              />
            </>
          )}

          <button type="submit">Create Job</button>
        </form>
      </div>

      <div className="card">
        <h2>My Jobs ({jobs.length})</h2>

        {jobs.length === 0 && (
          <p className="small">No jobs yet. Create one above.</p>
        )}

        {jobs.map((j) => (
          <div key={j.id} className="job-item">
            <div>
              <strong>{j.name}</strong>{' '}
              <span className={`badge ${j.status.toLowerCase()}`}>
                {j.status}
              </span>{' '}
              <span className="badge secondary-badge">{j.jobType}</span>

              {j.jobType === 'HTTP' && (
                <div className="small">
                  {j.cronExpr} → {j.url} · {j._count.executions} runs
                </div>
              )}

              {j.jobType === 'EMAIL' && (
                <div className="small">
                  {j.cronExpr} → Email to {j.emailTo} · {j._count.executions} runs
                </div>
              )}

              <div className="small">
                Next run: {new Date(j.nextRunAt).toLocaleString()}
              </div>

              {j.notifyEmail && (
                <div className="small">HTTP alerts: {j.notifyEmail}</div>
              )}
            </div>

            <div>
              <button className="secondary" onClick={() => viewJob(j.id)}>
                Logs
              </button>

              <button className="secondary" onClick={() => toggleJob(j.id)}>
                {j.status === 'ACTIVE' ? 'Pause' : 'Resume'}
              </button>

              <button className="danger" onClick={() => deleteJob(j.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="card">
          <h2>Logs: {selected.name}</h2>

          <div className="exec-row header-row">
            <div>Status</div>
            <div>Started At</div>
            <div>Duration</div>
            <div>Code</div>
            <div>Attempt</div>
            <div>Message</div>
          </div>

          {selected.executions.length === 0 && (
            <p className="small" style={{ padding: '1rem' }}>
              No executions yet. Wait for the next scheduled run.
            </p>
          )}

          {selected.executions.map((e) => (
            <div key={e.id} className="exec-row">
              <div>
                <span className={`badge ${e.status.toLowerCase()}`}>
                  {e.status}
                </span>
              </div>

              <div>{new Date(e.startedAt).toLocaleString()}</div>
              <div>{e.duration ? `${e.duration}ms` : '-'}</div>
              <div>{e.statusCode || '-'}</div>
              <div>{e.attempt || '-'}</div>
              <div className="exec-message">{getExecutionMessage(e)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}