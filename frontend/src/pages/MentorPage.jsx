import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bug,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderKanban,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import ChatBox from '../components/ChatBox.jsx';
import {
  Alert,
  DemoBadge,
  EmptyState,
  InfoNote,
  Loading,
  PageHeader,
} from '../components/ui.jsx';
import { titleCase } from '../lib/format.js';
import { DEMO_MODE } from '../lib/mode.js';

const SUGGESTIONS = [
  'Give me a step-by-step build plan',
  'What features should I add?',
  'Help me debug a CORS error',
  'How do I present this project in interviews?',
];

export default function MentorPage() {
  const { user } = useAuth();
  const [domains, setDomains] = useState([]);
  const [career, setCareer] = useState('');
  const [level, setLevel] = useState('beginner');
  const [projects, setProjects] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [expandedSteps, setExpandedSteps] = useState(true);
  const [messages, setMessages] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/careers/domains')
      .then((data) => setDomains(data.domains || []))
      .catch(() => {});
    api
      .get('/ai/mentor/history')
      .then((data) => setMessages(data.items || []))
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, []);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ level });
      if (career) params.set('career', career);
      const data = await api.get(`/ai/mentor/projects?${params.toString()}`);
      setProjects(data.projects || []);
      setSelectedId((current) =>
        data.projects?.some((project) => project.id === current) ? current : data.projects?.[0]?.id || ''
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setProjectsLoading(false);
    }
  }, [career, level]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const selected = projects.find((project) => project.id === selectedId);

  const send = async (text) => {
    setError('');
    setBusy(true);
    const optimistic = { id: `local-${Date.now()}`, role: 'user', content: text };
    setMessages((current) => [...current, optimistic]);
    try {
      const data = await api.post('/ai/mentor', {
        message: text,
        career,
        level,
        project: selected?.title || '',
      });
      setMessages((current) => [
        ...current,
        { id: `assistant-${Date.now()}`, role: 'assistant', content: data.reply, demo: data.demo },
      ]);
    } catch (err) {
      setError(err.message);
      setMessages((current) => current.filter((message) => message.id !== optimistic.id));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!window.confirm('Clear mentor conversation history?')) return;
    try {
      const data = await api.get('/ai/mentor/history');
      if ((data.items || []).length) {
        // Mentor history is cleared by the same endpoint pattern as copilot.
        await api.del('/ai/mentor/history').catch(() => {});
      }
      setMessages([]);
    } catch {
      setMessages([]);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="AI Project Mentor"
        title="Build something that proves the skill"
        subtitle="Pick a career field and level for a project idea with a stack, feature list, step-by-step build plan, and debugging help."
        badge={<DemoBadge />}
        actions={
          <Link to="/app/roadmap" className="btn btn-secondary">
            Roadmap <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <section className="card card-pad">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className="label" htmlFor="mentor-career">Career field</label>
            <select id="mentor-career" className="input" value={career} onChange={(event) => setCareer(event.target.value)}>
              <option value="">Any field</option>
              {domains.map((domain) => (
                <option key={domain.id} value={domain.id}>{domain.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="mentor-level">Your level</label>
            <select id="mentor-level" className="input" value={level} onChange={(event) => setLevel(event.target.value)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" className="btn btn-primary w-full" onClick={loadProjects} disabled={projectsLoading}>
              {projectsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Suggest projects
            </button>
          </div>
        </div>
        <InfoNote className="mt-3">
          {DEMO_MODE
            ? 'Projects are curated demo ideas. Adapt scope, stack, and claims to what you can genuinely build.'
            : 'Projects are curated starting points. Adapt scope, stack, and claims to what you can genuinely build.'}
        </InfoNote>
      </section>

      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          {projectsLoading ? (
            <Loading label="Finding projects…" />
          ) : projects.length === 0 ? (
            <EmptyState icon={FolderKanban} title="No projects for that combination" description="Try another field or level." />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {projects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedId(project.id)}
                    className={`card p-4 text-left transition ${
                      selectedId === project.id
                        ? 'border-indigo-500/50 bg-slate-900 ring-1 ring-indigo-500/20'
                        : 'hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-indigo">{project.level}</span>
                      <Layers className="h-3.5 w-3.5 text-slate-600" />
                    </div>
                    <h2 className="mt-2 text-sm font-semibold text-slate-100">{project.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{project.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {project.stack.slice(0, 3).map((tech) => (
                        <span key={tech} className="chip text-[10px]">{tech}</span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>

              {selected && (
                <section className="card card-pad">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-white">{selected.title}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{selected.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selected.stack.map((tech) => (
                        <span key={tech} className="chip text-[10px]">{tech}</span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="label">Features to build</p>
                      <ul className="space-y-1 text-xs text-slate-300">
                        {selected.features.map((feature) => <li key={feature}>• {feature}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="label">Skills practised</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selected.skills.map((skill) => (
                          <span key={skill} className="chip text-[10px]">{skill}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between text-left"
                      onClick={() => setExpandedSteps((value) => !value)}
                    >
                      <p className="label mb-0">Step-by-step build plan</p>
                      {expandedSteps ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
                    </button>
                    {expandedSteps && (
                      <ol className="mt-2 space-y-2">
                        {selected.steps.map((step, index) => (
                          <li key={step} className="flex gap-2.5 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2 text-xs text-slate-300">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-bold text-indigo-200">
                              {index + 1}
                            </span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  {selected.resources_detail?.length > 0 && (
                    <div className="mt-4">
                      <p className="label">Resources</p>
                      <div className="space-y-1.5">
                        {selected.resources_detail.map((resource) => (
                          <a
                            key={resource.id}
                            href={resource.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2 text-xs text-slate-300 hover:border-indigo-500/40"
                          >
                            <span className="truncate">{resource.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <InfoNote className="mt-4">
                    Ask the mentor for debugging help, scope cuts, or how to present this project. Time estimates are
                    indicative.
                  </InfoNote>
                </section>
              )}
            </>
          )}
        </div>

        <div className="space-y-3">
          {historyLoading ? (
            <Loading label="Loading mentor history…" />
          ) : (
            <ChatBox
              messages={messages}
              onSend={send}
              busy={busy}
              suggestions={SUGGESTIONS}
              onClear={clear}
              placeholder={
                selected
                  ? `Ask about ${selected.title} — build plan, features, debugging…`
                  : 'Ask for project guidance or debugging help…'
              }
              emptyTitle="Build with a mentor"
              emptyDescription="Ask for a build plan, feature prioritisation, debugging steps, or how to tell the project story."
              note={
                DEMO_MODE
                  ? 'Project suggestions and mentor replies are estimates. Add AI_API_KEY for a live model.'
                  : 'Mentor replies are generated by your configured AI provider. Estimates are indicative — verify important facts.'
              }
              assistantLabel="Project Mentor"
            />
          )}
          <section className="card card-pad">
            <div className="mb-2 flex items-center gap-2">
              <Bug className="h-4 w-4 text-amber-300" />
              <h2 className="text-sm font-semibold text-white">Debugging prompts</h2>
            </div>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-500">
              <li>• “I get this error when calling my API — what should I check first?”</li>
              <li>• “My state resets on refresh. How should I persist it?”</li>
              <li>• “My query is slow on 100k rows. How do I diagnose it?”</li>
              <li>• “Help me scope this down so I can finish in two weekends.”</li>
            </ul>
          </section>
          <Link to="/app/resources" className="btn btn-secondary btn-sm w-full">
            Find learning resources <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
