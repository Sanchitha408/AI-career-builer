import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  Compass,
  Menu,
  MessageSquare,
  Network,
  Plus,
  Route,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark } from '../components/ui.jsx';

const NAV_LINKS = [
  { n: '01', label: 'About', href: '#about' },
  { n: '02', label: 'Platform', href: '#platform' },
  { n: '03', label: 'How It Works', href: '#how-it-works' },
  { n: '04', label: 'Start', href: '#start' },
];

const PILLARS = [
  {
    n: '01',
    title: 'Map Your Gap',
    text: 'Compare your current skills against target roles with prerequisites, missing skills, and realistic weekly study-hour estimates.',
  },
  {
    n: '02',
    title: 'Build With Structure',
    text: 'Follow personalized learning roadmaps, curated resources, and guided project mentoring instead of random tutorials.',
  },
  {
    n: '03',
    title: 'Prepare For Real Roles',
    text: 'Analyze your resume and practice with live AI mock interviews tailored to your target role.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Create your account',
    text: 'Verify your email with secure OTP registration.',
  },
  {
    n: '02',
    title: 'Set your direction',
    text: 'Take the career assessment and set your target role and weekly hours.',
  },
  {
    n: '03',
    title: 'Build your path',
    text: 'Follow your personalized roadmap, simulator routes, and project milestones.',
  },
  {
    n: '04',
    title: 'Get interview-ready',
    text: 'Practice with live AI mock interviews and refine your resume.',
  },
];

function GraphPreview() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">Career graph</span>
        <span className="chip px-2.5 py-0.5 text-[10px] uppercase tracking-wider">Target role</span>
      </div>
      <div className="flex justify-center">
        <div className="rounded-xl border border-line-strong bg-surface-2/70 px-5 py-3 text-sm font-medium text-ink">
          Data Analyst
        </div>
      </div>
      <div className="relative mx-auto h-8 w-px bg-gradient-to-b from-line-strong to-line" />
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { skill: 'SQL', have: true },
          { skill: 'Spreadsheets', have: true },
          { skill: 'Python', have: false },
          { skill: 'Statistics', have: false },
        ].map((item) => (
          <div
            key={item.skill}
            className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface/60 px-3 py-2 text-xs text-slate-200"
          >
            <span>{item.skill}</span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${item.have ? 'bg-accent-400' : 'bg-slate-600'}`}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 border-t border-line/70 pt-4 text-[11px] text-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-400" /> Skill you have
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-600" /> Skill to learn
        </span>
      </div>
    </div>
  );
}

function SimulatorPreview() {
  const routes = [
    { name: 'Fast-track', note: 'Most hours per week, shortest path', active: false },
    { name: 'Balanced', note: 'Steady weekly pace with review time', active: true },
    { name: 'Project-first', note: 'Learn through portfolio projects', active: false },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">Simulator</span>
        <span className="text-xs text-subtle">Weekly study hours</span>
      </div>
      <div className="rounded-xl border border-line bg-surface/60 p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-2xl font-semibold tracking-tight text-ink">12</span>
          <span className="text-xs text-subtle">hrs / week</span>
        </div>
        <div className="mt-3 h-1.5 w-full rounded-full bg-surface-2">
          <div className="h-1.5 w-3/5 rounded-full bg-accent-400" />
        </div>
      </div>
      <div className="space-y-2">
        {routes.map((route) => (
          <div
            key={route.name}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
              route.active ? 'border-accent-400/50 bg-accent-500/10' : 'border-line bg-surface/40'
            }`}
          >
            <div>
              <p className="text-sm font-medium text-ink">{route.name}</p>
              <p className="text-xs text-subtle">{route.note}</p>
            </div>
            {route.active && <span className="badge badge-indigo">Selected</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function RoadmapPreview() {
  const milestones = [
    { title: 'Foundations', done: true },
    { title: 'Core skills', done: true },
    { title: 'Portfolio project', done: false },
    { title: 'Interview prep', done: false },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">Roadmap</span>
        <span className="text-xs text-subtle">Progress</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-surface-2">
        <div className="h-1.5 w-1/2 rounded-full bg-accent-400" />
      </div>
      <ul className="space-y-2">
        {milestones.map((m) => (
          <li
            key={m.title}
            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface/40 px-4 py-3 text-sm"
          >
            <span className={m.done ? 'text-subtle line-through' : 'text-ink'}>{m.title}</span>
            <span
              className={`grid h-5 w-5 place-items-center rounded-full border ${
                m.done
                  ? 'border-accent-400/60 bg-accent-500/20 text-accent-200'
                  : 'border-line-strong text-transparent'
              }`}
            >
              <Check className="h-3 w-3" />
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 border-t border-line/70 pt-4">
        {['Curated resources', 'Projects', 'Weekly checkpoints'].map((tag) => (
          <span key={tag} className="chip px-2.5 py-1 text-[11px]">
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

function CopilotPreview() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">Career copilot</span>
        <Bot className="h-4 w-4 text-accent-300" />
      </div>
      <div className="space-y-3">
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md border border-line bg-surface-2/70 px-4 py-2.5 text-sm text-ink/90">
          I want to move into data analytics. What should I focus on next?
        </div>
        <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-accent-400/30 bg-accent-500/10 px-4 py-2.5 text-sm leading-relaxed text-accent-100">
          Start with SQL and spreadsheets. Add one dashboard project, then practice interview questions for analyst
          roles.
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface/60 px-4 py-3 text-sm text-subtle">
        <span className="flex-1">Ask your career copilot…</span>
        <Send className="h-4 w-4 text-muted" />
      </div>
    </div>
  );
}

function MentorPreview() {
  const phases = [
    { title: 'Scope the project', done: true },
    { title: 'Build the core features', done: true },
    { title: 'Review and polish', done: false },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">Project mentor</span>
        <span className="chip px-2.5 py-0.5 text-[10px] uppercase tracking-wider">Portfolio project</span>
      </div>
      <div className="rounded-xl border border-line bg-surface/60 px-4 py-3">
        <p className="text-sm font-medium text-ink">Build a sales dashboard</p>
        <p className="mt-1 text-xs text-subtle">Guided phases with structured feedback at each step.</p>
      </div>
      <div className="space-y-2">
        {phases.map((phase) => (
          <div key={phase.title} className="flex items-center gap-3 text-sm">
            <span
              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                phase.done
                  ? 'border-accent-400/60 bg-accent-500/20 text-accent-200'
                  : 'border-line-strong text-subtle'
              }`}
            >
              {phase.done ? <Check className="h-3 w-3" /> : <span className="h-1 w-1 rounded-full bg-current" />}
            </span>
            <span className={phase.done ? 'text-subtle' : 'text-ink'}>{phase.title}</span>
          </div>
        ))}
      </div>
      <div className="border-t border-line/70 pt-4">
        <p className="text-[11px] uppercase tracking-[0.18em] text-subtle">Mentor feedback</p>
        <ul className="mt-2 space-y-1.5 text-xs text-muted">
          <li>• Define the goal and success metric first.</li>
          <li>• Add a short README to explain your choices.</li>
        </ul>
      </div>
    </div>
  );
}

function InterviewPreview() {
  const checks = [
    { label: 'Structure', width: 'w-4/5' },
    { label: 'Impact wording', width: 'w-3/5' },
    { label: 'Role keywords', width: 'w-2/3' },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-subtle">Resume & interviews</span>
        <Sparkles className="h-4 w-4 text-accent-300" />
      </div>
      <div className="rounded-xl border border-line bg-surface/60 p-4">
        <p className="text-xs font-medium text-muted">Resume analysis</p>
        <div className="mt-3 space-y-2.5">
          {checks.map((c) => (
            <div key={c.label}>
              <div className="mb-1 flex justify-between text-[11px] text-subtle">
                <span>{c.label}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-2">
                <div className={`h-1.5 rounded-full bg-accent-400/80 ${c.width}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-accent-400/25 bg-accent-500/[0.08] p-4">
        <p className="text-[11px] uppercase tracking-[0.18em] text-accent-200/80">Live mock interview</p>
        <p className="mt-2 text-sm text-ink/90">“Tell me about a project and the decisions you made.”</p>
        <div className="mt-3 flex items-center gap-2 text-xs text-subtle">
          <MessageSquare className="h-3.5 w-3.5 text-accent-300" />
          One question at a time, with feedback after each answer.
        </div>
      </div>
    </div>
  );
}

const MODULES = [
  {
    n: '01',
    title: 'Career Explorer & Graph',
    text: 'Browse roles and visualize how skills connect across career tracks.',
    preview: GraphPreview,
  },
  {
    n: '02',
    title: 'Simulator & Skill Gap',
    text: 'Adjust weekly study hours and compare fast-track, balanced, and project-first routes.',
    preview: SimulatorPreview,
  },
  {
    n: '03',
    title: 'Learning Roadmap & Resource Hub',
    text: 'Track progress milestone by milestone with curated resources.',
    preview: RoadmapPreview,
  },
  {
    n: '04',
    title: 'AI Career Copilot',
    text: 'Get real-time career guidance and answers whenever you get stuck.',
    preview: CopilotPreview,
  },
  {
    n: '05',
    title: 'AI Project Mentor',
    text: 'Turn knowledge into portfolio-ready projects with structured feedback.',
    preview: MentorPreview,
  },
  {
    n: '06',
    title: 'Resume Analyzer & Mock Interviews',
    text: 'Run live AI-powered interview sessions and improve your resume before applying.',
    preview: InterviewPreview,
  },
];

function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

function SectionLabel({ n, title }) {
  return (
    <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-muted">
      <span className="font-mono text-accent-300">{n} /</span>
      <span>{title}</span>
    </div>
  );
}

export default function LandingPage() {
  const { user, initializing } = useAuth();
  const [activeModule, setActiveModule] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { hash } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Deep links such as /#platform: scroll once the sections have mounted.
  useEffect(() => {
    if (!hash) return undefined;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(hash.slice(1));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  const dashboardPath = user?.onboarding_complete ? '/app/dashboard' : '/onboarding';
  const signedIn = !initializing && Boolean(user);
  const ActivePreview = MODULES[activeModule].preview;
  const previewCard = (
    <div className="overflow-hidden rounded-2xl border border-line bg-modal shadow-2xl shadow-black/30">
      <div className="flex items-center justify-between border-b border-line bg-surface/60 px-5 py-3.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-slate-600" />
          <span className="h-2 w-2 rounded-full bg-slate-600" />
          <span className="h-2 w-2 rounded-full bg-slate-600" />
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-subtle">Workspace preview</span>
        <span className="flex items-center gap-1.5 text-[10px] text-subtle">
          <Compass className="h-3 w-3 text-accent-300" />
          {MODULES[activeModule].n} / 06
        </span>
      </div>
      <div className="p-5 sm:p-6">
        <div key={activeModule} className="animate-fade-in">
          <p className="mb-5 text-sm font-medium text-ink">{MODULES[activeModule].title}</p>
          <ActivePreview />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink antialiased">
      {/* Subtle page backdrop, same glow as the workspace */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(900px 520px at 82% -8%, rgb(var(--accent-500) / 0.16), transparent 60%), radial-gradient(700px 420px at -5% 22%, rgb(var(--brand-to) / 0.06), transparent 60%)',
        }}
      />

      {/* Navbar */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
          scrolled ? 'border-b border-line bg-canvas/80 backdrop-blur-xl' : 'border-b border-transparent'
        }`}
      >
        <nav className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="SkillBridge AI home" className="shrink-0">
            <BrandMark size="md" logoClassName="h-12 w-auto md:h-14" />
          </Link>

          <div className="hidden items-center gap-8 lg:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.n}
                href={link.href}
                className="group flex items-baseline gap-1.5 text-xs font-medium tracking-wide text-muted transition hover:text-ink"
              >
                <span className="font-mono text-[10px] text-subtle transition group-hover:text-accent-300">
                  {link.n}
                </span>
                {link.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            {signedIn ? (
              <Link to={dashboardPath} className="btn btn-primary btn-sm">
                Go to Dashboard
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link to="/auth" className="btn btn-ghost btn-sm">
                  Sign In
                </Link>
                <Link to="/auth?mode=register" className="btn btn-primary btn-sm">
                  Get Started
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-surface/70 text-slate-300 transition hover:border-line-strong hover:text-ink md:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </nav>

        {menuOpen && (
          <div className="border-t border-line bg-canvas/95 px-5 pb-6 pt-4 backdrop-blur-xl md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.n}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-baseline gap-2 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-surface-2/70 hover:text-ink"
                >
                  <span className="font-mono text-[10px] text-subtle">{link.n}</span>
                  {link.label}
                </a>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
              {signedIn ? (
                <Link to={dashboardPath} className="btn btn-primary w-full">
                  Go to Dashboard
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <>
                  <Link to="/auth" className="btn btn-secondary w-full">
                    Sign In
                  </Link>
                  <Link to="/auth?mode=register" className="btn btn-primary w-full">
                    Get Started
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section className="relative mx-auto flex min-h-[100svh] w-full max-w-7xl flex-col justify-between px-5 pb-10 pt-32 sm:px-8 sm:pt-36">
          <div className="grid flex-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface/60 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-muted backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-300" />
              </span>
              AI-Powered Career Engineering Platform
            </div>

            <h1 className="mt-8 text-[clamp(3rem,8.5vw,7rem)] font-bold leading-[0.92] tracking-[-0.045em] text-ink">
              Discover.
              <br />
              Build.
              <br />
              <span className="text-accent-300">Grow.</span>
            </h1>

            <p className="mt-8 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Turn your current skills into a clear career path with AI-powered roadmaps, skill-gap simulations, resume
              analysis, and live mock interviews.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
              <span>• Career Graph</span>
              <span>• AI Copilot</span>
              <span>• Mock Interviews</span>
            </div>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
              {signedIn ? (
                <Link to={dashboardPath} className="btn btn-primary btn-lg group">
                  Go to Dashboard
                  <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              ) : (
                <>
                  <Link to="/auth?mode=register" className="btn btn-primary btn-lg group">
                    Create Free Account
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </Link>
                  <Link to="/auth" className="btn btn-secondary btn-lg">
                    Sign In
                  </Link>
                </>
              )}
            </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative mx-auto flex w-full max-w-lg items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-72 w-72 rounded-full bg-accent-500/25 blur-3xl sm:h-96 sm:w-96"
                />
                <img
                  src="/logo.png"
                  alt="SkillBridge AI"
                  className="relative mx-auto h-auto w-72 rounded-2xl object-contain drop-shadow-[0_0_60px_rgba(99,102,241,0.35)] sm:w-80 lg:w-[420px]"
                />
              </div>
            </div>
          </div>

          <a
            href="#about"
            className="mt-16 inline-flex w-fit items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-muted transition hover:text-ink"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface/50">
              <ArrowDown className="h-3.5 w-3.5 animate-bounce text-accent-300" />
            </span>
            Scroll to explore
          </a>
        </section>

        {/* 01 / The Platform */}
        <section id="about" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <Reveal>
              <SectionLabel n="01" title="The Platform" />
              <div className="mt-8 grid gap-10 lg:grid-cols-12">
                <h2 className="text-4xl font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-5xl lg:col-span-7 lg:text-6xl">
                  A career workspace built around clarity.
                </h2>
                <div className="space-y-4 text-base leading-relaxed text-muted lg:col-span-5 lg:pt-2">
                  <p>
                    SkillBridge AI is an all-in-one production platform that replaces guesswork with structured
                    learning paths, interactive career simulations, and real AI feedback.
                  </p>
                  <p>
                    Every part of the workspace works from your profile, so your target role, gaps, roadmap, and
                    preparation stay connected in one place.
                  </p>
                </div>
              </div>
            </Reveal>

            <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
              {PILLARS.map((pillar, index) => (
                <Reveal key={pillar.n} delay={index * 80} className="h-full">
                  <article className="flex h-full flex-col bg-surface/80 p-7 sm:p-8">
                    <span className="font-mono text-xs tracking-[0.2em] text-accent-300">{pillar.n}</span>
                    <h3 className="mt-8 text-xl font-semibold tracking-tight text-ink">
                      {pillar.n}. {pillar.title}
                    </h3>
                    <p className="mt-4 text-sm leading-relaxed text-muted">{pillar.text}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 02 / Inside SkillBridge AI */}
        <section id="platform" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <Reveal>
              <SectionLabel n="02" title="Inside SkillBridge AI" />
              <h2 className="mt-8 max-w-3xl text-4xl font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl">
                Everything you need, in one workspace.
              </h2>
            </Reveal>

            <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                <div className="border-t border-line">
                  {MODULES.map((module, index) => {
                    const active = activeModule === index;
                    return (
                      <div key={module.n} className="border-b border-line">
                        <button
                          type="button"
                          onClick={() => setActiveModule(index)}
                          aria-expanded={active}
                          className="group flex w-full items-start gap-5 py-6 text-left sm:gap-8"
                        >
                          <span
                            className={`mt-1 font-mono text-xs tracking-[0.2em] transition ${
                              active ? 'text-accent-300' : 'text-subtle'
                            }`}
                          >
                            {module.n}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-lg font-medium tracking-tight transition sm:text-2xl ${
                                active ? 'text-ink' : 'text-muted group-hover:text-ink'
                              }`}
                            >
                              {module.title}
                            </span>
                            <span
                              className={`grid transition-all duration-300 ease-out ${
                                active ? 'mt-2 grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                              }`}
                            >
                              <span className="overflow-hidden text-sm leading-relaxed text-muted">
                                {module.text}
                              </span>
                            </span>
                          </span>
                          <span
                            className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full border transition ${
                              active
                                ? 'rotate-45 border-accent-400/50 bg-accent-500/15 text-accent-200'
                                : 'border-line bg-surface/60 text-muted group-hover:border-line-strong group-hover:text-ink'
                            }`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </button>
                        {active && <div className="pb-6 lg:hidden">{previewCard}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="hidden lg:col-span-5 lg:block">
                <div className="lg:sticky lg:top-24">{previewCard}</div>
              </div>
            </div>
          </div>
        </section>

        {/* 03 / How It Works */}
        <section id="how-it-works" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <Reveal>
              <SectionLabel n="03" title="How It Works" />
              <h2 className="mt-8 max-w-3xl text-4xl font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl">
                From sign-up to job-ready in four steps.
              </h2>
            </Reveal>

            <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <Reveal key={step.n} delay={index * 80} className="h-full">
                  <div className="flex h-full flex-col bg-surface/80 p-7 sm:p-8">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs tracking-[0.2em] text-accent-300">{step.n}</span>
                      <Route className="h-4 w-4 text-subtle" />
                    </div>
                    <h3 className="mt-10 text-lg font-semibold tracking-tight text-ink">{step.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted">{step.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* 04 / Live & Open to Start */}
        <section id="start" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-surface/80 to-surface/30 px-6 py-14 sm:px-12 sm:py-20 lg:px-16">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent-500/20 blur-3xl"
                />
                <SectionLabel n="04" title="Live & Open to Start" />
                <h2 className="mt-8 max-w-3xl text-4xl font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl">
                  Ready to build your roadmap?
                </h2>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-muted">
                  Create your free account to access your personal dashboard, live AI copilot, and mock interviews.
                </p>
                <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
                  {signedIn ? (
                    <Link to={dashboardPath} className="btn btn-primary btn-lg group">
                      Go to Dashboard
                      <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  ) : (
                    <>
                      <Link to="/auth?mode=register" className="btn btn-primary btn-lg group">
                        Register Now
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                      </Link>
                      <Link to="/auth" className="btn btn-secondary btn-lg">
                        Already have an account? Sign In
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="relative z-10 border-t border-line bg-sidebar/60">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-12">
          <div className="md:col-span-6">
            <BrandMark size="md" logoClassName="h-12 w-auto" />
            <p className="mt-4 text-sm text-muted">SkillBridge AI — Discover. Build. Grow.</p>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-subtle">
              Live production mode. No demo accounts and no seeded data. Your workspace stays private to your account.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-subtle">Sections</p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              {NAV_LINKS.map((link) => (
                <a key={link.n} href={link.href} className="text-muted transition hover:text-ink">
                  {link.n} {link.label}
                </a>
              ))}
            </div>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-subtle">Account</p>
            <div className="mt-4 flex flex-col gap-2.5 text-sm">
              {signedIn ? (
                <Link to={dashboardPath} className="text-muted transition hover:text-ink">
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/auth" className="text-muted transition hover:text-ink">
                    Sign In
                  </Link>
                  <Link to="/auth?mode=register" className="text-muted transition hover:text-ink">
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-line px-5 py-5 sm:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-start justify-between gap-2 text-[11px] text-subtle sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} SkillBridge AI. All rights reserved.</span>
            <span className="inline-flex items-center gap-1.5">
              <Network className="h-3 w-3 text-accent-300" />
              Discover. Build. Grow.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
