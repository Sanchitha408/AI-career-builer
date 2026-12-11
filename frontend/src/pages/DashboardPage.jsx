import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Briefcase,
  MessageSquare,
  Route,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatDate, daysLabel } from '../lib/format.js';
import {
  Alert,
  DemoBadge,
  EmptyState,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  ProgressBar,
  ScoreRing,
  StatCard,
  StatusBadge,
} from '../components/ui.jsx';

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #334155',
  borderRadius: 10,
  fontSize: 12,
  color: '#e2e8f0',
};

export default function DashboardPage() {
  const { user, refreshMe } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await api.get('/dashboard');
      setData(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    refreshMe().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <Loading label="Assembling your dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const { readiness, target_role, roadmap, stats, saved_counts } = data;
  const firstName = (user?.full_name || data.user?.full_name || 'there').split(' ')[0];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Student Dashboard"
        title={`Welcome back, ${firstName}`}
        subtitle="Your readiness, roadmap, saved learning, and matched opportunities — all computed from your saved profile activity."
        badge={<DemoBadge />}
        actions={
          <>
            <Link to="/app/roadmap" className="btn btn-secondary">
              <Route className="h-4 w-4" /> Resume roadmap
            </Link>
            <Link to="/app/internships" className="btn btn-primary">
              <Briefcase className="h-4 w-4" /> Find internships
            </Link>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className="card card-pad">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="section-title">Career readiness</p>
              <p className="mt-1 text-xs text-slate-500">
                A blended estimate from skills, roadmap, resume, interviews, and applications.
              </p>
            </div>
            <span className="badge badge-indigo">Indicative</span>
          </div>
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <div className="shrink-0">
              <ScoreRing value={readiness.readiness_score} label="of 100" />
            </div>
            <div className="w-full space-y-3">
              {readiness.breakdown.map((item) => (
                <div key={item.name}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">{item.name}</span>
                    <span className="text-slate-500">
                      {item.value}% <span className="text-slate-600">· weight {item.weight}%</span>
                    </span>
                  </div>
                  <ProgressBar
                    value={item.value}
                    barClassName={
                      item.value >= 70
                        ? 'bg-emerald-400'
                        : item.value >= 40
                          ? 'bg-indigo-400'
                          : 'bg-amber-400'
                    }
                  />
                </div>
              ))}
            </div>
          </div>
          <InfoNote className="mt-4">{readiness.disclaimer}</InfoNote>
        </section>

        <div className="space-y-4">
          <section className="card card-pad">
            <div className="flex items-center justify-between gap-2">
              <p className="section-title">Target role</p>
              <Link to="/app/explorer" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
                Change
              </Link>
            </div>
            {target_role ? (
              <>
                <p className="mt-2 text-xl font-bold text-white">{target_role.title}</p>
                <p className="text-xs text-indigo-300/80">{target_role.domain_name}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{target_role.summary}</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link to="/app/simulator" className="btn btn-secondary btn-sm">
                    <Route className="h-3.5 w-3.5" /> Skill gap
                  </Link>
                  <Link to={`/app/explorer?role=${target_role.slug}`} className="btn btn-secondary btn-sm">
                    <Target className="h-3.5 w-3.5" /> Role profile
                  </Link>
                </div>
              </>
            ) : (
              <div className="mt-3">
                <p className="text-sm text-slate-300">No target role yet.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Set a direction to unlock a precise readiness score and roadmap.
                </p>
                <Link to="/app/explorer" className="btn btn-primary btn-sm mt-3">
                  Explore careers <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3">
            <StatCard icon={Briefcase} label="Applications" value={stats.applications_total} hint="tracked" accent="indigo" />
            <StatCard icon={MessageSquare} label="Mock interviews" value={stats.interviews_completed} hint="completed" accent="amber" />
            <StatCard icon={BookOpen} label="Saved resources" value={stats.saved_resources} hint={`${saved_counts.Completed} completed`} accent="emerald" />
            <StatCard icon={BarChart3} label="Resume reviews" value={stats.resume_analyses} hint="saved" accent="cyan" />
          </div>
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-300" />
          <h2 className="text-sm font-semibold text-white">Personalised next steps</h2>
          <DemoBadge variant="slate" label="Rule-based" />
        </div>
        {readiness.recommendations.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {readiness.recommendations.map((rec) => (
              <Link
                key={rec.title}
                to={rec.href}
                className="card group p-4 transition hover:border-indigo-500/40 hover:bg-slate-900"
              >
                <p className="text-sm font-semibold text-slate-100">{rec.title}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{rec.description}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-300">
                  {rec.cta}
                  <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Target}
            title="You are in good shape"
            description="Keep deepening projects and applying to matched roles."
          />
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="section-title">Skill progress</p>
            <Link to="/app/simulator" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
              Analyze gap
            </Link>
          </div>
          {data.skill_progress.length ? (
            <div className="space-y-3">
              {data.skill_progress.slice(0, 8).map((skill) => (
                <div key={skill.name}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-medium text-slate-300">
                      {skill.name}
                      {skill.priority === 'core' && <span className="badge badge-indigo">Core</span>}
                    </span>
                    <span className="text-slate-500">
                      {['Not started', 'Beginner', 'Developing', 'Confident'][skill.level] || 'Not started'}
                    </span>
                  </div>
                  <ProgressBar
                    value={(skill.level / 3) * 100}
                    barClassName={skill.level >= 3 ? 'bg-emerald-400' : skill.level >= 2 ? 'bg-indigo-400' : 'bg-amber-400'}
                  />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title="Add your skills"
              description="Update your profile to see skill coverage against your target role."
            >
              <Link to="/app/profile" className="btn btn-secondary btn-sm">Update profile</Link>
            </EmptyState>
          )}
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="section-title">Active roadmap</p>
            {roadmap && (
              <Link to="/app/roadmap" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
                Open roadmap
              </Link>
            )}
          </div>
          {roadmap ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-white">{roadmap.role_title}</p>
                  <p className="text-xs text-slate-500">
                    {roadmap.completed_items}/{roadmap.total_items} items · ~{roadmap.estimated_total_weeks} weeks at{' '}
                    {roadmap.weekly_hours} hrs/week
                  </p>
                </div>
                <span className="text-lg font-bold text-indigo-300">{roadmap.progress_percent}%</span>
              </div>
              <ProgressBar value={roadmap.progress_percent} className="mt-2" />
              {roadmap.resume_item && (
                <div className="mt-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300/80">Continue here</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-200">{roadmap.resume_item.title}</p>
                  <p className="text-xs text-slate-500">{roadmap.resume_item.stage_title} stage</p>
                </div>
              )}
              <div className="mt-4 h-[170px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={roadmap.stages} barSize={26} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="title"
                      tick={{ fill: '#94a3b8', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis domain={[0, 100]} hide />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      cursor={{ fill: 'rgba(99,102,241,0.08)' }}
                      formatter={(value) => [`${value}%`, 'Progress']}
                    />
                    <Bar dataKey="progress_percent" radius={[6, 6, 0, 0]} fill="#6366f1" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-600">{roadmap.disclaimer}</p>
            </>
          ) : (
            <EmptyState
              icon={Route}
              title="No roadmap yet"
              description="Choose a target role to generate a staged roadmap."
            >
              <Link to="/app/roadmap" className="btn btn-secondary btn-sm">Build a roadmap</Link>
            </EmptyState>
          )}
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="section-title">Matched internships</p>
            <Link to="/app/internships" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
              View all
            </Link>
          </div>
          {data.matched_internships.length ? (
            <div className="divide-y divide-slate-800">
              {data.matched_internships.map((item) => (
                <Link
                  key={item.id}
                  to="/app/internships"
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-100">{item.title}</p>
                    <p className="truncate text-xs text-slate-500">
                      {item.company} · {item.remote ? 'Remote' : item.location}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {item.deadline ? formatDate(item.deadline) : 'Deadline not listed'} · {daysLabel(item.days_left)}
                    </p>
                  </div>
                  <span className="badge badge-emerald shrink-0">{item.match_percent}% match</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={Briefcase} title="No matched listings" description="Add skills or check back later." />
          )}
        </section>

        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="section-title">Saved learning</p>
            <Link to="/app/resources" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
              Resource hub
            </Link>
          </div>
          {data.saved_resources.length ? (
            <div className="divide-y divide-slate-800">
              {data.saved_resources.map((resource) => (
                <a
                  key={resource.id}
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-200">{resource.title}</p>
                    <p className="truncate text-xs text-slate-500">
                      {resource.provider} · {resource.type.replace('-', ' ')}
                    </p>
                  </div>
                  <StatusBadge status={resource.save_status} />
                </a>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="Nothing saved yet"
              description="Save resources from the hub to track your learning."
            >
              <Link to="/app/resources" className="btn btn-secondary btn-sm">Browse resources</Link>
            </EmptyState>
          )}
        </section>
      </div>

      {data.assessment.recommendations.length > 0 && (
        <section className="card card-pad">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-indigo-300" />
              <p className="text-sm font-semibold text-white">From your assessment</p>
              <DemoBadge variant="slate" label="Exploration" />
            </div>
            <Link to="/app/assessment" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
              Retake
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {data.assessment.recommendations.map((rec) => (
              <Link
                key={rec.slug}
                to={`/app/explorer?role=${rec.slug}`}
                className="rounded-xl border border-slate-800 bg-slate-950/40 p-3.5 transition hover:border-indigo-500/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-100">{rec.title}</p>
                  <span className="text-xs font-bold text-indigo-300">{rec.fit_percent}%</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{rec.summary}</p>
              </Link>
            ))}
          </div>
          <Alert type="info" className="mt-3">
            Recommendations support exploration rather than dictating a single fixed career.
          </Alert>
        </section>
      )}
    </div>
  );
}
