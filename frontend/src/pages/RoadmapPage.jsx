import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FolderKanban,
  Loader2,
  Map,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import {
  Alert,
  DemoBadge,
  EmptyState,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  ProgressBar,
} from '../components/ui.jsx';

const TYPE_ICONS = {
  skill: BookOpen,
  practice: Play,
  project: FolderKanban,
  milestone: CheckCircle2,
};

export default function RoadmapPage() {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [roles, setRoles] = useState([]);
  const [roleSlug, setRoleSlug] = useState(searchParams.get('role') || profile?.target_role || '');
  const [hours, setHours] = useState(profile?.weekly_hours || 10);
  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toggling, setToggling] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const resumeRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .get('/careers/roles')
      .then((data) => {
        if (!active) return;
        setRoles(data.roles || []);
        if (!roleSlug && data.roles?.length) setRoleSlug(data.roles[0].slug);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    if (!roleSlug) {
      setLoading(false);
      setRoadmap(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.get(
        `/roadmap?role=${encodeURIComponent(roleSlug)}&weekly_hours=${Number(hours) || 10}`
      );
      setRoadmap(data);
    } catch (err) {
      setError(err.message);
      setRoadmap(null);
    } finally {
      setLoading(false);
    }
  }, [roleSlug, hours]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const toggleItem = async (itemKey, completed) => {
    if (!roadmap) return;
    setToggling(itemKey);
    try {
      await api.post('/roadmap/progress', {
        role: roadmap.role,
        item_key: itemKey,
        completed,
      });
      const fresh = await api.get(
        `/roadmap?role=${encodeURIComponent(roadmap.role)}&weekly_hours=${Number(hours) || 10}`
      );
      setRoadmap(fresh);
    } catch (err) {
      setError(err.message);
    } finally {
      setToggling('');
    }
  };

  const resetProgress = async () => {
    if (!roadmap) return;
    if (!window.confirm(`Reset all roadmap progress for ${roadmap.role_title}? This cannot be undone.`)) return;
    setResetBusy(true);
    try {
      await api.post(`/roadmap/reset?role=${encodeURIComponent(roadmap.role)}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setResetBusy(false);
    }
  };

  const scrollToResume = () => {
    resumeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Personalized Learning Roadmap"
        title="A plan you can actually follow"
        subtitle="Stages from beginner to projects, with milestones, skills, resources, practice tasks, and indicative duration at your weekly pace."
        badge={<DemoBadge />}
        actions={
          roadmap && (
            <button type="button" className="btn btn-danger" onClick={resetProgress} disabled={resetBusy}>
              {resetBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Reset
            </button>
          )
        }
      />

      <section className="card card-pad">
        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
          <div>
            <label className="label" htmlFor="roadmap-role">Target role</label>
            <select
              id="roadmap-role"
              className="input"
              value={roleSlug}
              onChange={(event) => {
                setRoleSlug(event.target.value);
                setSearchParams({ role: event.target.value });
              }}
            >
              <option value="">Choose a role…</option>
              {roles.map((role) => (
                <option key={role.slug} value={role.slug}>
                  {role.title} · {role.domain_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="roadmap-hours">
              Weekly study hours <span className="ml-1 normal-case text-slate-500">({hours}h)</span>
            </label>
            <input
              id="roadmap-hours"
              type="range"
              min="1"
              max="40"
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
              className="mt-2 w-full accent-indigo-500"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Estimates update as you change hours. Progress is kept per role.
            </p>
          </div>
        </div>
      </section>

      {error && <Alert type="error">{error}</Alert>}
      {loading && <Loading label="Building your roadmap…" />}

      {!loading && !roadmap && (
        <EmptyState
          icon={Map}
          title="Choose a target role"
          description="Select a role above (or set one in Career Explorer) to generate a staged roadmap."
        >
          <Link to="/app/explorer" className="btn btn-secondary btn-sm">Explore careers</Link>
        </EmptyState>
      )}

      {!loading && roadmap && (
        <>
          <section className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Map className="h-4 w-4 text-indigo-300" />
                  <h2 className="text-lg font-bold text-white">{roadmap.role_title}</h2>
                  <span className="badge badge-slate">{roadmap.domain_name}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {roadmap.greeting} You have completed {roadmap.completed_items} of {roadmap.total_items} items.
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-indigo-300">{roadmap.progress_percent}%</p>
                <p className="text-[10px] text-slate-500">
                  ~{roadmap.estimated_total_weeks} weeks · {roadmap.estimated_total_hours} hrs
                </p>
              </div>
            </div>
            <ProgressBar value={roadmap.progress_percent} className="mt-3" />

            {roadmap.resume_item && (
              <div
                ref={resumeRef}
                className="mt-4 flex flex-col gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300/80">Resume where you left off</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">{roadmap.resume_item.title}</p>
                  <p className="text-xs text-slate-400">{roadmap.resume_item.stage_title} stage</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={scrollToResume}>
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <InfoNote className="mt-3">{roadmap.disclaimer}</InfoNote>
          </section>

          <div className="space-y-4">
            {roadmap.stages.map((stage, stageIndex) => (
              <section key={stage.key} className="card overflow-hidden">
                <div className="border-b border-slate-800 bg-slate-900/40 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/15 text-xs font-bold text-indigo-200 ring-1 ring-indigo-500/30">
                        {stageIndex + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{stage.title}</h3>
                        <p className="text-xs text-slate-500">{stage.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" /> ~{stage.estimated_weeks} wks · {stage.estimated_hours} hrs
                      </span>
                      <span className="text-xs font-semibold text-slate-300">
                        {stage.completed_items}/{stage.total_items}
                      </span>
                    </div>
                  </div>
                  <ProgressBar value={stage.progress_percent} className="mt-3" />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {stage.milestones.map((milestone) => (
                      <span key={milestone} className="chip text-[10px]">
                        <CheckCircle2 className="h-3 w-3 text-slate-500" /> {milestone}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-slate-800/70">
                  {stage.items.map((item) => {
                    const Icon = TYPE_ICONS[item.type] || BookOpen;
                    const busy = toggling === item.key;
                    return (
                      <div
                        key={item.key}
                        id={item.key === roadmap.resume_item?.item_key ? 'roadmap-resume-item' : undefined}
                        className={`flex items-start gap-3 px-4 py-3 transition sm:px-5 ${
                          item.completed ? 'bg-emerald-500/[0.03]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleItem(item.key, !item.completed)}
                          disabled={busy}
                          className="mt-0.5 shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                          aria-label={item.completed ? `Mark ${item.title} incomplete` : `Mark ${item.title} complete`}
                        >
                          {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin text-indigo-300" />
                          ) : item.completed ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-600 transition hover:text-indigo-300" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={`text-sm font-medium ${item.completed ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                              {item.title}
                            </p>
                            <span className="badge badge-slate">{item.type}</span>
                            {item.priority && item.priority !== 'core' && (
                              <span className="text-[10px] text-slate-600">{item.priority}</span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{item.description}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px]">
                            <span className="flex items-center gap-1 text-slate-500">
                              <Clock className="h-3 w-3" /> ~{item.hours} hrs
                            </span>
                            {item.resource && (
                              <a
                                href={item.resource.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-indigo-300 hover:text-indigo-200"
                              >
                                <ExternalLink className="h-3 w-3" /> {item.resource.title}
                              </a>
                            )}
                          </div>
                          {item.project && (
                            <details className="mt-2 rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2">
                              <summary className="cursor-pointer text-[11px] font-medium text-slate-300">
                                Build steps · {item.project.stack.join(' · ')}
                              </summary>
                              <ol className="mt-2 space-y-1 text-[11px] text-slate-400">
                                {item.project.steps.map((step, index) => (
                                  <li key={step} className="flex gap-2">
                                    <span className="font-semibold text-indigo-300">{index + 1}.</span> {step}
                                  </li>
                                ))}
                              </ol>
                              <p className="mt-2 text-[10px] text-slate-600">
                                Features: {item.project.features.join(' · ')}
                              </p>
                            </details>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/app/simulator" className="btn btn-secondary btn-sm">
              <ArrowRight className="h-3.5 w-3.5" /> Recheck skill gap
            </Link>
            <Link to="/app/resources" className="btn btn-ghost btn-sm">
              <BookOpen className="h-3.5 w-3.5" /> Open resource hub
            </Link>
            <Link to="/app/interviews" className="btn btn-ghost btn-sm">
              Practice interview
            </Link>
            <InfoNote className="ml-auto">Progress saves to your account automatically.</InfoNote>
          </div>
        </>
      )}
    </div>
  );
}
