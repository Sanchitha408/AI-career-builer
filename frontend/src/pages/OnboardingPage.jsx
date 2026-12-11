import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Loader2, LogOut, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { Alert, DemoBadge, FullScreenLoader } from '../components/ui.jsx';

const INTERESTS = [
  { value: 'technology', label: 'Technology' },
  { value: 'data', label: 'Data & analysis' },
  { value: 'design', label: 'Design' },
  { value: 'business', label: 'Business' },
  { value: 'security', label: 'Security' },
  { value: 'people', label: 'People & communication' },
  { value: 'research', label: 'Research' },
  { value: 'creative', label: 'Creative work' },
];

export default function OnboardingPage() {
  const { user, initializing, completeOnboarding, logout } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [roleSlug, setRoleSlug] = useState(user?.target_role || '');
  const [interests, setInterests] = useState([]);
  const [roles, setRoles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.full_name && !fullName) setFullName(user.full_name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    let active = true;
    api
      .get('/careers/roles')
      .then((data) => {
        if (active) setRoles(data.roles || []);
      })
      .catch(() => {
        if (active) setRoles([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedRole = useMemo(() => roles.find((role) => role.slug === roleSlug), [roles, roleSlug]);

  if (initializing) return <FullScreenLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  if (user.onboarding_complete) return <Navigate to="/app/dashboard" replace />;

  const toggleInterest = (value) => {
    setInterests((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Your full name is required so your workspace and reports are personalised.');
      return;
    }
    setBusy(true);
    try {
      await completeOnboarding({
        full_name: fullName.trim(),
        starting_role: selectedRole?.title || '',
        target_role: roleSlug || '',
        interests,
      });
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate('/auth', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex items-center justify-between border-b border-slate-800/70 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-cyan-400">
            <Compass className="h-4 w-4 text-slate-950" />
          </span>
          <div>
            <p className="text-sm font-bold text-white">SkillBridge AI</p>
            <p className="text-[10px] text-slate-400">Account setup</p>
          </div>
        </div>
        <button type="button" onClick={signOut} className="btn btn-ghost btn-sm">
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 py-10 sm:px-8">
        <div className="mb-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-200">
            <Sparkles className="h-3.5 w-3.5" /> Email verified
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Welcome, {user.email.split('@')[0]}.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">
            Before your workspace unlocks, set up your name and pick an optional starting direction. You can change
            everything later — this only personalises your dashboard and recommendations.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div className="card card-pad">
            <div className="mb-4 flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-slate-100">Your name</h2>
              <span className="badge badge-indigo">Required</span>
            </div>
            <label className="label" htmlFor="onboarding-name">Full name</label>
            <input
              id="onboarding-name"
              className="input"
              placeholder="e.g. Maya Sharma"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              required
            />
            <p className="mt-2 text-[11px] text-slate-500">Used for greetings, reports, and your resume workspace.</p>
          </div>

          <div className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Starting direction</h2>
                <p className="mt-0.5 text-xs text-slate-500">Optional — choose a role or leave it open.</p>
              </div>
              <DemoBadge variant="slate" label="Optional" />
            </div>
            <label className="label" htmlFor="starting-role">Role or area of interest</label>
            <select
              id="starting-role"
              className="input"
              value={roleSlug}
              onChange={(event) => setRoleSlug(event.target.value)}
            >
              <option value="">Not sure yet — explore first</option>
              {roles.map((role) => (
                <option key={role.slug} value={role.slug}>
                  {role.title} · {role.domain_name}
                </option>
              ))}
            </select>

            <p className="label mt-5">Interests</p>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((interest) => (
                <button
                  key={interest.value}
                  type="button"
                  onClick={() => toggleInterest(interest.value)}
                  className={`chip ${interests.includes(interest.value) ? 'chip-active' : ''}`}
                >
                  {interest.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              These help the Career Assessment and Copilot start with context. Choosing a role here does not lock you
              into a single career path.
            </p>
          </div>

          {error && <Alert type="error">{error}</Alert>}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Enter my workspace
          </button>
          <p className="text-center text-[11px] leading-relaxed text-slate-600">
            Your profile, progress, notes, resumes, and applications are stored in your account only.
          </p>
        </form>
      </div>
    </div>
  );
}
