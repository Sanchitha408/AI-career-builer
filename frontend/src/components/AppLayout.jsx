import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bot,
  BookOpen,
  Briefcase,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Network,
  Route,
  ShieldCheck,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react';
import { initials, useAuth } from '../context/AuthContext.jsx';
import { DEMO_MODE } from '../lib/mode.js';
import { DemoBadge } from './ui.jsx';

const GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/app/profile', label: 'Profile & Progress', icon: User },
      { to: '/app/assessment', label: 'Career Assessment', icon: Target },
    ],
  },
  {
    label: 'Explore',
    items: [
      { to: '/app/explorer', label: 'Career Explorer', icon: Compass },
      { to: '/app/graph', label: 'Career Graph', icon: Network },
      { to: '/app/simulator', label: 'Simulator & Gap', icon: Route },
    ],
  },
  {
    label: 'Build',
    items: [
      { to: '/app/roadmap', label: 'Learning Roadmap', icon: Map },
      { to: '/app/resources', label: 'Resource Hub', icon: BookOpen },
      { to: '/app/copilot', label: 'AI Career Copilot', icon: Bot },
      { to: '/app/mentor', label: 'AI Project Mentor', icon: Sparkles },
    ],
  },
  {
    label: 'Prepare',
    items: [
      { to: '/app/resume', label: 'Resume Analyzer', icon: FileText },
      { to: '/app/interviews', label: 'Mock Interviews', icon: MessageSquare },
    ],
  },
  {
    label: 'Opportunities',
    items: [{ to: '/app/internships', label: 'Internships & Tracker', icon: Briefcase }],
  },
];

const ALL_ITEMS = GROUPS.flatMap((group) => group.items);

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-cyan-400 shadow-lg shadow-indigo-500/25">
        <Compass className="h-5 w-5 text-slate-950" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight text-white">SkillBridge AI</span>
        <span className="block text-[10px] font-medium text-slate-400">Discover. Build. Grow.</span>
      </span>
    </div>
  );
}

function NavContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const signOut = async () => {
    await logout();
    navigate('/auth', { replace: true });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-800/80 px-5 py-5">
        <Logo />
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {GROUPS.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-indigo-500/15 text-indigo-200 ring-1 ring-inset ring-indigo-500/25'
                        : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
        {user?.is_admin && (
          <div className="mb-3">
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
              Admin
            </p>
            <NavLink
              to="/app/admin"
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-200 ring-1 ring-inset ring-amber-500/25'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`
              }
            >
              <ShieldCheck className="h-4 w-4" />
              Admin Dashboard
            </NavLink>
          </div>
        )}
      </nav>
      <div className="border-t border-slate-800/80 px-4 py-4">
        {DEMO_MODE && (
          <div className="mb-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
            <div className="mb-1.5 flex items-center gap-2">
              <DemoBadge />
              <span className="text-[10px] text-slate-500">Demo mode</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Curated demo content until live email, AI, and internship feeds are configured.
            </p>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-bold text-indigo-200 ring-1 ring-indigo-500/30">
            {initials(user?.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-slate-200">{user?.full_name || 'Learner'}</p>
            <p className="truncate text-[10px] text-slate-500">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-rose-300"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const current =
    ALL_ITEMS.find((item) => location.pathname.startsWith(item.to)) ||
    (location.pathname.includes('/admin')
      ? { label: 'Admin Dashboard', icon: ShieldCheck }
      : { label: 'Workspace', icon: LayoutDashboard });

  const signOut = async () => {
    await logout();
    navigate('/auth', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-slate-800/80 bg-slate-950/80 backdrop-blur-xl lg:block">
        <NavContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-slate-800 bg-slate-950">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-2 text-slate-400 hover:bg-slate-800"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            <NavContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-slate-950/75 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <current.icon className="h-4 w-4 shrink-0 text-indigo-300" />
              <span className="truncate text-sm font-semibold text-slate-200">{current.label}</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[10px] font-medium text-slate-400 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {DEMO_MODE ? 'Demo mode' : 'Production'}
              </span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 py-1 pl-1 pr-2.5 transition hover:border-slate-700"
                  aria-label="Account menu"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-500/20 text-[10px] font-bold text-indigo-200">
                    {initials(user?.full_name)}
                  </span>
                  <span className="hidden max-w-[120px] truncate text-xs font-medium text-slate-300 sm:block">
                    {user?.full_name?.split(' ')[0] || 'Account'}
                  </span>
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl">
                      <div className="border-b border-slate-800 px-4 py-3">
                        <p className="truncate text-sm font-semibold text-white">{user?.full_name}</p>
                        <p className="truncate text-xs text-slate-400">{user?.email}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          <span className="badge badge-emerald">Verified</span>
                          {user?.is_admin && <span className="badge badge-amber">Admin</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          navigate('/app/profile');
                        }}
                        className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs text-slate-300 hover:bg-slate-800"
                      >
                        <User className="h-3.5 w-3.5" /> Profile settings
                      </button>
                      {user?.is_admin && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            navigate('/app/admin');
                          }}
                          className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs text-slate-300 hover:bg-slate-800"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" /> Admin dashboard
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={signOut}
                        className="flex w-full items-center gap-2 border-t border-slate-800 px-4 py-2.5 text-left text-xs text-rose-300 hover:bg-rose-500/10"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
