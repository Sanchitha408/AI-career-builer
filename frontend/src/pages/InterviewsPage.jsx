import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Lightbulb,
  Loader2,
  MessageSquare,
  Play,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatDateTime } from '../lib/format.js';
import {
  Alert,
  DemoBadge,
  EmptyState,
  InfoNote,
  Loading,
  PageHeader,
  ProgressBar,
  ScoreRing,
  StatusBadge,
} from '../components/ui.jsx';

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy', detail: '4 questions · foundations' },
  { value: 'medium', label: 'Medium', detail: '6 questions · role depth' },
  { value: 'hard', label: 'Hard', detail: '8 questions · stretch' },
];

function FeedbackResult({ data, onNew }) {
  const feedback = data.feedback || {};
  const [openQuestion, setOpenQuestion] = useState(null);
  const score = data.score ?? feedback.score ?? 0;

  return (
    <div className="space-y-4">
      <section className="card card-pad">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="shrink-0">
            <ScoreRing value={score} label="session" size={120} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">Mock interview feedback</h2>
              <span className="badge badge-slate">{data.difficulty}</span>
              <DemoBadge variant="slate" label="Estimate" />
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-400">{feedback.summary}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={onNew}>
                <RotateCcw className="h-3.5 w-3.5" /> New session
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card card-pad">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-300" /> Strengths
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-400">
            {(feedback.strengths || []).map((item) => <li key={item}>• {item}</li>)}
          </ul>
        </section>
        <section className="card card-pad">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Lightbulb className="h-4 w-4 text-amber-300" /> Improvements
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-400">
            {(feedback.improvements || []).map((item) => <li key={item}>• {item}</li>)}
          </ul>
        </section>
      </div>

      <section className="card card-pad">
        <h3 className="mb-3 text-sm font-semibold text-white">Question-by-question</h3>
        <div className="space-y-2">
          {(feedback.per_question || []).map((item, index) => {
            const open = openQuestion === item.question_id;
            return (
              <div key={item.question_id} className="rounded-xl border border-slate-800 bg-slate-950/30">
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-3 px-3.5 py-3 text-left"
                  onClick={() => setOpenQuestion(open ? null : item.question_id)}
                >
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Q{index + 1} · {item.type}
                      </span>
                      <StatusBadge status={item.answered === false ? 'missing' : undefined} />
                    </div>
                    <p className="text-xs font-medium text-slate-200">{item.question}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {item.answer_words} words · {item.score}/100
                    </p>
                  </div>
                  {open ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />}
                </button>
                {open && (
                  <div className="border-t border-slate-800 px-3.5 py-3">
                    {item.excerpt && (
                      <p className="mb-2 rounded-lg bg-slate-900/70 px-2.5 py-2 text-[11px] italic leading-relaxed text-slate-400">
                        “{item.excerpt}”
                      </p>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">Worked</p>
                        <ul className="space-y-1 text-[11px] text-slate-400">
                          {item.strengths.length ? item.strengths.map((s) => <li key={s}>• {s}</li>) : <li>No strong signals recorded.</li>}
                        </ul>
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-300/80">Improve</p>
                        <ul className="space-y-1 text-[11px] text-slate-400">
                          {item.improvements.length ? item.improvements.map((s) => <li key={s}>• {s}</li>) : <li>Keep the structure used here.</li>}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <InfoNote className="mt-3">{feedback.disclaimer || data.disclaimer}</InfoNote>
      </section>
    </div>
  );
}

export default function InterviewsPage() {
  const { profile } = useAuth();
  const [roles, setRoles] = useState([]);
  const [roleSlug, setRoleSlug] = useState(profile?.target_role || '');
  const [difficulty, setDifficulty] = useState('medium');
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    api
      .get('/careers/roles')
      .then((data) => {
        setRoles(data.roles || []);
        setRoleSlug((current) => current || data.roles?.[0]?.slug || '');
      })
      .catch(() => {});
  }, []);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const data = await api.get('/interviews');
      setHistory(data.items || []);
    } catch {
      /* non-critical */
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const start = async () => {
    if (!roleSlug) {
      setError('Choose a role to practise for.');
      return;
    }
    setStarting(true);
    setError('');
    setResult(null);
    setSession(null);
    try {
      const data = await api.post('/interviews/start', { role: roleSlug, difficulty });
      setSession(data);
      setAnswers({});
      setCurrent(0);
      setShowHint(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  const submit = async () => {
    if (!session) return;
    const unanswered = session.questions.filter((question) => !(answers[question.id] || '').trim()).length;
    if (
      unanswered > 0 &&
      !window.confirm(`${unanswered} question${unanswered === 1 ? ' is' : 's are'} unanswered. Submit anyway?`)
    ) {
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = session.questions.map((question) => ({
        question_id: question.id,
        answer: answers[question.id] || '',
      }));
      const data = await api.post(`/interviews/${session.id}/submit`, { answers: payload });
      setResult(data);
      await loadHistory();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const viewHistory = async (id) => {
    setError('');
    try {
      const data = await api.get(`/interviews/${id}`);
      setSession(null);
      setResult(null);
      if (data.status === 'completed' && data.feedback?.per_question) {
        setResult(data);
      } else {
        setError('This session was not completed, so there is no feedback yet.');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    }
  };

  const removeHistory = async (id) => {
    if (!window.confirm('Delete this practice session?')) return;
    setDeleting(id);
    try {
      await api.del(`/interviews/${id}`);
      if (result?.id === id) setResult(null);
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(null);
    }
  };

  const reset = () => {
    setSession(null);
    setResult(null);
    setAnswers({});
    setCurrent(0);
    setError('');
  };

  const question = session?.questions?.[current];
  const answeredCount = session
    ? session.questions.filter((item) => (answers[item.id] || '').trim()).length
    : 0;

  const newSession = () => {
    reset();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Mock Interview Prep"
        title="Practise the conversation"
        subtitle="Pick a role and difficulty, answer technical and behavioural questions, and get structured feedback saved to your history."
        badge={<DemoBadge />}
        actions={
          (session || result) && (
            <button type="button" className="btn btn-secondary" onClick={newSession}>
              <RotateCcw className="h-4 w-4" /> Start over
            </button>
          )
        }
      />

      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}

      {result ? (
        <>
          <FeedbackResult data={result} onNew={newSession} />
          <section className="card card-pad">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <History className="h-4 w-4 text-indigo-300" /> Practice history
              </h2>
              <button type="button" className="link text-xs" onClick={loadHistory}>Refresh</button>
            </div>
            {renderHistory()}
          </section>
        </>
      ) : session ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <section className="card card-pad">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300/80">
                  {session.role_title || roleSlug} · {session.difficulty}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Question {current + 1} of {session.questions.length} · {answeredCount} answered
                </p>
              </div>
              <span className="badge badge-slate">{question?.type}</span>
            </div>
            <ProgressBar value={((current + 1) / session.questions.length) * 100} className="mt-2" />

            <div className="mt-6">
              <h2 className="text-lg font-semibold leading-relaxed text-white">{question?.prompt}</h2>
              <p className="mt-1 text-xs text-slate-500">Focus: {question?.focus}</p>

              <button
                type="button"
                onClick={() => setShowHint((value) => !value)}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200"
              >
                <Lightbulb className="h-3.5 w-3.5" /> {showHint ? 'Hide hint' : 'Show hint'}
              </button>
              {showHint && (
                <p className="mt-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-100/80">
                  {question?.hint}
                </p>
              )}

              <label className="label mt-5" htmlFor="interview-answer">Your answer</label>
              <textarea
                id="interview-answer"
                className="textarea min-h-[220px] text-sm leading-relaxed"
                placeholder="Type your answer as you would say it. Aim for a clear structure and a concrete outcome."
                value={answers[question?.id] || ''}
                onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {(answers[question?.id] || '').trim().split(/\s+/).filter(Boolean).length} words
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setCurrent((value) => Math.max(0, value - 1))}
                disabled={current === 0}
              >
                <ArrowLeft className="h-4 w-4" /> Previous
              </button>
              {current < session.questions.length - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCurrent((value) => Math.min(session.questions.length - 1, value + 1))}
                >
                  Next question <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={submit} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Star className="h-4 w-4" />}
                  Submit for feedback
                </button>
              )}
            </div>
          </section>

          <aside className="space-y-4">
            <section className="card card-pad">
              <h2 className="text-sm font-semibold text-white">Structure reminder</h2>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-400">
                <li>• <span className="text-slate-200">Technical:</span> approach → why → trade-off → verification.</li>
                <li>• <span className="text-slate-200">Behavioural:</span> situation → task → action → result.</li>
                <li>• Use “I” for your actions and give the real outcome where you have one.</li>
                <li>• Keep answers roughly 1–2 minutes when spoken.</li>
              </ul>
            </section>
            <section className="card card-pad">
              <div className="mb-2 flex items-center gap-2">
                <DemoBadge />
                <h2 className="text-sm font-semibold text-white">Question navigator</h2>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {session.questions.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrent(index)}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                      index === current
                        ? 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200'
                        : (answers[item.id] || '').trim()
                          ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300'
                          : 'border-slate-800 bg-slate-950/30 text-slate-500'
                    }`}
                  >
                    Q{index + 1}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
                Feedback is a heuristic practice aid, not a real interview result.
              </p>
            </section>
            <button type="button" className="btn btn-secondary btn-sm w-full" onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Star className="h-3.5 w-3.5" />}
              Finish early & get feedback
            </button>
          </aside>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <section className="card card-pad">
              <div className="mb-4 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-indigo-300" />
                <h2 className="text-sm font-semibold text-white">Start a practice session</h2>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label" htmlFor="interview-role">Role</label>
                  <select
                    id="interview-role"
                    className="input"
                    value={roleSlug}
                    onChange={(event) => setRoleSlug(event.target.value)}
                  >
                    <option value="">Choose a role…</option>
                    {roles.map((role) => (
                      <option key={role.slug} value={role.slug}>{role.title} · {role.domain_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="label">Difficulty</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {DIFFICULTIES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setDifficulty(item.value)}
                        className={`rounded-xl border p-3 text-left transition ${
                          difficulty === item.value
                            ? 'border-indigo-400/60 bg-indigo-500/10'
                            : 'border-slate-800 bg-slate-950/30 hover:border-slate-700'
                        }`}
                      >
                        <p className={`text-xs font-semibold ${difficulty === item.value ? 'text-indigo-200' : 'text-slate-300'}`}>
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500">{item.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" className="btn btn-primary w-full" onClick={start} disabled={starting || !roleSlug}>
                  {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Start mock interview
                </button>
                <InfoNote>
                  Questions are generated from the curated role profile. Feedback is heuristic and saved to your
                  account. No audio or video is recorded.
                </InfoNote>
              </div>
            </section>

            <section className="card card-pad">
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-300" />
                <h2 className="text-sm font-semibold text-white">How feedback works</h2>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-400">
                <li>• Technical answers are assessed on focus, reasoning, trade-offs, and verification.</li>
                <li>• Behavioural answers are checked for STAR-style structure and a concrete result.</li>
                <li>• Specific, real details score better than generic claims.</li>
                <li>• You can retake the same role and difficulty to compare progress.</li>
              </ul>
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Practice tip</p>
                <p className="mt-1 text-xs text-slate-400">
                  Answer out loud once, then type the tightened version. The act of speaking exposes gaps that silent
                  writing hides.
                </p>
              </div>
            </section>
          </div>

          <section className="card card-pad">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <History className="h-4 w-4 text-indigo-300" /> Practice history
              </h2>
              {historyLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
            </div>
            {renderHistory()}
          </section>
        </>
      )}
    </div>
  );

  function renderHistory() {
    if (historyLoading) return <Loading label="Loading practice history…" />;
    if (!history.length) {
      return (
        <EmptyState
          icon={MessageSquare}
          title="No practice sessions yet"
          description="Start a mock interview to build feedback history and track improvement."
        />
      );
    }
    return (
      <div className="divide-y divide-slate-800">
        {history.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-200">
                {item.role_title}
                <span className="ml-2 text-xs font-normal text-slate-500">{item.difficulty}</span>
              </p>
              <p className="text-[11px] text-slate-600">
                {formatDateTime(item.created_at)} · {item.question_count} questions · {item.status}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`badge ${item.score >= 70 ? 'badge-emerald' : item.score >= 45 ? 'badge-amber' : 'badge-rose'}`}>
                {item.score}/100
              </span>
              {item.status === 'completed' ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => viewHistory(item.id)}>
                  View
                </button>
              ) : (
                <StatusBadge status="partial" />
              )}
              <button
                type="button"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                onClick={() => removeHistory(item.id)}
                disabled={deleting === item.id}
                aria-label="Delete practice session"
              >
                {deleting === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  }
}
