import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { daysLabel, formatDate } from '../lib/format.js';
import {
  Alert,
  DemoBadge,
  EmptyState,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  StatusBadge,
} from '../components/ui.jsx';

const STATUSES = ['Saved', 'Applied', 'Interview', 'Rejected', 'Selected'];

function ApplicationCard({ app, onUpdate, onDelete, deleting }) {
  const internship = app.internship;
  const [status, setStatus] = useState(app.status);
  const [notes, setNotes] = useState(app.notes || '');
  const [reminder, setReminder] = useState(app.reminder_at || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setStatus(app.status);
    setNotes(app.notes || '');
    setReminder(app.reminder_at || '');
  }, [app.id, app.status, app.notes, app.reminder_at]);

  const dirty = status !== app.status || notes !== (app.notes || '') || reminder !== (app.reminder_at || '');
  const overdue = reminder && new Date(`${reminder}T23:59:59`) < new Date() && !['Rejected', 'Selected'].includes(app.status);
  const inactive = internship.status !== 'active';

  const save = async () => {
    setBusy(true);
    try {
      await onUpdate(app.id, {
        status,
        notes,
        reminder_at: reminder || null,
      });
    } catch {
      /* page-level error is displayed above the tracker */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={app.status} />
            <StatusBadge status={internship.status} />
            {internship.demo && <DemoBadge label="Demo" />}
            {overdue && <span className="badge badge-rose">Reminder overdue</span>}
          </div>
          <h2 className="truncate text-sm font-semibold text-white">{internship.title}</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {internship.company} · {internship.remote ? 'Remote' : internship.location}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="badge badge-emerald">{internship.match_percent}% match</span>
          <a
            href={internship.url}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
            title="Open employer listing"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => onDelete(app.id)}
            disabled={deleting === app.id}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
            aria-label="Remove application"
          >
            {deleting === app.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {inactive && (
        <p className="mt-2 rounded-lg border border-rose-500/20 bg-rose-500/5 px-2.5 py-1.5 text-[11px] text-rose-200/80">
          This listing is {internship.status}. Kept in your tracker as history — do not rely on it as an active
          opportunity.
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`status-${app.id}`}>Status</label>
          <select
            id={`status-${app.id}`}
            className="input py-2 text-xs"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor={`reminder-${app.id}`}>Reminder date</label>
          <input
            id={`reminder-${app.id}`}
            type="date"
            className={`input py-2 text-xs ${overdue ? 'border-rose-500/50 text-rose-200' : ''}`}
            value={reminder}
            onChange={(event) => setReminder(event.target.value)}
          />
        </div>
      </div>
      <div className="mt-2">
        <label className="label" htmlFor={`notes-${app.id}`}>Notes</label>
        <textarea
          id={`notes-${app.id}`}
          className="textarea min-h-[70px] text-xs"
          placeholder="Recruiter contact, next step, interview prep…"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] text-slate-600">
          Deadline: {internship.deadline ? formatDate(internship.deadline) : 'not listed'} ·{' '}
          {internship.deadline ? daysLabel(internship.days_left) : 'confirm with employer'}
        </p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={save} disabled={!dirty || busy}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
          Save changes
        </button>
      </div>
    </div>
  );
}

export default function InternshipsPage() {
  const [tab, setTab] = useState('openings');
  const [domains, setDomains] = useState([]);
  const [domain, setDomain] = useState('');
  const [query, setQuery] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [items, setItems] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [applications, setApplications] = useState([]);
  const [appCounts, setAppCounts] = useState({});
  const [appsLoading, setAppsLoading] = useState(true);
  const [appsError, setAppsError] = useState('');
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    api
      .get('/careers/domains')
      .then((data) => setDomains(data.domains || []))
      .catch(() => {});
  }, []);

  const loadApplications = useCallback(async () => {
    setAppsLoading(true);
    setAppsError('');
    try {
      const data = await api.get('/applications');
      setApplications(data.items || []);
      setAppCounts(data.counts || {});
    } catch (err) {
      setAppsError(err.message);
    } finally {
      setAppsLoading(false);
    }
  }, []);

  const loadOpenings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (domain) params.set('domain', domain);
      if (includeInactive) params.set('include_inactive', 'true');
      const data = await api.get(`/internships?${params.toString()}`);
      setItems(data.items || []);
      setSources(data.sources || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, domain, includeInactive]);

  useEffect(() => {
    const timer = setTimeout(loadOpenings, 250);
    return () => clearTimeout(timer);
  }, [loadOpenings]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const saveInternship = async (id) => {
    setSavingId(id);
    try {
      await api.post(`/internships/${id}/save`, {});
      await Promise.all([loadOpenings(), loadApplications()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId('');
    }
  };

  const updateApplication = async (id, patch) => {
    setAppsError('');
    try {
      const data = await api.patch(`/applications/${id}`, patch);
      setApplications((current) =>
        current.map((item) => (item.id === id ? { ...item, ...data.application } : item))
      );
      await Promise.all([loadApplications(), loadOpenings()]);
    } catch (err) {
      setAppsError(err.message);
      throw err;
    }
  };

  const removeApplication = async (id) => {
    if (!window.confirm('Remove this application from your tracker? The employer application is unaffected.')) return;
    setDeleting(id);
    try {
      await api.del(`/applications/${id}`);
      await Promise.all([loadApplications(), loadOpenings()]);
    } catch (err) {
      setAppsError(err.message);
    } finally {
      setDeleting(null);
    }
  };

  const activeItems = items.filter((item) => item.status === 'active');
  const matched = activeItems.filter((item) => item.match_percent >= 50).length;
  const totalApps = applications.length;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Live Internship Matching & Tracker"
        title="Find opportunities, track your moves"
        subtitle="Listings show source, verification date, matched and missing skills, and a match percentage. Applications open on the employer site — SkillBridge never auto-submits for you."
        badge={<DemoBadge />}
        actions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              loadOpenings();
              loadApplications();
            }}
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs text-slate-400">Active listings shown</p>
          <p className="mt-1 text-2xl font-bold text-white">{activeItems.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-400">Strong matches (≥50%)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">{matched}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-slate-400">Tracked applications</p>
          <p className="mt-1 text-2xl font-bold text-indigo-300">{totalApps}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex rounded-lg border border-slate-800 bg-slate-950/60 p-1">
          <button
            type="button"
            onClick={() => setTab('openings')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === 'openings' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
          >
            Openings
          </button>
          <button
            type="button"
            onClick={() => setTab('tracker')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === 'tracker' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
          >
            Application tracker {totalApps ? `(${totalApps})` : ''}
          </button>
        </div>
      </div>

      {tab === 'openings' ? (
        <>
          <section className="card card-pad space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  className="input pl-9"
                  placeholder="Search title, company, or skill…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <select className="input lg:w-64" value={domain} onChange={(event) => setDomain(event.target.value)} aria-label="Filter by domain">
                <option value="">All career domains</option>
                {domains.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-indigo-500"
                  checked={includeInactive}
                  onChange={(event) => setIncludeInactive(event.target.checked)}
                />
                Include expired and closed listings (history)
              </label>
              {sources.length > 0 && (
                <span className="text-[11px] text-slate-600">Sources: {sources.join(' · ')}</span>
              )}
            </div>
          </section>

          {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}
          {loading && <Loading label="Matching internships…" />}
          {!loading && items.length === 0 && (
            <EmptyState
              icon={Briefcase}
              title="No listings match those filters"
              description="Try a broader search, another domain, or include history."
            />
          )}
          {!loading && items.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {items.map((item) => {
                const inTracker = Boolean(item.application);
                return (
                  <article key={item.id} className="card flex flex-col p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.demo && <DemoBadge label="Demo listing" />}
                      <StatusBadge status={item.status} />
                      {item.remote && <span className="badge badge-indigo">Remote</span>}
                      {!item.deadline && <span className="badge badge-amber">No deadline listed</span>}
                    </div>
                    <div className="mt-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-white">{item.title}</h2>
                        <p className="text-xs text-slate-400">{item.company}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`text-xl font-bold ${item.match_percent >= 60 ? 'text-emerald-300' : item.match_percent >= 35 ? 'text-amber-300' : 'text-slate-400'}`}>
                          {item.match_percent}%
                        </p>
                        <p className="text-[10px] text-slate-500">skill match</p>
                      </div>
                    </div>

                    <p className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {item.remote ? 'Remote' : item.location || 'Location not listed'}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {daysLabel(item.days_left)}</span>
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">{item.description}</p>

                    <div className="mt-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Skills</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {item.matched_skills.map((skill) => (
                          <span key={skill} className="chip border-emerald-500/30 text-[10px] text-emerald-200">{skill}</span>
                        ))}
                        {item.missing_skills.map((skill) => (
                          <span key={skill} className="chip border-rose-500/30 text-[10px] text-rose-200">{skill}</span>
                        ))}
                      </div>
                    </div>

                    <p className="mt-2 text-[10px] text-slate-600">
                      Source: {item.source} · last verified {formatDate(item.last_verified)} · deadline{' '}
                      {item.deadline ? formatDate(item.deadline) : 'not published'}
                    </p>

                    {item.warnings.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {item.warnings.slice(0, 2).map((warning) => (
                          <p key={warning} className="flex items-start gap-1.5 rounded-md bg-amber-500/5 px-2 py-1 text-[10px] leading-relaxed text-amber-200/80">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {warning}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-primary btn-sm"
                      >
                        Apply on employer site <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                      {inTracker ? (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('tracker')}>
                          <StatusBadge status={item.application.status} /> In tracker
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => saveInternship(item.id)}
                          disabled={savingId === item.id || item.status !== 'active'}
                        >
                          {savingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Briefcase className="h-3.5 w-3.5" />}
                          Save to tracker
                        </button>
                      )}
                      <Link to="/app/resume" className="btn btn-ghost btn-sm">Tailor resume</Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <InfoNote>
            Expired and closed roles are hidden from active results but preserved in history. Listings without a
            published deadline stay visible with a warning — confirm with the employer before relying on them. Demo
            listings remain clearly labelled until a permitted live feed is configured.
          </InfoNote>
        </>
      ) : (
        <>
          {appsError && <Alert type="error" onClose={() => setAppsError('')}>{appsError}</Alert>}
          <section className="card card-pad">
            <div className="flex flex-wrap items-center gap-2">
              {STATUSES.map((status) => (
                <span key={status} className="chip text-[11px]">
                  {status} <span className="font-bold text-slate-200">{appCounts[status] || 0}</span>
                </span>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Reminders are stored with each application. Enable your own calendar alerts for critical deadlines.
            </p>
          </section>

          {appsLoading ? (
            <Loading label="Loading your applications…" />
          ) : applications.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No tracked applications yet"
              description="Save an internship from the Openings tab, then update its status and notes here."
            >
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('openings')}>
                Browse openings
              </button>
            </EmptyState>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <ApplicationCard
                  key={app.id}
                  app={app}
                  onUpdate={updateApplication}
                  onDelete={removeApplication}
                  deleting={deleting}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
