import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Briefcase, Clock, FileText, Route, Sparkles, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import ChatBox from '../components/ChatBox.jsx';
import {
  Alert,
  DemoBadge,
  InfoNote,
  Loading,
  PageHeader,
} from '../components/ui.jsx';
import { titleCase } from '../lib/format.js';
import { DEMO_MODE } from '../lib/mode.js';

const SUGGESTIONS = [
  'What should I focus on first?',
  'How do I prepare for interviews?',
  'Review my internship strategy',
  'Explain the skill I most need',
];

export default function CopilotPage() {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiMode, setAiMode] = useState(DEMO_MODE ? 'demo' : 'live');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/ai/copilot/history').catch(() => ({ items: [] })),
      api.get('/health').catch(() => null),
    ])
      .then(([history, health]) => {
        if (!active) return;
        setMessages(history.items || []);
        if (health?.integrations?.ai) {
          const status = health.integrations.ai;
          setAiMode(status === 'configured' || status === 'live' ? 'live' : status === 'demo' ? 'demo' : 'unavailable');
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const send = async (text) => {
    setError('');
    setBusy(true);
    const optimistic = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: text,
      demo: false,
    };
    setMessages((current) => [...current, optimistic]);
    try {
      const data = await api.post('/ai/copilot', { message: text });
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          demo: data.demo,
        },
      ]);
      if (data.provider === 'demo') setAiMode('demo');
      if (data.provider === 'live') setAiMode('live');
    } catch (err) {
      setError(err.message);
      setMessages((current) => current.filter((message) => message.id !== optimistic.id));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!window.confirm('Clear this conversation? The history cannot be recovered.')) return;
    try {
      await api.del('/ai/copilot/history');
      setMessages([]);
    } catch (err) {
      setError(err.message);
    }
  };

  const skills = profile?.skills || [];
  const interests = profile?.interests || [];

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="AI Career Copilot"
        title="Talk through your next move"
        subtitle="A context-aware assistant for career questions, learning choices, skill explanations, roadmap advice, and internship preparation."
        badge={
          <span
            className={`badge ${
              aiMode === 'live' ? 'badge-emerald' : aiMode === 'demo' ? 'badge-amber' : 'badge-rose'
            }`}
          >
            {aiMode === 'live' ? 'Live AI' : aiMode === 'demo' ? 'Demo mode' : 'AI not configured'}
          </span>
        }
      />

      {loading ? (
        <Loading label="Loading conversation…" />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="space-y-3">
            {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}
            <ChatBox
              messages={messages}
              onSend={send}
              busy={busy}
              suggestions={SUGGESTIONS}
              onClear={clear}
              placeholder="Ask about skills, roadmaps, interviews, internships…"
              emptyTitle={`Hi ${user?.full_name?.split(' ')[0] || 'there'} — what are you deciding?`}
              emptyDescription="Ask about your next skill, how to compare roles, resume feedback, or internship prep. Responses use your saved profile context."
              note={
                aiMode === 'live'
                  ? 'Live AI is configured. Responses can still be wrong — verify important facts.'
                  : aiMode === 'demo'
                    ? 'Demo mode: structured guidance is generated locally. Add AI_API_KEY in backend/.env for a live model.'
                    : 'AI is not configured on the server. Copilot requests will return a configuration error.'
              }
            />
          </div>

          <aside className="space-y-4">
            <section className="card card-pad">
              <div className="mb-3 flex items-center gap-2">
                <Target className="h-4 w-4 text-indigo-300" />
                <h2 className="text-sm font-semibold text-white">Your context</h2>
              </div>
              <dl className="space-y-3 text-xs">
                <div>
                  <dt className="text-slate-500">Target role</dt>
                  <dd className="mt-0.5 font-medium text-slate-200">
                    {user?.target_role ? titleCase(user.target_role) : 'Not set'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Skills recorded</dt>
                  <dd className="mt-0.5 text-slate-200">{skills.length ? `${skills.length} skills` : 'None yet'}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Weekly study hours</dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-slate-500" /> {profile?.weekly_hours || 8} hrs
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Interests</dt>
                  <dd className="mt-1 flex flex-wrap gap-1">
                    {interests.length ? (
                      interests.map((interest) => (
                        <span key={interest} className="chip text-[10px] capitalize">{interest}</span>
                      ))
                    ) : (
                      <span className="text-slate-500">Not set</span>
                    )}
                  </dd>
                </div>
              </dl>
              <Link to="/app/profile" className="btn btn-secondary btn-sm mt-4 w-full">
                Update profile <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>

            <section className="card card-pad">
              <div className="mb-2 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-300" />
                <h2 className="text-sm font-semibold text-white">Good questions</h2>
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-400">
                <li className="flex gap-2"><Bot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" /> “Compare data analyst and product analyst for my background.”</li>
                <li className="flex gap-2"><Route className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" /> “Here is my weekly schedule — help me plan the next two weeks.”</li>
                <li className="flex gap-2"><FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" /> “What should I change before applying to this role?”</li>
                <li className="flex gap-2"><Briefcase className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" /> “How do I explain a gap or a career switch?”</li>
              </ul>
              <InfoNote className="mt-3">
                The copilot does not see files you have not shared and never invents experience for you.
              </InfoNote>
            </section>

            <section className="card card-pad">
              <div className="flex items-center gap-2">
                <DemoBadge />
                <span className="text-xs font-semibold text-slate-200">Context sources</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                Name, target role, starting point, saved skills, interests, and weekly hours. Conversation history is
                stored per account and can be cleared here or by downloading your data from the profile page.
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
