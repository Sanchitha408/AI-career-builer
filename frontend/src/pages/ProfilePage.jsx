import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Download,
  GraduationCap,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { Alert, DemoBadge, InfoNote, PageHeader } from '../components/ui.jsx';

const INTERESTS = [
  'technology',
  'data',
  'design',
  'business',
  'security',
  'people',
  'research',
  'creative',
];

const LEVELS = [
  { value: 1, label: 'Beginner' },
  { value: 2, label: 'Developing' },
  { value: 3, label: 'Confident' },
];

export default function ProfilePage() {
  const { user, profile, updateProfile } = useAuth();
  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState(() => ({
    full_name: user?.full_name || '',
    target_role: user?.target_role || '',
    weekly_hours: profile?.weekly_hours || 8,
    education: (profile?.education || []).map((item) => ({ ...item })),
    skills: (profile?.skills || []).map((item) => ({ ...item })),
    interests: [...(profile?.interests || [])],
    projects: (profile?.projects || []).map((item) => ({
      ...item,
      stackText: Array.isArray(item.stack) ? item.stack.join(', ') : item.stack || '',
    })),
    links: { github: '', linkedin: '', portfolio: '', ...(profile?.links || {}) },
    resume_text: profile?.resume_text || '',
  }));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [snapshot, setSnapshot] = useState({ applications: [], counts: {}, interviews: [] });

  useEffect(() => {
    api
      .get('/careers/roles')
      .then((data) => setRoles(data.roles || []))
      .catch(() => setRoles([]));
    Promise.all([
      api.get('/applications').catch(() => ({ items: [], counts: {} })),
      api.get('/interviews').catch(() => ({ items: [] })),
    ]).then(([applications, interviews]) => {
      setSnapshot({
        applications: applications.items || [],
        counts: applications.counts || {},
        interviews: interviews.items || [],
      });
    });
  }, []);

  const patch = (changes) => setForm((current) => ({ ...current, ...changes }));

  const updateEducation = (index, key, value) => {
    setForm((current) => ({
      ...current,
      education: current.education.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  };

  const updateSkill = (index, key, value) => {
    setForm((current) => ({
      ...current,
      skills: current.skills.map((item, i) =>
        i === index ? { ...item, [key]: key === 'level' ? Number(value) : value } : item
      ),
    }));
  };

  const updateProject = (index, key, value) => {
    setForm((current) => ({
      ...current,
      projects: current.projects.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
    }));
  };

  const toggleInterest = (value) => {
    setForm((current) => ({
      ...current,
      interests: current.interests.includes(value)
        ? current.interests.filter((item) => item !== value)
        : [...current.interests, value],
    }));
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    if (!form.full_name.trim()) {
      setError('Full name is required.');
      setBusy(false);
      return;
    }
    try {
      await updateProfile({
        full_name: form.full_name.trim(),
        target_role: form.target_role,
        weekly_hours: Number(form.weekly_hours) || 8,
        education: form.education
          .filter((item) => item.school || item.degree)
          .map((item) => ({
            school: item.school || '',
            degree: item.degree || '',
            field: item.field || '',
            start: item.start || '',
            end: item.end || '',
            grade: item.grade || '',
          })),
        skills: form.skills.filter((item) => item.name.trim()),
        interests: form.interests,
        projects: form.projects
          .filter((item) => item.title || item.description)
          .map((item) => ({
            title: item.title || 'Untitled project',
            description: item.description || '',
            stack: (item.stackText || '')
              .split(',')
              .map((value) => value.trim())
              .filter(Boolean),
            link: item.link || '',
          })),
        links: form.links,
        resume_text: form.resume_text,
      });
      setMessage('Profile saved. Your dashboard and readiness score will update.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const exportData = async () => {
    try {
      await api.download('/me/export', 'skillbridge-account-data.json');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Profile & Progress"
        title="Your profile"
        subtitle="Keep your skills, education, projects, and goals accurate — every recommendation and estimate is built from this data."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportData}>
              <Download className="h-4 w-4" /> Export my data
            </button>
            <button type="submit" form="profile-form" className="btn btn-primary" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save profile
            </button>
          </>
        }
      />

      {message && <Alert type="success">{message}</Alert>}
      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <form id="profile-form" onSubmit={save} className="space-y-4">
          <section className="card card-pad">
            <div className="mb-4 flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-white">Basics</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="profile-name">Full name</label>
                <input
                  id="profile-name"
                  className="input"
                  value={form.full_name}
                  onChange={(event) => patch({ full_name: event.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="profile-target">Target role</label>
                <select
                  id="profile-target"
                  className="input"
                  value={form.target_role}
                  onChange={(event) => patch({ target_role: event.target.value })}
                >
                  <option value="">Not set</option>
                  {roles.map((role) => (
                    <option key={role.slug} value={role.slug}>
                      {role.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="profile-hours">Weekly study hours</label>
                <input
                  id="profile-hours"
                  type="number"
                  min="1"
                  max="60"
                  className="input"
                  value={form.weekly_hours}
                  onChange={(event) => patch({ weekly_hours: event.target.value })}
                />
                <p className="mt-1 text-[11px] text-slate-500">Used for roadmap and simulator duration estimates.</p>
              </div>
              <div>
                <p className="label">Starting point</p>
                <p className="rounded-xl border border-slate-800 bg-slate-950/40 px-3.5 py-2.5 text-sm text-slate-400">
                  {user?.starting_role || 'Not specified'}
                </p>
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-indigo-300" />
                <h2 className="text-sm font-semibold text-white">Education</h2>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  patch({
                    education: [
                      ...form.education,
                      { school: '', degree: '', field: '', start: '', end: '', grade: '' },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            {form.education.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-700 px-4 py-6 text-center text-xs text-slate-500">
                No education added yet.
              </p>
            )}
            <div className="space-y-3">
              {form.education.map((item, index) => (
                <div key={index} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      className="input"
                      placeholder="School / university"
                      value={item.school || ''}
                      onChange={(event) => updateEducation(index, 'school', event.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="Degree (e.g. B.Tech)"
                      value={item.degree || ''}
                      onChange={(event) => updateEducation(index, 'degree', event.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="Field of study"
                      value={item.field || ''}
                      onChange={(event) => updateEducation(index, 'field', event.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="Grade / GPA (optional)"
                      value={item.grade || ''}
                      onChange={(event) => updateEducation(index, 'grade', event.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="Start year"
                      value={item.start || ''}
                      onChange={(event) => updateEducation(index, 'start', event.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="End year"
                      value={item.end || ''}
                      onChange={(event) => updateEducation(index, 'end', event.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-rose-300/80 hover:text-rose-300"
                    onClick={() =>
                      patch({ education: form.education.filter((_, i) => i !== index) })
                    }
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Skills</h2>
                <p className="mt-0.5 text-xs text-slate-500">Rate your confidence honestly — this drives the gap analysis.</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => patch({ skills: [...form.skills, { name: '', level: 1 }] })}
              >
                <Plus className="h-3.5 w-3.5" /> Add skill
              </button>
            </div>
            {form.skills.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-700 px-4 py-6 text-center text-xs text-slate-500">
                Add the skills you already use.
              </p>
            )}
            <div className="space-y-2">
              {form.skills.map((skill, index) => (
                <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    className="input flex-1"
                    placeholder="Skill name (e.g. SQL)"
                    value={skill.name}
                    onChange={(event) => updateSkill(index, 'name', event.target.value)}
                  />
                  <select
                    className="input sm:w-44"
                    value={skill.level}
                    onChange={(event) => updateSkill(index, 'level', event.target.value)}
                  >
                    {LEVELS.map((level) => (
                      <option key={level.value} value={level.value}>
                        {level.label} ({level.value}/3)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-ghost shrink-0 text-rose-300/80"
                    onClick={() => patch({ skills: form.skills.filter((_, i) => i !== index) })}
                    aria-label={`Remove ${skill.name || 'skill'}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="mb-1 text-sm font-semibold text-white">Interests</h2>
            <p className="mb-3 text-xs text-slate-500">Used for assessment and copilot personalisation.</p>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((interest) => (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleInterest(interest)}
                  className={`chip capitalize ${form.interests.includes(interest) ? 'chip-active' : ''}`}
                >
                  {interest}
                </button>
              ))}
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-white">Projects</h2>
                <p className="mt-0.5 text-xs text-slate-500">Portfolio evidence for roles, resumes, and applications.</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  patch({
                    projects: [
                      ...form.projects,
                      { title: '', description: '', stackText: '', link: '' },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add project
              </button>
            </div>
            <div className="space-y-3">
              {form.projects.map((project, index) => (
                <div key={index} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                  <div className="grid gap-3">
                    <input
                      className="input"
                      placeholder="Project title"
                      value={project.title || ''}
                      onChange={(event) => updateProject(index, 'title', event.target.value)}
                    />
                    <textarea
                      className="textarea min-h-[80px]"
                      placeholder="What problem did it solve, what did you build, and what was the result?"
                      value={project.description || ''}
                      onChange={(event) => updateProject(index, 'description', event.target.value)}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        className="input"
                        placeholder="Tech stack, comma separated"
                        value={project.stackText || ''}
                        onChange={(event) => updateProject(index, 'stackText', event.target.value)}
                      />
                      <input
                        className="input"
                        placeholder="Project link (optional)"
                        value={project.link || ''}
                        onChange={(event) => updateProject(index, 'link', event.target.value)}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mt-2 inline-flex items-center gap-1 text-xs text-rose-300/80 hover:text-rose-300"
                    onClick={() => patch({ projects: form.projects.filter((_, i) => i !== index) })}
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                </div>
              ))}
              {form.projects.length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-700 px-4 py-6 text-center text-xs text-slate-500">
                  No projects yet. The AI Project Mentor can suggest one.
                </p>
              )}
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-center gap-2">
              <Link2 className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-white">Links</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ['github', 'GitHub'],
                ['linkedin', 'LinkedIn'],
                ['portfolio', 'Portfolio'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="label" htmlFor={`link-${key}`}>{label}</label>
                  <input
                    id={`link-${key}`}
                    className="input"
                    placeholder="https://"
                    value={form.links[key] || ''}
                    onChange={(event) =>
                      patch({ links: { ...form.links, [key]: event.target.value } })
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Resume text</h2>
              <Link to="/app/resume" className="text-xs font-medium text-indigo-300 hover:text-indigo-200">
                Run full analysis
              </Link>
            </div>
            <textarea
              className="textarea min-h-[180px] font-mono text-xs"
              placeholder="Paste your resume text here for quick edits. The Resume Analyzer supports PDF/DOCX uploads and detailed feedback."
              value={form.resume_text}
              onChange={(event) => patch({ resume_text: event.target.value })}
            />
            <InfoNote className="mt-2">
              Saved to your account only. Deleting a resume analysis never deletes this profile text.
            </InfoNote>
          </section>

          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save profile
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="card card-pad">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-white">Account</h2>
            </div>
            <dl className="mt-3 space-y-3 text-xs">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-0.5 break-all text-slate-200">{user?.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Verification</dt>
                <dd className="mt-1 flex items-center gap-1.5 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified email
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Member since</dt>
                <dd className="mt-0.5 text-slate-200">{formatDate(user?.created_at)}</dd>
              </div>
              {user?.is_admin && (
                <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-2 text-amber-200">
                  <ShieldCheck className="h-3.5 w-3.5" /> Administrator access
                </div>
              )}
            </dl>
            <button type="button" onClick={exportData} className="btn btn-secondary btn-sm mt-4 w-full">
              <Download className="h-3.5 w-3.5" /> Download account data
            </button>
          </section>

          <section className="card card-pad">
            <div className="mb-3 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-white">Progress snapshot</h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Saved', 'Applied', 'Interview', 'Selected'].map((status) => (
                <span key={status} className="chip text-[10px]">
                  {status} <strong className="text-slate-200">{snapshot.counts[status] || 0}</strong>
                </span>
              ))}
            </div>
            {snapshot.applications.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {snapshot.applications.slice(0, 3).map((app) => (
                  <div key={app.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate text-slate-400">{app.internship.title}</span>
                    <span className="shrink-0 text-slate-500">{app.status}</span>
                  </div>
                ))}
              </div>
            )}
            <Link to="/app/internships" className="link mt-2 inline-flex items-center gap-1 text-[11px]">
              Manage applications <ArrowRight className="h-3 w-3" />
            </Link>

            <div className="mt-4 border-t border-slate-800 pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                <MessageSquare className="h-3.5 w-3.5 text-indigo-300" /> Mock interview history
              </p>
              {snapshot.interviews.length === 0 ? (
                <p className="text-[11px] text-slate-500">No sessions yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {snapshot.interviews.slice(0, 3).map((interview) => (
                    <div key={interview.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-slate-400">
                        {interview.role_title} · {interview.difficulty}
                      </span>
                      <span className={`shrink-0 font-semibold ${interview.score >= 70 ? 'text-emerald-300' : interview.score >= 45 ? 'text-amber-300' : 'text-slate-400'}`}>
                        {interview.status === 'completed' ? `${interview.score}/100` : 'in progress'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <Link to="/app/interviews" className="link mt-2 inline-flex items-center gap-1 text-[11px]">
                Practice & history <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </section>

          <section className="card card-pad">
            <div className="mb-2 flex items-center gap-2">
              <DemoBadge />
              <span className="text-xs font-semibold text-slate-200">Data & privacy</span>
            </div>
            <ul className="space-y-2 text-[11px] leading-relaxed text-slate-500">
              <li>• Progress, notes, resumes, chats, and applications are scoped to your user account.</li>
              <li>• Admin tools are restricted to accounts with the admin flag.</li>
              <li>• Resume files are parsed in the backend and are not sent to third parties by default.</li>
              <li>• Career content, internship listings, and resource links are prototype data — verify before acting.</li>
            </ul>
          </section>

          <section className="card card-pad">
            <h2 className="text-sm font-semibold text-white">Keep it current</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Update skills after each project, and re-run the assessment when your interests shift. Profiles are
              living documents, not one-time forms.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
