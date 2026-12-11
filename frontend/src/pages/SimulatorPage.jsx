import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Clock,
  Loader2,
  Play,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  StatusBadge,
} from '../components/ui.jsx';

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: 10,
  fontSize: 12,
  color: '#e2e8f0',
};

export default function SimulatorPage() {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'gap' ? 'gap' : 'simulate';
  const [tab, setTab] = useState(initialTab);
  const [roles, setRoles] = useState([]);
  const [roleSlug, setRoleSlug] = useState(searchParams.get('role') || profile?.target_role || '');
  const [hours, setHours] = useState(profile?.weekly_hours || 10);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [error, setError] = useState('');
  const [sim, setSim] = useState(null);
  const [gap, setGap] = useState(null);
  const [simBusy, setSimBusy] = useState(false);
  const [gapLoading, setGapLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/careers/roles')
      .then((data) => {
        if (!active) return;
        setRoles(data.roles || []);
        if (!roleSlug && data.roles?.length) setRoleSlug(data.roles[0].slug);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setRolesLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedRole = useMemo(() => roles.find((role) => role.slug === roleSlug), [roles, roleSlug]);

  const loadGap = useCallback(async (slug) => {
    if (!slug) return;
    setGapLoading(true);
    setGap(null);
    setError('');
    try {
      const data = await api.get(`/skill-gap?role=${encodeURIComponent(slug)}`);
      setGap(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setGapLoading(false);
    }
  }, []);

  useEffect(() => {
    if (roleSlug) loadGap(roleSlug);
  }, [roleSlug, loadGap]);

  const switchTab = (next) => {
    setTab(next);
    const params = {};
    if (roleSlug) params.role = roleSlug;
    if (next === 'gap') params.tab = 'gap';
    setSearchParams(params);
  };

  const runSimulation = async () => {
    if (!roleSlug) return;
    setSimBusy(true);
    setError('');
    try {
      const data = await api.post('/simulator', {
        target_role: roleSlug,
        weekly_hours: Number(hours) || 10,
      });
      setSim(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSimBusy(false);
    }
  };

  const radarData = (gap?.items || []).slice(0, 9).map((item) => ({
    skill: item.name.length > 14 ? `${item.name.slice(0, 13)}…` : item.name,
    level: item.level,
    fullMark: 3,
  }));

  const routeChartData = (sim?.routes || []).map((route) => ({
    name: route.title,
    weeks: route.estimated_weeks,
    hours: route.estimated_hours,
    recommended: route.recommended,
  }));

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Career Path Simulator & Skill Gap"
        title="Compare routes, close the gap"
        subtitle="See missing skills, prerequisites, milestones, and indicative learning time. Adjust weekly study hours to explore realistic pacing."
        badge={<DemoBadge />}
        actions={
          <Link to="/app/roadmap" className="btn btn-secondary">
            Open roadmap <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <section className="card card-pad">
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <label className="label" htmlFor="target-role">Target role</label>
            <select
              id="target-role"
              className="input"
              value={roleSlug}
              onChange={(event) => {
                setRoleSlug(event.target.value);
                setSim(null);
                setSearchParams({ role: event.target.value, ...(tab === 'gap' ? { tab: 'gap' } : {}) });
              }}
              disabled={rolesLoading}
            >
              <option value="">Choose a role…</option>
              {roles.map((role) => (
                <option key={role.slug} value={role.slug}>
                  {role.title} · {role.domain_name}
                </option>
              ))}
            </select>
            {selectedRole && (
              <p className="mt-1.5 text-xs text-slate-500">
                {selectedRole.summary}{' '}
                <Link to={`/app/explorer?role=${selectedRole.slug}`} className="link">Full profile</Link>
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="weekly-hours">
              Weekly study hours <span className="ml-1 normal-case text-slate-500">({hours}h)</span>
            </label>
            <input
              id="weekly-hours"
              type="range"
              min="1"
              max="40"
              step="1"
              value={hours}
              onChange={(event) => setHours(Number(event.target.value))}
              className="mt-2 w-full accent-indigo-500"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-600">
              <span>1 hr</span>
              <span>20 hrs</span>
              <span>40 hrs</span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
          <div className="flex rounded-lg border border-slate-800 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => switchTab('simulate')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === 'simulate' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Path simulator
            </button>
            <button
              type="button"
              onClick={() => switchTab('gap')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === 'gap' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Skill gap analyzer
            </button>
          </div>
          {tab === 'simulate' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={runSimulation} disabled={simBusy || !roleSlug}>
              {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Simulate routes
            </button>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadGap(roleSlug)} disabled={gapLoading}>
              {gapLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BarChart3 className="h-3.5 w-3.5" />}
              Refresh gap
            </button>
          )}
          <span className="ml-auto text-[10px] text-slate-600">All durations are indicative estimates.</span>
        </div>
        {error && <Alert type="error" className="mt-3">{error}</Alert>}
      </section>

      {tab === 'simulate' ? (
        sim ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="card p-4">
                <p className="text-xs text-slate-400">Skill coverage</p>
                <p className="mt-1 text-2xl font-bold text-white">{sim.skill_coverage_percent}%</p>
                <ProgressBar value={sim.skill_coverage_percent} className="mt-2" />
              </div>
              <div className="card p-4">
                <p className="text-xs text-slate-400">Missing skills</p>
                <p className="mt-1 text-2xl font-bold text-amber-300">{sim.missing_skills.length}</p>
                <p className="mt-1 truncate text-[11px] text-slate-500">{sim.missing_skills.slice(0, 3).join(', ') || 'None'}</p>
              </div>
              <div className="card p-4">
                <p className="text-xs text-slate-400">At {sim.weekly_hours} hrs/week</p>
                <p className="mt-1 text-2xl font-bold text-white">~{sim.routes.find((r) => r.recommended)?.estimated_weeks} wks</p>
                <p className="mt-1 text-[11px] text-slate-500">recommended balanced route</p>
              </div>
            </div>

            <section className="card card-pad">
              <div className="mb-2 flex items-center justify-between">
                <p className="section-title">Estimated weeks per route</p>
                <span className="text-[10px] text-slate-500">indicative</span>
              </div>
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={routeChartData} barSize={44} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      cursor={{ fill: 'rgba(99,102,241,0.08)' }}
                      formatter={(value, name) => [name === 'weeks' ? `${value} weeks` : `${value} hrs`, name]}
                    />
                    <Bar dataKey="weeks" radius={[6, 6, 0, 0]}>
                      {routeChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.recommended ? '#6366f1' : '#475569'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
              {sim.routes.map((route) => (
                <section
                  key={route.key}
                  className={`card card-pad ${route.recommended ? 'ring-1 ring-indigo-500/40' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-white">{route.title}</h2>
                    {route.recommended && <span className="badge badge-indigo">Recommended</span>}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{route.description}</p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> ~{route.estimated_weeks} weeks</span>
                    <span>~{route.estimated_hours} hrs</span>
                  </div>
                  <div className="mt-4 space-y-2">
                    {route.milestones.map((milestone) => (
                      <div key={milestone.title} className="flex items-start gap-2">
                        <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${milestone.status === 'done' ? 'bg-emerald-400' : 'bg-indigo-400'}`} />
                        <div>
                          <p className="text-xs font-medium text-slate-200">{milestone.title}</p>
                          <p className="text-[11px] text-slate-500">{milestone.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="card card-pad">
                <p className="label">Prerequisites</p>
                <ul className="space-y-1.5 text-xs text-slate-400">
                  {sim.prerequisites.map((item) => <li key={item}>• {item}</li>)}
                </ul>
                <p className="label mt-4">Missing skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {sim.missing_skills.length ? (
                    sim.missing_skills.map((skill) => <span key={skill} className="chip border-rose-500/30 text-rose-200 text-[11px]">{skill}</span>)
                  ) : (
                    <span className="text-xs text-emerald-300">No missing core skills recorded.</span>
                  )}
                </div>
                {sim.partial_skills.length > 0 && (
                  <>
                    <p className="label mt-4">Partial</p>
                    <div className="flex flex-wrap gap-1.5">
                      {sim.partial_skills.map((skill) => <span key={skill} className="chip border-amber-500/30 text-amber-200 text-[11px]">{skill}</span>)}
                    </div>
                  </>
                )}
              </section>
              <section className="card card-pad">
                <Alert type="info">
                  {sim.disclaimer} Changing weekly hours updates pacing, not the amount of work.
                </Alert>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/app/roadmap" className="btn btn-primary btn-sm">Start the balanced roadmap</Link>
                  <Link to="/app/internships" className="btn btn-secondary btn-sm">Find internships</Link>
                </div>
              </section>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={TrendingUp}
            title="Simulate your routes"
            description="Choose a target role and weekly hours, then compare fast-track, balanced, and project-first routes."
          >
            <button type="button" className="btn btn-primary btn-sm" onClick={runSimulation} disabled={simBusy || !roleSlug}>
              <Play className="h-3.5 w-3.5" /> Run simulation
            </button>
          </EmptyState>
        )
      ) : (
        <>
          {gapLoading && <Loading label="Analysing your skills…" />}
          {!gapLoading && gap && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="card p-4">
                  <p className="text-xs text-slate-400">Coverage</p>
                  <p className="mt-1 text-2xl font-bold text-indigo-300">{gap.coverage_percent}%</p>
                  <ProgressBar value={gap.coverage_percent} className="mt-2" />
                </div>
                <div className="card p-4">
                  <p className="text-xs text-slate-400">Existing</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-300">{gap.counts.existing}</p>
                  <p className="mt-1 text-[11px] text-slate-500">skills at level 3</p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-slate-400">Partial</p>
                  <p className="mt-1 text-2xl font-bold text-amber-300">{gap.counts.partial}</p>
                  <p className="mt-1 text-[11px] text-slate-500">skills at level 1–2</p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-slate-400">Missing</p>
                  <p className="mt-1 text-2xl font-bold text-rose-300">{gap.counts.missing}</p>
                  <p className="mt-1 text-[11px] text-slate-500">no level recorded</p>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
                <section className="card card-pad">
                  <div className="mb-2 flex items-center gap-2">
                    <Target className="h-4 w-4 text-indigo-300" />
                    <p className="section-title">Skill levels vs {gap.target_title}</p>
                  </div>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData} outerRadius="72%">
                        <PolarGrid stroke="#1e293b" />
                        <PolarAngleAxis dataKey="skill" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                        <PolarRadiusAxis domain={[0, 3]} tick={{ fill: '#475569', fontSize: 9 }} tickCount={4} />
                        <Radar name="Your level" dataKey="level" stroke="#818cf8" fill="#6366f1" fillOpacity={0.35} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <InfoNote>Radar shows the first nine role skills. Update levels in your profile for accuracy.</InfoNote>
                </section>

                <section className="card card-pad">
                  <p className="section-title mb-3">Priority skills</p>
                  <div className="space-y-2">
                    {gap.items.slice(0, 8).map((item) => (
                      <div key={item.name} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-100">{item.name}</span>
                            <StatusBadge status={item.priority} />
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={item.status} />
                            <span className="text-[11px] text-slate-500">~{item.estimated_hours_remaining} hrs</span>
                          </div>
                        </div>
                        <div className="mt-2">
                          <ProgressBar
                            value={(item.level / 3) * 100}
                            barClassName={item.status === 'existing' ? 'bg-emerald-400' : item.status === 'partial' ? 'bg-amber-400' : 'bg-rose-400'}
                          />
                        </div>
                        {item.resources?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {item.resources.map((resource) => (
                              <a key={resource.id} href={resource.url} target="_blank" rel="noreferrer" className="link text-[11px]">
                                {resource.title}
                              </a>
                            ))}
                          </div>
                        )}
                        {item.project_ideas?.length > 0 && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Project idea: {item.project_ideas.map((project) => project.title).join(' · ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {gap.items.length > 8 && (
                <section className="card card-pad">
                  <p className="section-title mb-3">All role skills</p>
                  <div className="table-wrap">
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Skill</th>
                          <th>Priority</th>
                          <th>Status</th>
                          <th>Level</th>
                          <th>Hours remaining</th>
                          <th>Learn</th>
                        </tr>
                      </thead>
                      <tbody>
                        {gap.items.map((item) => (
                          <tr key={item.name}>
                            <td className="font-medium text-slate-200">{item.name}</td>
                            <td><StatusBadge status={item.priority} /></td>
                            <td><StatusBadge status={item.status} /></td>
                            <td>{item.level}/3</td>
                            <td>~{item.estimated_hours_remaining}</td>
                            <td>
                              {item.resources?.[0] ? (
                                <a href={item.resources[0].url} target="_blank" rel="noreferrer" className="link">
                                  {item.resources[0].provider || 'Resource'}
                                </a>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <InfoNote className="mt-3">{gap.disclaimer}</InfoNote>
                </section>
              )}
            </div>
          )}
          {!gapLoading && !gap && !error && (
            <EmptyState icon={Target} title="Choose a role" description="Select a target role to analyse your skill gap." />
          )}
        </>
      )}
    </div>
  );
}
