import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Network,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, FullScreenLoader } from '../components/ui.jsx';
import { api } from '../lib/api.js';

function DemoBadge({ label = 'Demo Data' }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-inset ring-amber-500/30">
      {label}
    </span>
  );
}

// Demo UI on this page is shown only when the backend reports demo_mode: true
// or when VITE_DEMO_MODE is explicitly set to "true".
const ENV_DEMO = String(import.meta.env.VITE_DEMO_MODE || '').trim().toLowerCase() === 'true';

const FEATURES = [
  { icon: Compass, title: 'Explore careers', text: 'Interactive graph from interests to skills, roles, projects, and internships.' },
  { icon: Network, title: 'See the path', text: 'Skill-gap analysis, roadmaps, and a route simulator with honest estimates.' },
  { icon: Bot, title: 'AI guidance', text: 'Career copilot, project mentor, resume review, and mock interviews.' },
  { icon: ShieldCheck, title: 'Private by design', text: 'Your progress, notes, resumes, and applications stay scoped to your account.' },
];

const INTEREST_HINTS = ['Data & AI', 'Software', 'Design', 'Product', 'Security', 'Cloud'];

export default function AuthPage() {
  const { user, initializing, login, register, requestOtp, resendOtp, verifyOtp, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState(() => (searchParams.get('mode') === 'register' ? 'register' : 'signin'));
  const [step, setStep] = useState('credentials');
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpInfo, setOtpInfo] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showVerify, setShowVerify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resendUntil, setResendUntil] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [backendDemo, setBackendDemo] = useState(false);
  const demoVisible = ENV_DEMO || backendDemo;

  useEffect(() => {
    let active = true;
    api
      .get('/health')
      .then((data) => {
        if (active) setBackendDemo(data?.demo_mode === true);
      })
      .catch(() => {
        if (active) setBackendDemo(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!resendUntil) return undefined;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000));
      setCooldown(remaining);
      if (remaining <= 0) setResendUntil(0);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [resendUntil]);

  if (initializing) return <FullScreenLoader label="Checking your session…" />;
  if (user) {
    return <Navigate to={user.onboarding_complete ? '/app/dashboard' : '/onboarding'} replace />;
  }

  const startCooldown = (seconds) => {
    const duration = Math.max(0, Number(seconds) || 0);
    if (!duration) return;
    setResendUntil(Date.now() + duration * 1000);
    setCooldown(duration);
  };

  const applyOtpResponse = (data, purpose, message) => {
    setOtpInfo({ ...data, purpose });
    if (demoVisible && data.dev_code) setOtp(data.dev_code);
    else setOtp('');
    if (data.delivery !== 'none') startCooldown(data.resend_after_seconds ?? 60);
    if (message) setNotice(message);
  };

  const resetState = (nextMode) => {
    setMode(nextMode);
    setStep('credentials');
    setOtp('');
    setNewPassword('');
    setOtpInfo(null);
    setError('');
    setNotice('');
    setShowVerify(false);
    setResendUntil(0);
    setCooldown(0);
  };

  const goAfterAuth = (data) => {
    navigate(data?.user?.onboarding_complete ? '/app/dashboard' : '/onboarding', { replace: true });
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await login(form.email.trim(), form.password);
      goAfterAuth(data);
    } catch (err) {
      if (err.status === 403) {
        setShowVerify(true);
        setError(err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!form.full_name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const data = await register({
        email: form.email.trim(),
        password: form.password,
        full_name: form.full_name.trim(),
      });
      applyOtpResponse(data, 'signup');
      setStep('otp');
      setNotice(
        data.delivery === 'email'
          ? `Verification code sent to ${data.email || form.email.trim()}. Check your inbox and spam folder.`
          : 'Verification code generated. Enter it below to activate your account.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await verifyOtp({
        email: otpInfo?.email || form.email.trim(),
        code: otp.trim(),
        purpose: otpInfo?.purpose || 'signup',
      });
      goAfterAuth(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await requestOtp({ email: form.email.trim(), purpose: 'reset' });
      applyOtpResponse(data, 'reset');
      setStep('reset');
      setNotice(data.message || 'If the account exists, a code has been sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await resetPassword({
        email: otpInfo?.email || form.email.trim(),
        code: otp.trim(),
        new_password: newPassword,
      });
      resetState('signin');
      setNotice('Password updated. Sign in with your new password.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setBusy(true);
    setError('');
    try {
      const purpose = otpInfo?.purpose || 'signup';
      const data = await resendOtp({
        email: otpInfo?.email || form.email.trim(),
        purpose,
      });
      applyOtpResponse(data, purpose, 'A new verification code has been sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startVerify = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await requestOtp({ email: form.email.trim(), purpose: 'signup' });
      applyOtpResponse(data, 'signup');
      setStep('otp');
      setNotice('Enter the verification code sent to your email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const demoLogin = async (email, password) => {
    setBusy(true);
    setError('');
    try {
      const data = await login(email, password);
      goAfterAuth(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const credentials = (
    <>
      <div className="mb-5 flex rounded-xl border border-slate-800 bg-slate-950/60 p-1">
        {[
          { key: 'signin', label: 'Sign in' },
          { key: 'register', label: 'Register' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => resetState(tab.key)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              mode === tab.key ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={mode === 'signin' ? handleLogin : handleRegister} className="space-y-4">
        {mode === 'register' && (
          <div>
            <label className="label" htmlFor="full_name">Full name</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="full_name"
                className="input pl-9"
                placeholder="Maya Sharma"
                autoComplete="name"
                value={form.full_name}
                onChange={(event) => setForm({ ...form, full_name: event.target.value })}
                required
              />
            </div>
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="email"
              type="email"
              className="input pl-9"
              placeholder="you@example.com"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
            />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Password</label>
            {mode === 'signin' && (
              <button
                type="button"
                onClick={() => resetState('reset')}
                className="mb-1.5 text-[11px] font-medium text-indigo-300 hover:text-indigo-200"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className="input px-9"
              placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && <Alert type="error">{error}</Alert>}
        {notice && <Alert type="success">{notice}</Alert>}
        {showVerify && mode === 'signin' && (
          <button type="button" onClick={startVerify} className="btn btn-secondary w-full" disabled={busy}>
            <KeyRound className="h-4 w-4" /> Send verification code
          </button>
        )}

        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {mode === 'signin' ? 'Sign in to your workspace' : 'Send verification code'}
        </button>
      </form>

      {demoVisible && (
        <div className="mt-5 border-t border-slate-800 pt-4">
          <div className="mb-2 flex items-center gap-2">
            <DemoBadge />
            <span className="text-xs font-semibold text-slate-300">Seeded demo accounts</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm justify-start"
              onClick={() => demoLogin('student@skillbridge.ai', 'Student@12345')}
              disabled={busy}
            >
              <User className="h-3.5 w-3.5" /> Student demo
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm justify-start"
              onClick={() => demoLogin('admin@skillbridge.ai', 'Admin@12345')}
              disabled={busy}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Admin demo
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Demo credentials are documented in the README and seeded only in demo mode.
          </p>
        </div>
      )}
    </>
  );

  const otpStep = (
    <form onSubmit={handleVerify} className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-white">Verify your email</p>
        <p className="mt-1 text-xs text-slate-400">
          {otpInfo?.delivery === 'demo' ? 'Demo mode: code generated for ' : 'We sent a 6-digit code to '}
          <span className="font-medium text-slate-200">{otpInfo?.email || form.email}</span>.
        </p>
      </div>
      {demoVisible && otpInfo?.dev_code && (
        <Alert type="warning">
          <div className="flex flex-wrap items-center gap-2">
            <DemoBadge label="Demo OTP" />
            <span>Email is not configured. Your local code is</span>
            <button
              type="button"
              className="rounded-md bg-amber-400/20 px-2 py-0.5 font-mono text-base font-bold tracking-widest text-amber-100"
              onClick={() => setOtp(otpInfo.dev_code)}
            >
              {otpInfo.dev_code}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-amber-200/70">
            {otpInfo.warning || 'Add SMTP settings to backend/.env to deliver real emails.'}
          </p>
        </Alert>
      )}
      {error && <Alert type="error">{error}</Alert>}
      {notice && <Alert type="success">{notice}</Alert>}
      <div>
        <label className="label" htmlFor="otp">Verification code</label>
        <input
          id="otp"
          className="input text-center font-mono text-xl tracking-[0.45em]"
          inputMode="numeric"
          maxLength={8}
          placeholder="000000"
          value={otp}
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
          required
        />
        <p className="mt-1.5 text-[11px] text-slate-500">
          Codes expire in {otpInfo?.expires_minutes || 10} minutes and allow up to 5 attempts.
        </p>
      </div>
      <button type="submit" className="btn btn-primary w-full" disabled={busy || otp.length < 4}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        Verify & continue
      </button>
      <div className="flex items-center justify-between text-xs">
        <button type="button" className="link" onClick={() => { setStep('credentials'); setShowVerify(false); }}>
          Back
        </button>
        <button type="button" className="link" onClick={resendCode} disabled={busy || cooldown > 0}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
    </form>
  );

  const resetRequest = (
    <form onSubmit={handleRequestReset} className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-white">Reset your password</p>
        <p className="mt-1 text-xs text-slate-400">
          Enter your account email and we will send a verification code.
        </p>
      </div>
      <div>
        <label className="label" htmlFor="reset-email">Email address</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            id="reset-email"
            type="email"
            className="input pl-9"
            placeholder="you@example.com"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            required
          />
        </div>
      </div>
      {error && <Alert type="error">{error}</Alert>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        Send Verification Code
      </button>
      <button type="button" className="link text-xs" onClick={() => resetState('signin')}>
        Back to sign in
      </button>
    </form>
  );

  const resetStep = (
    <form onSubmit={handleReset} className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-white">Set a new password</p>
        <p className="mt-1 text-xs text-slate-400">
          Enter the code sent to <span className="font-medium text-slate-200">{otpInfo?.email || form.email}</span>.
        </p>
      </div>
      {demoVisible && otpInfo?.dev_code && (
        <Alert type="warning">
          <div className="flex flex-wrap items-center gap-2">
            <DemoBadge label="Demo OTP" />
            <span>Local code</span>
            <button
              type="button"
              className="rounded-md bg-amber-400/20 px-2 py-0.5 font-mono text-base font-bold tracking-widest text-amber-100"
              onClick={() => setOtp(otpInfo.dev_code)}
            >
              {otpInfo.dev_code}
            </button>
          </div>
        </Alert>
      )}
      {error && <Alert type="error">{error}</Alert>}
      {notice && <Alert type="info">{notice}</Alert>}
      <div>
        <label className="label" htmlFor="reset-otp">Verification code</label>
        <input
          id="reset-otp"
          className="input text-center font-mono text-xl tracking-[0.4em]"
          inputMode="numeric"
          maxLength={8}
          value={otp}
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          className="input"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
        />
      </div>
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
        Update password
      </button>
      <div className="flex items-center justify-between text-xs">
        <button type="button" className="link" onClick={() => resetState('signin')}>
          Back to sign in
        </button>
        <button type="button" className="link" onClick={resendCode} disabled={busy || cooldown > 0}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden overflow-hidden border-r border-slate-800/70 px-10 py-12 lg:flex lg:flex-col xl:px-16">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="relative z-10 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-cyan-400 shadow-lg shadow-indigo-500/30">
            <Compass className="h-5 w-5 text-slate-950" />
          </span>
          <div>
            <p className="text-base font-bold text-white">SkillBridge AI</p>
            <p className="text-[11px] text-slate-400">Discover your career. Build your future.</p>
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-xl py-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            Your career, mapped end to end
          </div>
          <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-white xl:text-5xl">
            Explore paths.
            <br />
            <span className="bg-gradient-to-r from-indigo-300 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
              Build real evidence.
            </span>
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-400">
            SkillBridge AI connects your interests to skills, roles, projects, and internships — then keeps your
            roadmap, resume, and applications in one workspace.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-3.5">
                <feature.icon className="mb-2 h-4 w-4 text-indigo-300" />
                <p className="text-xs font-semibold text-slate-200">{feature.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{feature.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-2">
            {INTEREST_HINTS.map((hint) => (
              <span key={hint} className="chip">
                {hint}
              </span>
            ))}
          </div>
        </div>

        <div className="relative z-10 rounded-xl border border-slate-800/80 bg-slate-900/40 p-4">
          <p className="text-[11px] leading-relaxed text-slate-500">
            {demoVisible
              ? 'Demo mode is enabled. Career content is curated and AI/internship results stay clearly marked until live providers are configured. Your saved data is isolated to your account.'
              : 'Real mode is enabled. Verification emails, AI features, and live integrations use your configured production providers. Your saved data is isolated to your account.'}
          </p>
        </div>
      </section>

      <section className="flex min-h-screen flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="mb-6 flex items-center gap-2.5 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-cyan-400">
            <Compass className="h-4 w-4 text-slate-950" />
          </span>
          <div>
            <p className="text-sm font-bold text-white">SkillBridge AI</p>
            <p className="text-[10px] text-slate-400">Discover your career. Build your future.</p>
          </div>
        </div>

        <div className="w-full max-w-md animate-fade-in rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl backdrop-blur sm:p-7">
          {step === 'credentials' && (
            <>
              {mode === 'reset' ? resetRequest : credentials}
            </>
          )}
          {step === 'otp' && otpStep}
          {step === 'reset' && resetStep}

          <p className="mt-6 text-center text-[10px] leading-relaxed text-slate-600">
            By continuing you agree that career, AI, and internship outputs are estimates, not guarantees.
          </p>
        </div>
      </section>
    </div>
  );
}
