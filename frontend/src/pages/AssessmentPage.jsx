import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RotateCcw, Sparkles, Target } from 'lucide-react';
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

const STEPS = [
  { key: 'interests', title: 'Interests', subtitle: 'What draws your attention?' },
  { key: 'subjects', title: 'Subjects & skills', subtitle: 'What have you studied or tried?' },
  { key: 'preferences', title: 'Work preferences', subtitle: 'How do you like to work?' },
  { key: 'goals', title: 'Goals', subtitle: 'What are you optimising for?' },
];

function ChipGroup({ options, selected, onToggle }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onToggle(option.value)}
            className={`chip px-3.5 py-2 text-xs ${active ? 'chip-active' : ''}`}
          >
            {active && <CheckCircle2 className="h-3.5 w-3.5" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default function AssessmentPage() {
  const { updateProfile, user } = useAuth();
  const navigate = useNavigate();
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({
    interests: [],
    subjects: [],
    skills: [],
    work_preferences: [],
    goals: [],
  });
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [settingRole, setSettingRole] = useState('');
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.get('/careers/assessment/questions'), api.get('/careers/assessment/history').catch(() => ({ items: [] }))])
      .then(([questions, past]) => {
        if (!active) return;
        setOptions(questions.options);
        setHistory(past.items || []);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const totalSelected = useMemo(
    () => Object.values(answers).reduce((sum, list) => sum + list.length, 0),
    [answers]
  );

  const toggle = (key, value) => {
    setAnswers((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item) => item !== value)
        : [...current[key], value],
    }));
  };

  const submit = async () => {
    if (totalSelected === 0) {
      setError('Select at least one option before generating recommendations.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await api.post('/careers/assessment', answers);
      setResult(data);
      const past = await api.get('/careers/assessment/history').catch(() => ({ items: [] }));
      setHistory(past.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setTarget = async (slug) => {
    setSettingRole(slug);
    try {
      await updateProfile({ target_role: slug });
      navigate('/app/roadmap');
    } catch (err) {
      setError(err.message);
    } finally {
      setSettingRole('');
    }
  };

  const restart = () => {
    setResult(null);
    setStep(0);
    setAnswers({ interests: [], subjects: [], skills: [], work_preferences: [], goals: [] });
    setError('');
  };

  const currentStep = STEPS[step];
  const sel = (key) => answers[key] || [];

  if (loading) return <Loading label="Loading assessment questions…" />;
  if (error && !options) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="AI Career Assessment"
        title="Find directions worth exploring"
        subtitle="A short reflection on your interests, subjects, skills, and goals. Results are a starting point for exploration, not a verdict."
        badge={<DemoBadge />}
        actions={
          result && (
            <button type="button" className="btn btn-secondary" onClick={restart}>
              <RotateCcw className="h-4 w-4" /> Retake
            </button>
          )
        }
      />

      {result ? (
        <div className="space-y-5">
          <section className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-300" />
                  <h2 className="text-base font-semibold text-white">Recommended directions</h2>
                  <DemoBadge variant="slate" label="Exploration" />
                </div>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-400">{result.note}</p>
              </div>
              <span className="badge badge-indigo">{result.recommendations.length} matches</span>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            {result.recommendations.map((rec, index) => (
              <section key={rec.slug} className="card card-pad">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300/80">
                      Match #{index + 1} · {rec.domain_name}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">{rec.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{rec.summary}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-2xl font-bold text-indigo-300">{rec.fit_percent}%</p>
                    <p className="text-[10px] text-slate-500">indicative fit</p>
                  </div>
                </div>

                <div className="mt-3">
                  <p className="label">Why this surfaced</p>
                  <ul className="space-y-1.5">
                    {rec.why.map((reason) => (
                      <li key={reason} className="flex items-start gap-2 text-xs text-slate-300">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-indigo-400" />
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-3">
                  <p className="label">Required skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {rec.required_skills.map((skill) => (
                      <span key={skill} className="chip text-[11px]">{skill}</span>
                    ))}
                  </div>
                </div>

                <div className="mt-3">
                  <p className="label">Next steps</p>
                  <ol className="space-y-1 text-xs text-slate-400">
                    {rec.next_steps.map((step, i) => (
                      <li key={step} className="flex gap-2">
                        <span className="font-semibold text-indigo-300">{i + 1}.</span> {step}
                      </li>
                    ))}
                  </ol>
                </div>

                {rec.resources?.length > 0 && (
                  <div className="mt-3">
                    <p className="label">Start learning</p>
                    <div className="space-y-1">
                      {rec.resources.map((resource) => (
                        <a
                          key={resource.id}
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          className="link block truncate text-xs"
                        >
                          {resource.title} · {resource.provider}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={`/app/explorer?role=${rec.slug}`} className="btn btn-secondary btn-sm">
                    Open role profile
                  </Link>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setTarget(rec.slug)}
                    disabled={settingRole === rec.slug || user?.target_role === rec.slug}
                  >
                    {settingRole === rec.slug ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Target className="h-3.5 w-3.5" />
                    )}
                    {user?.target_role === rec.slug ? 'Current target' : 'Set as target role'}
                  </button>
                </div>
              </section>
            ))}
          </div>

          <InfoNote>{result.note}</InfoNote>

          {history.length > 0 && (
            <section className="card card-pad">
              <h2 className="mb-3 text-sm font-semibold text-white">Assessment history</h2>
              <div className="space-y-2">
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/30 px-3 py-2.5 text-xs"
                  >
                    <span className="text-slate-400">{new Date(item.created_at).toLocaleString()}</span>
                    <span className="text-slate-300">
                      {(item.recommendations || []).map((r) => r.title).slice(0, 3).join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <section className="card card-pad">
            <div className="mb-5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Step {step + 1} of {STEPS.length}</span>
                <span>{totalSelected} selected</span>
              </div>
              <ProgressBar value={((step + 1) / STEPS.length) * 100} className="mt-2" />
            </div>

            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-300/80">
              {currentStep.title}
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">{currentStep.subtitle}</h2>

            <div className="mt-5 space-y-6">
              {(currentStep.key === 'interests' || currentStep.key === 'subjects') && (
                <div>
                  <p className="label">Interests</p>
                  <ChipGroup
                    options={options.interests}
                    selected={sel('interests')}
                    onToggle={(value) => toggle('interests', value)}
                  />
                </div>
              )}

              {currentStep.key === 'subjects' && (
                <>
                  <div>
                    <p className="label">Subjects you have studied</p>
                    <ChipGroup
                      options={options.subjects}
                      selected={sel('subjects')}
                      onToggle={(value) => toggle('subjects', value)}
                    />
                  </div>
                  <div>
                    <p className="label">Skills you have tried</p>
                    <ChipGroup
                      options={options.skills}
                      selected={sel('skills')}
                      onToggle={(value) => toggle('skills', value)}
                    />
                  </div>
                </>
              )}

              {currentStep.key === 'preferences' && (
                <>
                  <div>
                    <p className="label">How do you prefer to work?</p>
                    <ChipGroup
                      options={options.work_preferences}
                      selected={sel('work_preferences')}
                      onToggle={(value) => toggle('work_preferences', value)}
                    />
                  </div>
                  <div>
                    <p className="label">Goals</p>
                    <ChipGroup
                      options={options.goals}
                      selected={sel('goals')}
                      onToggle={(value) => toggle('goals', value)}
                    />
                  </div>
                </>
              )}

              {currentStep.key === 'goals' && (
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed text-slate-400">
                    Review what you selected. There are no wrong answers — you can retake this at any time.
                  </p>
                  {Object.entries({
                    Interests: sel('interests'),
                    Subjects: sel('subjects'),
                    Skills: sel('skills'),
                    Preferences: sel('work_preferences'),
                    Goals: sel('goals'),
                  }).map(([label, values]) => (
                    <div key={label} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
                      <p className="mt-1 text-xs text-slate-300">
                        {values.length
                          ? values.map((value) => {
                              const pool = [
                                ...options.interests,
                                ...options.subjects,
                                ...options.skills,
                                ...options.work_preferences,
                                ...options.goals,
                              ];
                              return pool.find((item) => item.value === value)?.label || value;
                            }).join(' · ')
                          : 'Nothing selected'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {error && <Alert type="error" className="mt-4">{error}</Alert>}

            <div className="mt-6 flex items-center justify-between gap-2">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setStep((value) => Math.max(0, value - 1))}
                disabled={step === 0}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStep((value) => Math.min(STEPS.length - 1, value + 1))}
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Generate recommendations
                </button>
              )}
            </div>
          </section>

          <aside className="space-y-4">
            <section className="card card-pad">
              <div className="mb-2 flex items-center gap-2">
                <DemoBadge />
                <span className="text-xs font-semibold text-slate-200">How this works</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Your selections are scored against curated role profiles using interests, subject tags, skills, and
                work preferences. No live AI is required, and nothing is sent to a third party.
              </p>
              <InfoNote className="mt-3">
                Fit percentages are indicative estimates to help you compare directions — not predictions of success.
              </InfoNote>
            </section>
            <section className="card card-pad">
              <h2 className="text-sm font-semibold text-white">A useful mindset</h2>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-400">
                <li>• Careers are broad; a role title is a starting point, not a box.</li>
                <li>• Try a small project before committing to a long path.</li>
                <li>• Talk to people doing the work and ask what a normal week looks like.</li>
                <li>• Revisit your direction as your evidence and interests grow.</li>
              </ul>
            </section>
          </aside>
        </div>
      )}

      {!result && history.length > 0 && (
        <section className="card card-pad">
          <h2 className="mb-2 text-sm font-semibold text-white">Previous assessments</h2>
          <div className="flex flex-wrap gap-2">
            {history.slice(0, 6).map((item) => (
              <span key={item.id} className="chip text-[11px]">
                {new Date(item.created_at).toLocaleDateString()} · {(item.recommendations || [])[0]?.title || '—'}
              </span>
            ))}
          </div>
        </section>
      )}

      {!options && !error && <EmptyState title="Assessment unavailable" />}
    </div>
  );
}
