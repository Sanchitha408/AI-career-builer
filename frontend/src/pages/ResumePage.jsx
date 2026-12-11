import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  ScanSearch,
  Trash2,
  Upload,
  XCircle,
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

const ACCEPTED = '.pdf,.docx,.txt,.md';
const MAX_BYTES = 5 * 1024 * 1024;

export default function ResumePage() {
  const { profile } = useAuth();
  const [roles, setRoles] = useState([]);
  const [mode, setMode] = useState('upload');
  const [file, setFile] = useState(null);
  const [text, setText] = useState(profile?.resume_text || '');
  const [targetRole, setTargetRole] = useState(profile?.target_role || '');
  const [jobDescription, setJobDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const resultRef = useRef(null);

  useEffect(() => {
    api
      .get('/careers/roles')
      .then((data) => setRoles(data.roles || []))
      .catch(() => {});
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await api.get('/resume');
      setHistory(data.items || []);
    } catch {
      /* history is non-critical */
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const onFileChange = (event) => {
    const selected = event.target.files?.[0] || null;
    setError('');
    if (!selected) {
      setFile(null);
      return;
    }
    const lower = selected.name.toLowerCase();
    if (!ACCEPTED.split(',').some((extension) => lower.endsWith(extension))) {
      setError('Unsupported file type. Upload a PDF, DOCX, TXT, or paste your resume text.');
      event.target.value = '';
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError('File is too large. Maximum size is 5 MB.');
      event.target.value = '';
      return;
    }
    setFile(selected);
  };

  const analyze = async (event) => {
    event.preventDefault();
    setError('');
    if (mode === 'upload' && !file) {
      setError('Choose a PDF, DOCX, or text file to upload.');
      return;
    }
    if (mode === 'paste' && text.trim().length < 40) {
      setError('Paste at least a few lines of your resume so it can be analysed.');
      return;
    }
    if (!targetRole) {
      setError('Choose a target role so keyword coverage can be assessed.');
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      if (mode === 'upload' && file) form.append('file', file);
      if (text.trim()) form.append('text', text);
      form.append('target_role', targetRole);
      form.append('job_description', jobDescription);
      const data = await api.upload('/resume/analyze', form);
      setResult(data);
      await loadHistory();
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async (id) => {
    setError('');
    try {
      const data = await api.get(`/resume/${id}`);
      setResult(data);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (err) {
      setError(err.message);
    }
  };

  const exportReport = async () => {
    if (!result) return;
    try {
      await api.download(`/resume/${result.id}/export`, `skillbridge-resume-report-${result.id}.txt`);
    } catch (err) {
      setError(err.message);
    }
  };

  const removeAnalysis = async () => {
    if (!result || !window.confirm('Delete this resume analysis? The uploaded file is not stored, but the report will be removed.')) return;
    setDeleting(true);
    try {
      await api.del(`/resume/${result.id}`);
      setResult(null);
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const analysis = result?.analysis;
  const scores = analysis?.scores;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="AI Resume Analyzer"
        title="Make your evidence easier to see"
        subtitle="Upload or paste your resume, choose a target role, and review structure, keyword coverage, readability, warnings, and truthful edit suggestions."
        badge={<DemoBadge />}
      />

      <Alert type="warning">
        <strong>Truthfulness matters.</strong> Scores are heuristic estimates and never hiring predictions. Suggestions
        only highlight clarity gaps — never invent or add qualifications, skills, employers, or achievements you do not
        have.
      </Alert>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <form onSubmit={analyze} className="card card-pad space-y-4">
          <div className="flex rounded-lg border border-slate-800 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition ${mode === 'upload' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Upload file
            </button>
            <button
              type="button"
              onClick={() => setMode('paste')}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition ${mode === 'paste' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Paste text
            </button>
          </div>

          {mode === 'upload' ? (
            <div>
              <label className="label" htmlFor="resume-file">Resume file</label>
              <label
                htmlFor="resume-file"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 px-4 py-8 text-center transition hover:border-indigo-500/50 hover:bg-slate-900/40"
              >
                <Upload className="h-5 w-5 text-indigo-300" />
                <span className="text-sm font-medium text-slate-200">
                  {file ? file.name : 'Choose a PDF, DOCX, TXT, or MD file'}
                </span>
                <span className="text-[11px] text-slate-500">
                  {file ? `${(file.size / 1024).toFixed(1)} KB selected` : 'Maximum 5 MB · parsed locally on your backend'}
                </span>
                <input
                  id="resume-file"
                  type="file"
                  accept={ACCEPTED}
                  className="sr-only"
                  onChange={onFileChange}
                />
              </label>
              <div className="mt-2">
                <label className="label" htmlFor="resume-text-companion">Optional: paste text (used if the file cannot be parsed)</label>
                <textarea
                  id="resume-text-companion"
                  className="textarea min-h-[80px] text-xs"
                  placeholder="Paste resume text here as a fallback or to improve parsing."
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="resume-text">Resume text</label>
              <textarea
                id="resume-text"
                className="textarea min-h-[220px] font-mono text-xs"
                placeholder="Paste your full resume text here…"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <p className="mt-1 text-[11px] text-slate-500">{text.trim().split(/\s+/).filter(Boolean).length} words</p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="resume-target">Target role</label>
              <select
                id="resume-target"
                className="input"
                value={targetRole}
                onChange={(event) => setTargetRole(event.target.value)}
              >
                <option value="">Choose a role…</option>
                {roles.map((role) => (
                  <option key={role.slug} value={role.slug}>{role.title}</option>
                ))}
              </select>
            </div>
            <div className="sm:row-span-2">
              <label className="label" htmlFor="resume-jd">Job description (optional)</label>
              <textarea
                id="resume-jd"
                className="textarea min-h-[108px] text-xs"
                placeholder="Paste a job description to surface role-specific keywords."
                value={jobDescription}
                onChange={(event) => setJobDescription(event.target.value)}
              />
            </div>
          </div>

          {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}

          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
              Analyze resume
            </button>
            <span className="text-[11px] text-slate-500">Analysis is saved to your account.</span>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="card card-pad">
            <div className="mb-2 flex items-center gap-2">
              <FileText className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-white">What is checked</h2>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-400">
              <li>• <span className="text-slate-200">Keywords</span> compared with the target role and optional job description.</li>
              <li>• <span className="text-slate-200">Structure</span>: contact details, experience, education, skills, projects, summary, bullets.</li>
              <li>• <span className="text-slate-200">Readability</span> using a Flesch-style estimate and sentence length.</li>
              <li>• <span className="text-slate-200">Impact signals</span>: action verbs, bullet usage, and numbers you actually included.</li>
              <li>• <span className="text-slate-200">Parsing warnings</span> for scanned PDFs, layout loss, and short text.</li>
            </ul>
          </section>
          <section className="card card-pad">
            <div className="flex items-center gap-2">
              <DemoBadge />
              <h2 className="text-sm font-semibold text-white">Privacy & honest use</h2>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Uploaded files are read for analysis and not stored as files. The report is private to your account and can
              be deleted. Do not add skills or outcomes you cannot evidence — you may be asked about them in interviews.
            </p>
          </section>
        </aside>
      </div>

      {result && analysis && (
        <div ref={resultRef} className="space-y-4">
          <section className="card card-pad">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-white">Resume report</h2>
                  <DemoBadge variant="slate" label="Heuristic" />
                  {result.filename && <span className="badge badge-slate">{result.filename}</span>}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Target: {analysis.target_role || 'not specified'} · {formatDateTime(result.created_at)}
                  {analysis.keywords.job_description_used && ' · job description included'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={exportReport}>
                  <Download className="h-3.5 w-3.5" /> Export report
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={removeAnalysis} disabled={deleting}>
                  {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Delete
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-5 lg:grid-cols-[auto_1fr]">
              <div className="flex flex-col items-center gap-2">
                <ScoreRing value={scores.overall} label="overall" size={132} />
                <span className="text-[10px] text-slate-500">estimate, not a hiring score</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Keyword coverage', scores.keywords, 'bg-indigo-400'],
                  ['Structure', scores.structure, 'bg-cyan-400'],
                  ['Readability', scores.readability, 'bg-emerald-400'],
                  ['Impact signals', scores.impact, 'bg-amber-400'],
                ].map(([label, score, color]) => (
                  <div key={label}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300">{label}</span>
                      <span className="text-slate-500">{score}/100</span>
                    </div>
                    <ProgressBar value={score} barClassName={color} />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Words</p>
                <p className="mt-1 text-lg font-bold text-white">{analysis.stats.words}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Bullets</p>
                <p className="mt-1 text-lg font-bold text-white">{analysis.stats.bullets}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Flesch ease</p>
                <p className="mt-1 text-lg font-bold text-white">{analysis.readability.flesch_ease}</p>
                <p className="text-[10px] text-slate-500">{analysis.readability.label}</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Avg sentence</p>
                <p className="mt-1 text-lg font-bold text-white">{analysis.readability.avg_sentence_words}</p>
                <p className="text-[10px] text-slate-500">words</p>
              </div>
            </div>
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="card card-pad">
              <h2 className="text-sm font-semibold text-white">Keyword coverage</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Matched {analysis.keywords.matched.length} of {analysis.keywords.target.length} target keywords.
              </p>
              <p className="label mt-3">Matched</p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.keywords.matched.length ? (
                  analysis.keywords.matched.map((keyword) => (
                    <span key={keyword} className="chip border-emerald-500/30 text-[10px] text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> {keyword}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">None found.</span>
                )}
              </div>
              <p className="label mt-3">Not found</p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.keywords.missing.length ? (
                  analysis.keywords.missing.map((keyword) => (
                    <span key={keyword} className="chip border-rose-500/30 text-[10px] text-rose-200">
                      <XCircle className="h-3 w-3" /> {keyword}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-emerald-300">All target keywords were found.</span>
                )}
              </div>
              <InfoNote className="mt-3">
                Only mention a missing keyword if it is genuinely part of your experience. Keyword stuffing is easy to
                detect in interviews.
              </InfoNote>
            </section>

            <section className="card card-pad">
              <h2 className="text-sm font-semibold text-white">Structure & readability</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {['Experience', 'Education', 'Skills', 'Projects', 'Summary'].map((section) => {
                  const found = analysis.sections.found.includes(section);
                  return (
                    <div
                      key={section}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                        found ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200' : 'border-slate-800 bg-slate-950/30 text-slate-500'
                      }`}
                    >
                      <span>{section}</span>
                      {found ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span className="text-[10px]">not detected</span>}
                    </div>
                  );
                })}
                <div
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                    analysis.sections.contact_found
                      ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200'
                      : 'border-rose-500/20 bg-rose-500/5 text-rose-200'
                  }`}
                >
                  <span>Contact details</span>
                  {analysis.sections.contact_found ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">Reading ease</span>
                  <span className="text-slate-500">{analysis.readability.grade_level}</span>
                </div>
                <ProgressBar value={analysis.readability.flesch_ease} className="mt-2" barClassName="bg-emerald-400" />
                <p className="mt-2 text-[11px] text-slate-500">
                  Average sentence: {analysis.readability.avg_sentence_words} words. Aim for clear, specific bullets over
                  long paragraphs.
                </p>
              </div>
            </section>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="card card-pad">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <AlertTriangle className="h-4 w-4 text-amber-300" /> Warnings
              </h2>
              {analysis.warnings.length ? (
                <ul className="mt-3 space-y-2">
                  {analysis.warnings.map((warning) => (
                    <li key={warning} className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-100/90">
                      {warning}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">No parsing or structural warnings.</p>
              )}
            </section>

            <section className="card card-pad">
              <h2 className="text-sm font-semibold text-white">Truthful edit suggestions</h2>
              <ol className="mt-3 space-y-2.5">
                {analysis.suggestions.map((suggestion, index) => (
                  <li key={suggestion} className="flex gap-2.5 text-xs leading-relaxed text-slate-300">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-bold text-indigo-200">
                      {index + 1}
                    </span>
                    {suggestion}
                  </li>
                ))}
              </ol>
              <Alert type="warning" className="mt-4">{analysis.disclaimer}</Alert>
            </section>
          </div>
        </div>
      )}

      <section className="card card-pad">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Previous analyses</h2>
          {historyLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
        </div>
        {!historyLoading && history.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No resume analyses yet"
            description="Run your first analysis to see scores, warnings, and suggestions saved to your account."
          />
        ) : (
          <div className="divide-y divide-slate-800">
            {history.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-200">
                    {item.filename || 'Pasted resume'}
                    <span className="ml-2 text-xs font-normal text-slate-500">{item.target_role}</span>
                  </p>
                  <p className="text-[11px] text-slate-600">{formatDateTime(item.created_at)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="badge badge-indigo">Overall {item.scores?.overall ?? '—'}</span>
                  {item.warnings_count > 0 && (
                    <span className="badge badge-amber">{item.warnings_count} warnings</span>
                  )}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => openHistory(item.id)}>
                    View
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
