import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatDate, formatDateTime, titleCase } from '../lib/format.js';
import {
  Alert,
  DemoBadge,
  EmptyState,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/ui.jsx';

function ListingRow({ item, onVerify, onUpdate, busyId }) {
  const [deadline, setDeadline] = useState(item.deadline || '');
  const [confirming, setConfirming] = useState('');

  useEffect(() => {
    setDeadline(item.deadline || '');
  }, [item.id, item.deadline]);

  const busy = busyId === item.id;
  const rawStatus = item.status === 'closed' ? 'closed' : 'open';

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={item.status} />
            <StatusBadge status={item.verified ? 'verified' : 'unverified'} />
            {item.demo && <DemoBadge label="Demo" />}
          </div>
          <h3 className="text-sm font-semibold text-white">{item.title}</h3>
          <p className="text-xs text-slate-400">{item.company} · {item.source}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            posted {formatDate(item.posted_at)} · deadline {item.deadline ? formatDate(item.deadline) : 'not listed'} · verified{' '}
            {formatDate(item.last_verified)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!item.verified && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onVerify(item.id)} disabled={busy}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              Verify
            </button>
          )}
          <select
            className="input py-1.5 text-xs"
            value={rawStatus}
            onChange={(event) => onUpdate(item.id, { status: event.target.value })}
            disabled={busy}
            aria-label="Listing status"
          >
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <div>
          <label className="label" htmlFor={`deadline-${item.id}`}>Deadline</label>
          <input
            id={`deadline-${item.id}`}
            type="date"
            className="input py-1.5 text-xs"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={busy || deadline === (item.deadline || '')}
          onClick={() => {
            setConfirming('deadline');
            onUpdate(item.id, { deadline: deadline || null }).finally(() => setConfirming(''));
          }}
        >
          {busy && confirming === 'deadline' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          Save deadline
        </button>
        <a href={item.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
          Open source listing
        </a>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [sources, setSources] = useState([]);
  const [internships, setInternships] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [verifyingSource, setVerifyingSource] = useState('');
  const [busyId, setBusyId] = useState('');
  const [query, setQuery] = useState('');
  const [showUnverified, setShowUnverified] = useState(true);
  const [showExpired, setShowExpired] = useState(true);
  const [newResource, setNewResource] = useState({
    title: '',
    url: '',
    type: 'course',
    difficulty: 'beginner',
    domain: '',
    provider: '',
    skills: '',
    free: true,
    description: '',
  });
  const [creating, setCreating] = useState(false);

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryData, logsData, sourcesData] = await Promise.all([
        api.get('/admin/summary'),
        api.get('/admin/logs'),
        api.get('/admin/sources'),
      ]);
      setSummary(summaryData);
      setLogs(logsData.items || []);
      setSources(sourcesData.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadListings = useCallback(async () => {
    setSectionLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        include_expired: String(showExpired),
        include_unverified: String(showUnverified),
      });
      if (query.trim()) params.set('q', query.trim());
      const data = await api.get(`/admin/internships?${params.toString()}`);
      setInternships(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSectionLoading(false);
    }
  }, [query, showExpired, showUnverified]);

  const loadResources = useCallback(async () => {
    setSectionLoading(true);
    setError('');
    try {
      const data = await api.get('/admin/resources');
      setResources(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSectionLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.is_admin) loadCore();
  }, [loadCore, user?.is_admin]);

  useEffect(() => {
    if (!user?.is_admin) return;
    if (tab === 'listings') {
      const timer = setTimeout(loadListings, 250);
      return () => clearTimeout(timer);
    }
    if (tab === 'resources') loadResources();
    return undefined;
  }, [tab, loadListings, loadResources, user?.is_admin]);

  if (!user?.is_admin) {
    return (
      <div className="animate-fade-in">
        <PageHeader eyebrow="Admin" title="Admin access required" />
        <div className="card card-pad mx-auto max-w-lg text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 ring-1 ring-amber-500/30">
            <ShieldAlert className="h-6 w-6 text-amber-300" />
          </span>
          <h2 className="mt-3 text-lg font-semibold text-white">This area is restricted</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Only accounts with the admin flag can manage internship sources, sync logs, verification, and curated
            learning resources.
          </p>
          <Link to="/app/dashboard" className="btn btn-secondary btn-sm mt-4">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  const runSync = async () => {
    setSyncing(true);
    setError('');
    setNotice('');
    try {
      const data = await api.post('/admin/sync', { source: 'all' });
      setNotice(
        `${data.message}${data.mode === 'demo' ? ' (Demo refresh — configure INTERNSHIP_API_URL for a live feed.)' : ''}`
      );
      await loadCore();
      if (tab === 'listings') await loadListings();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const verifySource = async (name) => {
    setVerifyingSource(name);
    setError('');
    setNotice('');
    try {
      const data = await api.post(`/admin/sources/${encodeURIComponent(name)}/verify`);
      setNotice(data.message);
      await loadCore();
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifyingSource('');
    }
  };

  const verifyListing = async (id) => {
    setBusyId(id);
    try {
      await api.post(`/admin/internships/${id}/verify`);
      await loadListings();
      await loadCore();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const updateListing = async (id, patch) => {
    setBusyId(id);
    try {
      await api.patch(`/admin/internships/${id}`, patch);
      await loadListings();
      await loadCore();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const verifyResource = async (id) => {
    setBusyId(id);
    try {
      await api.post(`/admin/resources/${id}/verify`);
      await loadResources();
      await loadCore();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const createResource = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');
    try {
      await api.post('/admin/resources', {
        ...newResource,
        skills: newResource.skills.split(',').map((item) => item.trim()).filter(Boolean),
        verified: true,
      });
      setNewResource({
        title: '',
        url: '',
        type: 'course',
        difficulty: 'beginner',
        domain: '',
        provider: '',
        skills: '',
        free: true,
        description: '',
      });
      setNotice('Resource added and marked verified.');
      await loadResources();
      await loadCore();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const tabs = [
    { key: 'overview', label: 'Overview' },
    { key: 'listings', label: 'Listings' },
    { key: 'sources', label: 'Sources & Sync' },
    { key: 'resources', label: 'Resources' },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Admin Dashboard"
        title="Responsible data operations"
        subtitle="Manage internship sources, trigger refreshes, inspect sync/error logs, review expired or unverified listings, and curate learning resources with verification dates."
        badge={<span className="badge badge-amber"><ShieldCheck className="h-3 w-3" /> Admin</span>}
        actions={
          <button type="button" className="btn btn-primary" onClick={runSync} disabled={syncing}>
            {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Run refresh
          </button>
        }
      />

      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert type="success" onClose={() => setNotice('')}>{notice}</Alert>}
      {loading && <Loading label="Loading admin data…" />}
      {!loading && !summary && <ErrorState message="Admin summary unavailable." onRetry={loadCore} />}

      {!loading && summary && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`chip ${tab === item.key ? 'chip-active' : ''}`}
                onClick={() => setTab(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard icon={Users} label="Registered users" value={summary.users} hint={`${summary.verified_users} verified`} accent="indigo" />
                <StatCard icon={Database} label="Internship listings" value={summary.internships.total} hint={`${summary.internships.active} active · ${summary.internships.expired} expired`} accent="cyan" />
                <StatCard icon={AlertTriangle} label="Unverified listings" value={summary.internships.unverified} hint="hidden from students" accent="amber" />
                <StatCard icon={BookOpen} label="Learning resources" value={summary.resources.total} hint={`${summary.resources.unverified} unverified`} accent="emerald" />
              </div>

              <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
                <section className="card card-pad">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">What needs attention</h2>
                    <DemoBadge variant="slate" label="Ops" />
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/30 px-3 py-2.5 text-left text-xs hover:border-amber-500/30"
                      onClick={() => setTab('listings')}
                    >
                      <span className="text-slate-300">{summary.internships.unverified} listings await verification</span>
                      <StatusBadge status="unverified" />
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/30 px-3 py-2.5 text-left text-xs hover:border-rose-500/30"
                      onClick={() => setTab('listings')}
                    >
                      <span className="text-slate-300">
                        {summary.internships.expired} expired · {summary.internships.closed} closed (history)
                      </span>
                      <StatusBadge status="expired" />
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/30 px-3 py-2.5 text-left text-xs hover:border-indigo-500/30"
                      onClick={() => setTab('resources')}
                    >
                      <span className="text-slate-300">{summary.resources.unverified} resources need a verification check</span>
                      <StatusBadge status="verified" />
                    </button>
                  </div>
                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Email</p>
                      <p className="mt-1 text-xs font-semibold text-slate-200">
                        {summary.integrations.email === 'smtp'
                          ? 'SMTP configured'
                          : summary.integrations.email === 'demo'
                            ? 'Demo OTP'
                            : 'Not configured'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">AI</p>
                      <p className="mt-1 text-xs font-semibold text-slate-200">
                        {summary.integrations.ai === 'live'
                          ? 'Live model'
                          : summary.integrations.ai === 'demo'
                            ? 'Demo responses'
                            : 'Not configured'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">Internships</p>
                      <p className="mt-1 text-xs font-semibold text-slate-200">
                        {summary.integrations.internship_feed === 'live'
                          ? 'Live feed'
                          : summary.integrations.internship_feed === 'demo'
                            ? 'Demo listings'
                            : 'Not configured'}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="card card-pad">
                  <h2 className="mb-3 text-sm font-semibold text-white">Latest sync</h2>
                  {summary.latest_log ? (
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={summary.latest_log.status === 'success' ? 'active' : 'missing'} />
                        <span className="text-xs font-medium text-slate-300">{summary.latest_log.source}</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">{summary.latest_log.message}</p>
                      <p className="mt-1 text-[11px] text-slate-600">
                        {formatDateTime(summary.latest_log.created_at)} · {summary.latest_log.items} items
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">No sync runs yet.</p>
                  )}
                  <InfoNote className="mt-3">
                    A live feed only syncs when a permitted API is configured and requires the admin trigger.
                    Demo refresh (when demo mode is enabled) re-marks verified demo listings.
                  </InfoNote>
                </section>
              </div>

              <section className="card card-pad">
                <h2 className="mb-3 text-sm font-semibold text-white">Recent logs</h2>
                <div className="table-wrap">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Source</th>
                        <th>Status</th>
                        <th>Items</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.slice(0, 8).map((log) => (
                        <tr key={log.id}>
                          <td className="whitespace-nowrap text-xs">{formatDateTime(log.created_at)}</td>
                          <td>{log.source}</td>
                          <td><StatusBadge status={log.status === 'success' ? 'active' : 'missing'} /></td>
                          <td>{log.items}</td>
                          <td className="max-w-md text-xs text-slate-400">{log.message}</td>
                        </tr>
                      ))}
                      {logs.length === 0 && (
                        <tr><td colSpan={5} className="text-center text-slate-500">No logs yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'listings' && (
            <>
              <section className="card card-pad space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    className="input flex-1"
                    placeholder="Search title, company, or source…"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  <button type="button" className="btn btn-secondary" onClick={loadListings}>
                    <RefreshCw className="h-4 w-4" /> Refresh
                  </button>
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-indigo-500"
                      checked={showUnverified}
                      onChange={(event) => setShowUnverified(event.target.checked)}
                    />
                    Include unverified
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-indigo-500"
                      checked={showExpired}
                      onChange={(event) => setShowExpired(event.target.checked)}
                    />
                    Include expired/closed
                  </label>
                  <span className="ml-auto text-[11px] text-slate-600">
                    Unverified listings are not visible to students until verified.
                  </span>
                </div>
              </section>

              {sectionLoading ? (
                <Loading label="Loading listings…" />
              ) : internships.length === 0 ? (
                <EmptyState icon={Database} title="No listings match" description="Change the filters or run a refresh." />
              ) : (
                <div className="space-y-3">
                  {internships.map((item) => (
                    <ListingRow
                      key={item.id}
                      item={item}
                      onVerify={verifyListing}
                      onUpdate={updateListing}
                      busyId={busyId}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'sources' && (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {sources.map((source) => (
                  <div key={source.source} className="card card-pad">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">{source.source}</h3>
                      <DemoBadge
                        variant="slate"
                        label={
                          summary.integrations.internship_feed === 'live'
                            ? 'Live feed'
                            : summary.integrations.internship_feed === 'demo'
                              ? 'Demo'
                              : 'Not configured'
                        }
                      />
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs text-slate-400">
                      <span>Total: <strong className="text-slate-200">{source.total}</strong></span>
                      <span>Verified: <strong className="text-emerald-300">{source.verified}</strong></span>
                      <span>Active: <strong className="text-slate-200">{source.active}</strong></span>
                      <span>Expired: <strong className="text-rose-300">{source.expired}</strong></span>
                      <span>Closed: <strong className="text-slate-200">{source.closed}</strong></span>
                      <span>Unverified: <strong className="text-amber-300">{source.unverified}</strong></span>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-600">
                      Last verified {source.last_verified ? formatDate(source.last_verified) : '—'}
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm mt-2 w-full"
                      onClick={() => verifySource(source.source)}
                      disabled={verifyingSource === source.source}
                    >
                      {verifyingSource === source.source ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      Verify all from this source
                    </button>
                  </div>
                ))}
                {sources.length === 0 && (
                  <EmptyState icon={Database} title="No sources yet" description="Seed data or configure a live feed." />
                )}
              </div>

              <section className="card card-pad">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Refresh internships</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      {summary.integrations.internship_feed === 'live'
                        ? 'A live feed is configured. Refresh pulls permitted listings and logs the result.'
                        : summary.integrations.internship_feed === 'demo'
                          ? 'No live feed is configured. Refresh updates demo listing verification dates and writes a log entry.'
                          : 'No live feed is configured. Set INTERNSHIP_API_URL to enable syncing; refresh will return an error.'}
                    </p>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={runSync} disabled={syncing}>
                    {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    Run refresh
                  </button>
                </div>
                <InfoNote className="mt-3">
                  Set INTERNSHIP_API_URL and INTERNSHIP_API_KEY in backend/.env to enable a live permitted feed. Never
                  scrape sources that do not allow automated access.
                </InfoNote>
              </section>

              <section className="card card-pad">
                <h2 className="mb-3 text-sm font-semibold text-white">Sync & error logs</h2>
                <div className="table-wrap">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Source</th>
                        <th>Status</th>
                        <th>Items</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log) => (
                        <tr key={log.id}>
                          <td className="whitespace-nowrap text-xs">{formatDateTime(log.created_at)}</td>
                          <td>{log.source}</td>
                          <td><StatusBadge status={log.status === 'success' ? 'active' : 'missing'} /></td>
                          <td>{log.items}</td>
                          <td className="max-w-md text-xs text-slate-400">{log.message}</td>
                        </tr>
                      ))}
                      {logs.length === 0 && (
                        <tr><td colSpan={5} className="text-center text-slate-500">No logs yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === 'resources' && (
            <>
              <section className="card card-pad">
                <h2 className="mb-3 text-sm font-semibold text-white">Curate a learning resource</h2>
                <form onSubmit={createResource} className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="resource-title">Title</label>
                    <input
                      id="resource-title"
                      className="input"
                      placeholder="Resource title"
                      value={newResource.title}
                      onChange={(event) => setNewResource({ ...newResource, title: event.target.value })}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="resource-url">URL</label>
                    <input
                      id="resource-url"
                      className="input"
                      placeholder="https://"
                      value={newResource.url}
                      onChange={(event) => setNewResource({ ...newResource, url: event.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="resource-type">Type</label>
                    <select
                      id="resource-type"
                      className="input"
                      value={newResource.type}
                      onChange={(event) => setNewResource({ ...newResource, type: event.target.value })}
                    >
                      {['video', 'playlist', 'course', 'docs', 'article', 'guide', 'practice', 'project-tutorial'].map((value) => (
                        <option key={value} value={value}>{titleCase(value)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="resource-difficulty">Difficulty</label>
                    <select
                      id="resource-difficulty"
                      className="input"
                      value={newResource.difficulty}
                      onChange={(event) => setNewResource({ ...newResource, difficulty: event.target.value })}
                    >
                      {['beginner', 'intermediate', 'advanced'].map((value) => (
                        <option key={value} value={value}>{titleCase(value)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="resource-provider">Provider</label>
                    <input
                      id="resource-provider"
                      className="input"
                      placeholder="Provider name"
                      value={newResource.provider}
                      onChange={(event) => setNewResource({ ...newResource, provider: event.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="resource-domain">Domain</label>
                    <select
                      id="resource-domain"
                      className="input"
                      value={newResource.domain}
                      onChange={(event) => setNewResource({ ...newResource, domain: event.target.value })}
                    >
                      <option value="">General</option>
                      {['software-engineering', 'data-ai', 'design', 'product-management', 'cybersecurity', 'cloud-devops', 'digital-marketing'].map((value) => (
                        <option key={value} value={value}>{titleCase(value)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="resource-skills">Skills (comma separated)</label>
                    <input
                      id="resource-skills"
                      className="input"
                      placeholder="SQL, Python"
                      value={newResource.skills}
                      onChange={(event) => setNewResource({ ...newResource, skills: event.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="resource-description">Description</label>
                    <textarea
                      id="resource-description"
                      className="textarea min-h-[70px] text-xs"
                      value={newResource.description}
                      onChange={(event) => setNewResource({ ...newResource, description: event.target.value })}
                    />
                  </div>
                  <div className="flex items-center gap-4 sm:col-span-2">
                    <label className="flex items-center gap-2 text-xs text-slate-400">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-indigo-500"
                        checked={newResource.free}
                        onChange={(event) => setNewResource({ ...newResource, free: event.target.checked })}
                      />
                      Free resource
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm ml-auto" disabled={creating}>
                      {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      Add resource
                    </button>
                  </div>
                </form>
              </section>

              {sectionLoading ? (
                <Loading label="Loading resources…" />
              ) : (
                <section className="card card-pad">
                  <h2 className="mb-3 text-sm font-semibold text-white">Curated resources ({resources.length})</h2>
                  <div className="space-y-2">
                    {resources.map((resource) => (
                      <div
                        key={resource.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/30 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-slate-200">{resource.title}</p>
                          <p className="text-[10px] text-slate-500">
                            {resource.provider} · {titleCase(resource.type)} · {resource.domain || 'general'} · verified{' '}
                            {formatDate(resource.last_verified)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={resource.verified ? 'verified' : 'unverified'} />
                          {resource.demo && <DemoBadge variant="slate" label="Demo" />}
                          {!resource.verified && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => verifyResource(resource.id)}
                              disabled={busyId === resource.id}
                            >
                              {busyId === resource.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              Verify
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {resources.length === 0 && (
                      <EmptyState icon={BookOpen} title="No resources" description="Add the first curated resource above." />
                    )}
                  </div>
                  <InfoNote className="mt-3">
                    Only verified resources should be surfaced as trusted. Keep the source URL and last-verified date
                    current.
                  </InfoNote>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
