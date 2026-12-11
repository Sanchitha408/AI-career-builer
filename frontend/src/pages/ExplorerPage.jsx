import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderKanban,
  Loader2,
  Search,
  Target,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import {
  Alert,
  DemoBadge,
  Drawer,
  EmptyState,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  StatusBadge,
} from '../components/ui.jsx';
import { formatHours } from '../lib/format.js';

export default function ExplorerPage() {
  const { updateProfile, user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [roles, setRoles] = useState([]);
  const [domains, setDomains] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [setting, setSetting] = useState(false);
  const [notice, setNotice] = useState('');

  const selectedSlug = searchParams.get('role') || '';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [roleData, domainData] = await Promise.all([
        api.get('/careers/roles'),
        api.get('/careers/domains'),
      ]);
      setRoles(roleData.roles || []);
      setDomains(domainData.domains || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedSlug) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setDetailError('');
    api
      .get(`/careers/roles/${selectedSlug}`)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => {
        if (active) setDetailError(err.message);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSlug]);

  const openRole = (slug) => {
    setSearchParams({ role: slug });
    setNotice('');
  };

  const closeDrawer = () => {
    setSearchParams({});
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return roles.filter((role) => {
      if (domainFilter && role.domain !== domainFilter) return false;
      if (!needle) return true;
      return (
        role.title.toLowerCase().includes(needle) ||
        role.summary.toLowerCase().includes(needle) ||
        role.domain_name.toLowerCase().includes(needle) ||
        role.skills.some((skill) => skill.name.toLowerCase().includes(needle))
      );
    });
  }, [roles, query, domainFilter]);

  const setTargetRole = async () => {
    if (!detail) return;
    setSetting(true);
    setNotice('');
    try {
      await updateProfile({ target_role: detail.slug });
      setNotice(`${detail.title} is now your target role. Your roadmap and readiness score will use it.`);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setSetting(false);
    }
  };

  if (loading) return <Loading label="Loading career catalogue…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Career Explorer"
        title="Find roles worth exploring"
        subtitle="Search career domains and roles, then inspect responsibilities, required skills, prerequisites, growth paths, resources, and projects."
        badge={<DemoBadge />}
      />

      <section className="card card-pad">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className="input pl-9"
              placeholder="Search roles, skills, or domains — e.g. SQL, design, security"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDomainFilter('')}
              className={`chip ${!domainFilter ? 'chip-active' : ''}`}
            >
              All domains
            </button>
            {domains.map((domain) => (
              <button
                key={domain.id}
                type="button"
                onClick={() => setDomainFilter(domain.id)}
                className={`chip ${domainFilter === domain.id ? 'chip-active' : ''}`}
              >
                {domain.name}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing {filtered.length} of {roles.length} curated roles. Content is prototype data — validate details with
          real job postings.
        </p>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No roles match that search"
          description="Try a different skill or clear the domain filter."
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery('');
              setDomainFilter('');
            }}
          >
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((role) => (
            <button
              key={role.slug}
              type="button"
              onClick={() => openRole(role.slug)}
              className="card group p-4 text-left transition hover:border-indigo-500/40 hover:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="badge badge-indigo">{role.domain_name}</span>
                <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-indigo-300" />
              </div>
              <h2 className="mt-2.5 text-base font-semibold text-white">{role.title}</h2>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">{role.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {role.skills.slice(0, 3).map((skill) => (
                  <span key={skill.name} className="chip text-[10px]">{skill.name}</span>
                ))}
                {role.skills.length > 3 && (
                  <span className="chip text-[10px] text-slate-500">+{role.skills.length - 3}</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selectedSlug)}
        onClose={closeDrawer}
        title={detail?.title || 'Role detail'}
        subtitle={detail ? `${detail.domain_name} · ${detail.summary}` : undefined}
        footer={
          detail && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={setTargetRole} disabled={setting}>
                {setting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Target className="h-3.5 w-3.5" />}
                {user?.target_role === detail.slug ? 'Target role selected' : 'Set as target role'}
              </button>
              <Link to="/app/roadmap" className="btn btn-secondary btn-sm">
                Build roadmap
              </Link>
              <Link to="/app/simulator" className="btn btn-ghost btn-sm">
                Compare routes
              </Link>
            </div>
          )
        }
      >
        {detailLoading && <Loading label="Loading role detail…" />}
        {detailError && <Alert type="error">{detailError}</Alert>}
        {notice && <Alert type="success" className="mb-4">{notice}</Alert>}
        {detail && !detailLoading && (
          <div className="space-y-6">
            <section>
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-indigo">{detail.domain_name}</span>
                <DemoBadge variant="slate" label="Curated" />
              </div>
              <h3 className="mt-2 text-xl font-bold text-white">{detail.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{detail.summary}</p>
            </section>

            <section>
              <p className="label">Responsibilities</p>
              <ul className="space-y-2">
                {detail.responsibilities.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <p className="label mb-0">Required skills</p>
                <span className="text-[10px] text-slate-500">hours are indicative</span>
              </div>
              <div className="space-y-1.5">
                {detail.skills.map((skill) => (
                  <div
                    key={skill.name}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-200">
                      {skill.name}
                      <StatusBadge status={skill.priority} />
                    </span>
                    <span className="text-[11px] text-slate-500">~{skill.hours} hrs</span>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <p className="label">Prerequisites</p>
              <ul className="space-y-1.5">
                {detail.prerequisites.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-slate-400">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <p className="label">Growth path</p>
              <ol className="relative space-y-2 border-l border-slate-800 pl-4">
                {detail.growth_path.map((step) => (
                  <li key={step} className="relative text-xs text-slate-300">
                    <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-indigo-400 ring-2 ring-slate-900" />
                    {step}
                  </li>
                ))}
              </ol>
            </section>

            {detail.related_detail?.length > 0 && (
              <section>
                <p className="label">Related careers</p>
                <div className="flex flex-wrap gap-2">
                  {detail.related_detail.map((related) => (
                    <button
                      key={related.slug}
                      type="button"
                      className="chip hover:border-indigo-400/50 hover:text-indigo-200"
                      onClick={() => openRole(related.slug)}
                    >
                      {related.title}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {detail.resources_detail?.length > 0 && (
              <section>
                <p className="label">Learning resources</p>
                <div className="space-y-2">
                  {detail.resources_detail.map((resource) => (
                    <a
                      key={resource.id}
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/30 px-3 py-2.5 transition hover:border-indigo-500/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-200">{resource.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {resource.provider} · {resource.type} · {resource.free ? 'Free' : 'Paid'} · verified{' '}
                          {resource.last_verified}
                        </p>
                      </div>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {detail.projects_detail?.length > 0 && (
              <section>
                <p className="label">Portfolio projects</p>
                <div className="space-y-2">
                  {detail.projects_detail.map((project) => (
                    <div key={project.id} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-100">{project.title}</p>
                        <span className="badge badge-slate">{project.level}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{project.description}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {project.stack.map((tech) => (
                          <span key={tech} className="chip text-[10px]">{tech}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-xl border border-slate-800 bg-slate-950/30 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Briefcase className="h-3.5 w-3.5 text-indigo-300" /> Outlook
              </p>
              <p className="text-[11px] leading-relaxed text-slate-500">{detail.outlook}</p>
            </section>

            <InfoNote>
              Role content is curated prototype information. Requirements vary by employer and region — always check
              live postings. Estimated learning hours are indicative.
            </InfoNote>
          </div>
        )}
      </Drawer>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            const first = roles[0];
            if (first) openRole(first.slug);
          }}
        >
          <Compass className="h-3.5 w-3.5" /> Open a sample role
        </button>
        <Link to="/app/graph" className="btn btn-ghost btn-sm">
          <Award className="h-3.5 w-3.5" /> Explore the graph
        </Link>
        <Link to="/app/assessment" className="btn btn-ghost btn-sm">
          <FolderKanban className="h-3.5 w-3.5" /> Take the assessment
        </Link>
      </div>
    </div>
  );
}
