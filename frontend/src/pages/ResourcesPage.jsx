import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Code2,
  ExternalLink,
  FileText,
  FolderKanban,
  GraduationCap,
  List,
  Loader2,
  Newspaper,
  Play,
  Search,
  Video,
} from 'lucide-react';
import { api } from '../lib/api.js';
import {
  Alert,
  DemoBadge,
  EmptyState,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  StatusBadge,
} from '../components/ui.jsx';
import { titleCase } from '../lib/format.js';

const TYPE_ICONS = {
  video: Video,
  playlist: Play,
  course: GraduationCap,
  docs: FileText,
  article: Newspaper,
  guide: BookOpen,
  practice: Code2,
  'project-tutorial': FolderKanban,
  default: List,
};

function ResourceCard({ resource, onToggleSave, onUpdate }) {
  const [status, setStatus] = useState(resource.save_status || 'Not Started');
  const [notes, setNotes] = useState(resource.notes || '');
  const [busy, setBusy] = useState(false);
  const Icon = TYPE_ICONS[resource.type] || TYPE_ICONS.default;

  useEffect(() => {
    setStatus(resource.save_status || 'Not Started');
    setNotes(resource.notes || '');
  }, [resource.id, resource.saved, resource.save_status, resource.notes]);

  const save = async (patch) => {
    setBusy(true);
    try {
      await onUpdate(resource, patch);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/10 ring-1 ring-inset ring-indigo-500/20">
          <Icon className="h-4 w-4 text-indigo-300" />
        </span>
        <button
          type="button"
          onClick={() => onToggleSave(resource)}
          className={`rounded-lg p-1.5 transition ${
            resource.saved ? 'text-indigo-300 hover:bg-indigo-500/10' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'
          }`}
          aria-label={resource.saved ? 'Remove saved resource' : 'Save resource'}
          title={resource.saved ? 'Remove from saved' : 'Save resource'}
        >
          {resource.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="badge badge-slate">{titleCase(resource.type)}</span>
        <span className="badge badge-indigo">{titleCase(resource.difficulty)}</span>
        <span className={`badge ${resource.free ? 'badge-emerald' : 'badge-amber'}`}>
          {resource.free ? 'Free' : 'Paid'}
        </span>
        {resource.demo && <DemoBadge label="Demo" />}
      </div>

      <h2 className="mt-2 text-sm font-semibold leading-snug text-slate-100">{resource.title}</h2>
      <p className="mt-0.5 text-[11px] text-slate-500">
        {resource.provider} · verified {resource.last_verified || '—'}
      </p>
      <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-slate-400">{resource.description}</p>

      <div className="mt-2 flex flex-wrap gap-1">
        {resource.skills?.slice(0, 4).map((skill) => (
          <span key={skill} className="chip text-[10px]">{skill}</span>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
        <a
          href={resource.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
        >
          Open resource <ExternalLink className="h-3 w-3" />
        </a>
        {resource.saved && <StatusBadge status={resource.save_status} />}
      </div>

      {resource.saved && (
        <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div>
            <label className="label" htmlFor={`status-${resource.id}`}>Tracking status</label>
            <select
              id={`status-${resource.id}`}
              className="input py-1.5 text-xs"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                save({ status: event.target.value, notes });
              }}
              disabled={busy}
            >
              {['Not Started', 'In Progress', 'Completed'].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor={`notes-${resource.id}`}>Personal notes</label>
            <textarea
              id={`notes-${resource.id}`}
              className="textarea min-h-[70px] text-xs"
              placeholder="Key takeaways, timestamps, questions…"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm mt-1.5 w-full"
              onClick={() => save({ status, notes })}
              disabled={busy}
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <BookmarkCheck className="h-3 w-3" />}
              Save note
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function ResourcesPage() {
  const [meta, setMeta] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [domain, setDomain] = useState('');
  const [free, setFree] = useState('');
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    api
      .get('/resources/meta')
      .then(setMeta)
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (type) params.set('type', type);
      if (difficulty) params.set('difficulty', difficulty);
      if (domain) params.set('domain', domain);
      if (free) params.set('free', free);
      if (tab === 'saved') params.set('saved_only', 'true');
      const data = await api.get(`/resources?${params.toString()}`);
      setItems(data.items || []);
      setSavedCount(data.saved_count || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [query, type, difficulty, domain, free, tab]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const toggleSave = async (resource) => {
    try {
      if (resource.saved) {
        await api.del(`/resources/${resource.id}/save`);
      } else {
        await api.post(`/resources/${resource.id}/save`, { status: 'Not Started', notes: '' });
      }
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateResource = async (resource, patch) => {
    try {
      await api.post(`/resources/${resource.id}/save`, {
        status: patch.status ?? resource.save_status ?? 'Not Started',
        notes: patch.notes ?? resource.notes ?? '',
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const activeFilters = useMemo(
    () => Boolean(query.trim() || type || difficulty || domain || free || tab === 'saved'),
    [query, type, difficulty, domain, free, tab]
  );

  const clearFilters = () => {
    setQuery('');
    setType('');
    setDifficulty('');
    setDomain('');
    setFree('');
    setTab('all');
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader
        eyebrow="Learning Resource Hub"
        title="Curated learning, tracked"
        subtitle="Search by skill or title, filter by type, difficulty, domain, and cost. Save resources, add notes, and track status."
        badge={<DemoBadge />}
      />

      <section className="card card-pad space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className="input pl-9"
              placeholder="Search by title, provider, or skill…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="flex rounded-lg border border-slate-800 bg-slate-950/60 p-1">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              All resources
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === 'saved' ? 'bg-slate-800 text-white' : 'text-slate-400'}`}
            >
              Saved{savedCount ? ` (${savedCount})` : ''}
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select className="input" value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter by type">
            <option value="">All types</option>
            {(meta?.types || []).map((value) => (
              <option key={value} value={value}>{titleCase(value)}</option>
            ))}
          </select>
          <select className="input" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} aria-label="Filter by difficulty">
            <option value="">All difficulties</option>
            {(meta?.difficulties || []).map((value) => (
              <option key={value} value={value}>{titleCase(value)}</option>
            ))}
          </select>
          <select className="input" value={domain} onChange={(event) => setDomain(event.target.value)} aria-label="Filter by domain">
            <option value="">All domains</option>
            {(meta?.domains || []).map((value) => (
              <option key={value.id} value={value.id}>{value.name}</option>
            ))}
          </select>
          <select className="input" value={free} onChange={(event) => setFree(event.target.value)} aria-label="Filter by cost">
            <option value="">Free & paid</option>
            <option value="true">Free only</option>
            <option value="false">Paid only</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">{items.length} resources shown</span>
          {activeFilters && (
            <button type="button" className="link text-xs" onClick={clearFilters}>
              Clear filters
            </button>
          )}
          <InfoNote className="ml-auto">
            Curated demo links. Verify availability and pricing with the provider.
          </InfoNote>
        </div>
      </section>

      {error && <Alert type="error" onClose={() => setError('')}>{error}</Alert>}
      {loading && <Loading label="Loading resources…" />}
      {!loading && items.length === 0 && (
        <EmptyState
          icon={BookOpen}
          title={tab === 'saved' ? 'No saved resources yet' : 'No resources match those filters'}
          description={
            tab === 'saved'
              ? 'Save a resource using the bookmark icon to track notes and status.'
              : 'Try a broader search or clear the filters.'
          }
        >
          {activeFilters && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </EmptyState>
      )}
      {!loading && items.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              onToggleSave={toggleSave}
              onUpdate={updateResource}
            />
          ))}
        </div>
      )}
    </div>
  );
}
