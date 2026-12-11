import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ReactFlow, {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlowProvider,
  useReactFlow,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  Briefcase,
  Code2,
  Compass,
  FolderKanban,
  Lightbulb,
  Maximize2,
  Minus,
  Plus,
  Search,
  Target,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import {
  Alert,
  DemoBadge,
  Drawer,
  ErrorState,
  InfoNote,
  Loading,
  PageHeader,
  StatusBadge,
} from '../components/ui.jsx';
import { daysLabel, formatDate } from '../lib/format.js';

const TYPE_META = {
  interest: { icon: Lightbulb, border: 'border-indigo-500/40', bg: 'bg-indigo-500/10', text: 'text-indigo-300' },
  domain: { icon: Compass, border: 'border-cyan-500/40', bg: 'bg-cyan-500/10', text: 'text-cyan-300' },
  role: { icon: Target, border: 'border-violet-500/40', bg: 'bg-violet-500/10', text: 'text-violet-300' },
  skill: { icon: Code2, border: 'border-emerald-500/40', bg: 'bg-emerald-500/10', text: 'text-emerald-300' },
  project: { icon: FolderKanban, border: 'border-amber-500/40', bg: 'bg-amber-500/10', text: 'text-amber-300' },
  internship: { icon: Briefcase, border: 'border-rose-500/40', bg: 'bg-rose-500/10', text: 'text-rose-300' },
};

const TYPE_FILTERS = [
  { value: '', label: 'All' },
  { value: 'interest', label: 'Interests' },
  { value: 'domain', label: 'Domains' },
  { value: 'role', label: 'Roles' },
  { value: 'skill', label: 'Skills' },
  { value: 'project', label: 'Projects' },
  { value: 'internship', label: 'Internships' },
];

function CareerNode({ data }) {
  const meta = TYPE_META[data.kind] || TYPE_META.role;
  const Icon = meta.icon;
  return (
    <div
      className={`w-[228px] rounded-xl border px-3 py-2.5 shadow-lg shadow-black/30 backdrop-blur transition ${meta.border} ${meta.bg} ${
        data.matched ? 'ring-2 ring-indigo-300/80' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-slate-500" />
      <div className="flex items-center gap-1.5">
        <Icon className={`h-3.5 w-3.5 shrink-0 ${meta.text}`} />
        <span className="truncate text-xs font-semibold text-slate-100">{data.label}</span>
      </div>
      <p className="mt-0.5 truncate text-[10px] text-slate-400">{data.subtitle}</p>
      {data.kind === 'skill' && (
        <p className="mt-1 text-[9px] font-medium text-slate-500">
          Your level: {data.level}/3 · {data.status}
        </p>
      )}
      {data.kind === 'role' && data.missingCount > 0 && (
        <p className="mt-1 text-[9px] font-medium text-amber-300/90">{data.missingCount} skills to build</p>
      )}
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-slate-500" />
    </div>
  );
}

const nodeTypes = { career: CareerNode };

function ancestorsOf(ids, parentsMap) {
  const result = new Set();
  const queue = [...ids];
  while (queue.length) {
    const current = queue.pop();
    for (const parent of parentsMap.get(current) || []) {
      if (!result.has(parent)) {
        result.add(parent);
        queue.push(parent);
      }
    }
  }
  return result;
}

function GraphCanvas({ graph }) {
  const { updateProfile, user } = useAuth();
  const { fitView } = useReactFlow();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [collapsed, setCollapsed] = useState(new Set());
  const [selectedId, setSelectedId] = useState(null);
  const [settingTarget, setSettingTarget] = useState(false);
  const [notice, setNotice] = useState('');

  const nodeById = useMemo(() => new Map(graph.nodes.map((node) => [node.id, node])), [graph.nodes]);
  const childrenMap = useMemo(() => {
    const map = new Map();
    for (const edge of graph.edges) {
      if (!map.has(edge.source)) map.set(edge.source, []);
      map.get(edge.source).push(edge.target);
    }
    return map;
  }, [graph.edges]);
  const parentsMap = useMemo(() => {
    const map = new Map();
    for (const edge of graph.edges) {
      if (!map.has(edge.target)) map.set(edge.target, []);
      map.get(edge.target).push(edge.source);
    }
    return map;
  }, [graph.edges]);
  const incoming = useMemo(() => new Set(graph.edges.map((edge) => edge.target)), [graph.edges]);
  const roots = useMemo(
    () => graph.nodes.filter((node) => !incoming.has(node.id)).map((node) => node.id),
    [graph.nodes, incoming]
  );

  useEffect(() => {
    const initial = new Set(
      graph.nodes
        .filter((node) => node.type === 'role' || node.type === 'project')
        .map((node) => node.id)
    );
    setCollapsed(initial);
    const timer = setTimeout(() => fitView({ padding: 0.2, duration: 500 }), 150);
    return () => clearTimeout(timer);
  }, [graph, fitView]);

  const { matches, visibleIds } = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matchSet = new Set();
    if (needle) {
      for (const node of graph.nodes) {
        const haystack = `${node.label} ${node.subtitle} ${node.data?.description || ''} ${node.data?.name || ''}`.toLowerCase();
        if (haystack.includes(needle)) matchSet.add(node.id);
      }
    }
    const typeNodes = new Set(
      typeFilter ? graph.nodes.filter((node) => node.type === typeFilter).map((node) => node.id) : []
    );
    const focus = new Set([...matchSet, ...typeNodes]);
    const forceOpen = focus.size ? new Set([...focus, ...ancestorsOf(focus, parentsMap)]) : new Set();

    const visited = new Set();
    const stack = [...roots];
    while (stack.length) {
      const id = stack.pop();
      if (visited.has(id) || !nodeById.has(id)) continue;
      visited.add(id);
      const shouldOpen = !collapsed.has(id) || forceOpen.has(id);
      if (!shouldOpen) continue;
      for (const child of childrenMap.get(id) || []) {
        if (!visited.has(child)) stack.push(child);
      }
    }

    let finalVisible = visited;
    if (focus.size) {
      const allowed = new Set([...focus, ...ancestorsOf(focus, parentsMap)]);
      finalVisible = new Set([...visited].filter((id) => allowed.has(id)));
    }
    return { matches: matchSet, visibleIds: finalVisible };
  }, [query, typeFilter, collapsed, graph.nodes, nodeById, childrenMap, parentsMap, roots]);

  const flowNodes = useMemo(
    () =>
      graph.nodes
        .filter((node) => visibleIds.has(node.id))
        .map((node) => ({
          id: node.id,
          type: 'career',
          position: node.position,
          data: {
            ...node.data,
            kind: node.type,
            label: node.label,
            subtitle: node.subtitle,
            matched: matches.has(node.id),
            level: node.data?.level ?? 0,
            status: node.data?.status || '',
            missingCount: node.data?.missing_skills?.length || 0,
          },
        })),
    [graph.nodes, visibleIds, matches]
  );

  const flowEdges = useMemo(
    () =>
      graph.edges
        .filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target))
        .map((edge) => ({
          ...edge,
          type: 'smoothstep',
          style: { stroke: '#334155', strokeWidth: 1.2 },
          label:
            edge.label === 'build' || edge.label === 'can lead to' ? edge.label : undefined,
          labelStyle: { fill: '#64748b', fontSize: 9 },
          labelBgStyle: { fill: '#020617' },
          labelBgPadding: [4, 2],
        })),
    [graph.edges, visibleIds]
  );

  const selected = selectedId ? nodeById.get(selectedId) : null;

  const toggleCollapse = (id) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setCollapsed(new Set());
  const collapseAll = () => {
    setCollapsed(
      new Set(graph.nodes.filter((node) => (childrenMap.get(node.id) || []).length > 0).map((node) => node.id))
    );
  };

  const goToRoleNode = (slug) => {
    const target = `role:${slug}`;
    if (nodeById.has(target)) {
      setSelectedId(target);
      setQuery('');
      setTypeFilter('');
    }
  };

  const setTargetRole = async () => {
    if (!selected?.data?.slug) return;
    setSettingTarget(true);
    try {
      await updateProfile({ target_role: selected.data.slug });
      setNotice(`${selected.data.title} is now your target role.`);
    } catch (err) {
      setNotice(err.message);
    } finally {
      setSettingTarget(false);
    }
  };

  const renderNodeDetail = () => {
    if (!selected) return null;
    const data = selected.data || {};
    const kind = selected.type;
    const isCollapsed = collapsed.has(selected.id);
    const hasChildren = (childrenMap.get(selected.id) || []).length > 0;
    return (
      <>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${kind === 'role' ? 'badge-indigo' : kind === 'skill' ? 'badge-emerald' : kind === 'internship' ? 'badge-rose' : 'badge-slate'}`}>
            {kind}
          </span>
          {kind === 'internship' && <DemoBadge />}
          <span className="text-[11px] text-slate-500">{selected.subtitle}</span>
        </div>
        <h3 className="mt-2 text-xl font-bold text-white">{selected.label}</h3>
        {data.description && <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{data.description}</p>}
        {notice && <Alert type="info" className="mt-3">{notice}</Alert>}

        {kind === 'role' && (
          <>
            <section className="mt-5">
              <p className="label">Skill gap</p>
              <div className="flex flex-wrap gap-1.5">
                {data.skills?.map((skill) => (
                  <span
                    key={skill.name}
                    className={`chip text-[11px] ${
                      data.missing_skills?.includes(skill.name) ? 'border-rose-500/40 text-rose-200' : 'border-emerald-500/30 text-emerald-200'
                    }`}
                  >
                    {skill.name}
                    <span className="text-slate-500">· {skill.priority}</span>
                  </span>
                ))}
              </div>
            </section>
            <section className="mt-4">
              <p className="label">Prerequisites</p>
              <ul className="space-y-1 text-xs text-slate-400">
                {data.prerequisites?.map((item) => <li key={item}>• {item}</li>)}
              </ul>
            </section>
            <section className="mt-4">
              <p className="label">Growth path</p>
              <ol className="space-y-1 text-xs text-slate-300">
                {data.growth_path?.map((item, index) => (
                  <li key={item}>
                    <span className="mr-1.5 text-indigo-300">{index + 1}.</span>
                    {item}
                  </li>
                ))}
              </ol>
            </section>
            {data.related?.length > 0 && (
              <section className="mt-4">
                <p className="label">Related careers</p>
                <div className="flex flex-wrap gap-1.5">
                  {graph.nodes
                    .filter((node) => node.type === 'role' && data.related.includes(node.label))
                    .map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        className="chip hover:border-indigo-400/50"
                        onClick={() => setSelectedId(node.id)}
                      >
                        {node.label}
                      </button>
                    ))}
                </div>
              </section>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={setTargetRole} disabled={settingTarget}>
                <Target className="h-3.5 w-3.5" />
                {user?.target_role === data.slug ? 'Target role set' : 'Set as target role'}
              </button>
              <Link to={`/app/explorer?role=${data.slug}`} className="btn btn-secondary btn-sm">
                Full role profile
              </Link>
            </div>
          </>
        )}

        {kind === 'skill' && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Your level</p>
                <p className="mt-1 text-lg font-bold text-white">{data.level}/3</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-500">Status</p>
                <p className="mt-1"><StatusBadge status={data.status} /></p>
              </div>
            </div>
            <section className="mt-4">
              <p className="label">Used by roles</p>
              <div className="flex flex-wrap gap-1.5">
                {data.used_by?.map((role) => (
                  <span key={role} className="chip text-[11px]">{role}</span>
                ))}
              </div>
            </section>
          </>
        )}

        {kind === 'project' && (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="badge badge-slate">{data.level}</span>
              {data.stack?.map((tech) => <span key={tech} className="chip text-[10px]">{tech}</span>)}
            </div>
            <section className="mt-4">
              <p className="label">Features</p>
              <ul className="space-y-1 text-xs text-slate-300">
                {data.features?.map((feature) => <li key={feature}>• {feature}</li>)}
              </ul>
            </section>
            <section className="mt-4">
              <p className="label">Build steps</p>
              <ol className="space-y-1 text-xs text-slate-400">
                {data.steps?.map((step, index) => (
                  <li key={step} className="flex gap-2">
                    <span className="font-semibold text-indigo-300">{index + 1}.</span> {step}
                  </li>
                ))}
              </ol>
            </section>
            {data.used_by?.length > 0 && (
              <section className="mt-4">
                <p className="label">Relevant roles</p>
                <p className="text-xs text-slate-400">{data.used_by.join(' · ')}</p>
              </section>
            )}
          </>
        )}

        {kind === 'internship' && (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="badge badge-emerald">{data.match_percent}% match</span>
              <span className="badge badge-slate">{data.status}</span>
              {data.remote && <span className="badge badge-indigo">Remote</span>}
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {data.company} · {data.location || 'Location not listed'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Deadline: {data.deadline ? `${formatDate(data.deadline)} (${daysLabel(data.days_left)})` : 'not listed'}
            </p>
            <section className="mt-4">
              <p className="label">Skills required</p>
              <div className="flex flex-wrap gap-1.5">
                {data.skills?.map((skill) => (
                  <span key={skill} className={`chip text-[11px] ${data.missing_skills?.includes(skill) ? 'border-rose-500/40 text-rose-200' : 'border-emerald-500/30 text-emerald-200'}`}>
                    {skill}
                  </span>
                ))}
              </div>
            </section>
            <a href={data.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm mt-4">
              Apply on employer site
            </a>
          </>
        )}

        {kind === 'domain' && (
          <>
            <section className="mt-4">
              <p className="label">Roles in this domain</p>
              <div className="flex flex-wrap gap-1.5">
                {data.roles?.map((role) => (
                  <span key={role} className="chip text-[11px]">{role}</span>
                ))}
              </div>
            </section>
            <section className="mt-4">
              <p className="label">Skills used</p>
              <div className="flex flex-wrap gap-1.5">
                {data.skills?.slice(0, 12).map((skill) => (
                  <span key={skill} className="chip text-[11px]">{skill}</span>
                ))}
              </div>
            </section>
          </>
        )}

        {kind === 'interest' && (
          <section className="mt-4">
            <p className="label">Related domains</p>
            <div className="flex flex-wrap gap-1.5">
              {data.related_domains?.map((domain) => (
                <span key={domain} className="chip text-[11px]">{domain}</span>
              ))}
            </div>
          </section>
        )}

        {data.resources?.length > 0 && (
          <section className="mt-4">
            <p className="label">Learning resources</p>
            <div className="space-y-1.5">
              {data.resources.map((resource) => (
                <a
                  key={resource.id || resource.title}
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/30 px-3 py-2 text-xs text-slate-300 transition hover:border-indigo-500/40"
                >
                  <span className="truncate">{resource.title}</span>
                  <span className="shrink-0 text-[10px] text-slate-500">{resource.free ? 'Free' : 'Paid'}</span>
                </a>
              ))}
            </div>
          </section>
        )}

        {data.next_steps?.length > 0 && (
          <section className="mt-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3">
            <p className="mb-1 text-xs font-semibold text-indigo-200">Recommended next steps</p>
            <ul className="space-y-1 text-[11px] leading-relaxed text-slate-400">
              {data.next_steps.map((step) => <li key={step}>• {step}</li>)}
            </ul>
          </section>
        )}

        {hasChildren && (
          <button
            type="button"
            className="btn btn-secondary btn-sm mt-5"
            onClick={() => toggleCollapse(selected.id)}
          >
            {isCollapsed ? <Plus className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
            {isCollapsed ? 'Expand branch' : 'Collapse branch'}
          </button>
        )}
        <InfoNote className="mt-4">
          Career graph content is curated prototype data. Skill gap uses the levels saved in your profile.
        </InfoNote>
      </>
    );
  };

  return (
    <>
      <div className="mb-3 flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              className="input pl-9"
              placeholder="Search the graph — Python, Data Analyst, Figma…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TYPE_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={`chip ${typeFilter === filter.value ? 'chip-active' : ''}`}
                onClick={() => setTypeFilter(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500">
            {flowNodes.length} nodes · {flowEdges.length} links visible
          </span>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button type="button" className="btn btn-ghost btn-sm" onClick={expandAll}>
              <Plus className="h-3.5 w-3.5" /> Expand all
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={collapseAll}>
              <Minus className="h-3.5 w-3.5" /> Collapse all
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fitView({ padding: 0.2, duration: 400 })}
            >
              <Maximize2 className="h-3.5 w-3.5" /> Fit view
            </button>
          </div>
        </div>
      </div>

      <div className="h-[620px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/60">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          onNodeClick={(_, node) => {
            setSelectedId(node.id);
            setNotice('');
          }}
          onNodeDoubleClick={(_, node) => toggleCollapse(node.id)}
          onPaneClick={() => setSelectedId(null)}
          fitView
          minZoom={0.15}
          maxZoom={1.6}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#1e293b" gap={22} size={1} />
          <Controls className="!border-slate-700 !bg-slate-900 !text-slate-300" />
          <MiniMap
            nodeColor={(node) => {
              const kind = node.data?.kind;
              return (
                { interest: '#818cf8', domain: '#22d3ee', role: '#a78bfa', skill: '#34d399', project: '#fbbf24', internship: '#fb7185' }[kind] ||
                '#64748b'
              );
            }}
            maskColor="rgba(2,6,23,0.75)"
            className="!bg-slate-900"
          />
        </ReactFlow>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
        {Object.entries(TYPE_META).map(([kind, meta]) => (
          <span key={kind} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${meta.text.replace('text', 'bg')}`} />
            <span className="capitalize">{kind === 'interest' ? 'interest' : kind}</span>
          </span>
        ))}
        <span className="ml-auto">Drag to reposition · scroll to zoom · click a node for details</span>
      </div>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.label || 'Node detail'}
        subtitle={selected?.subtitle}
      >
        {renderNodeDetail()}
      </Drawer>
    </>
  );
}

export default function GraphPage() {
  const [graph, setGraph] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/graph');
      setGraph(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Interactive Career Graph"
        title="See how everything connects"
        subtitle="Interests lead to domains, roles, skills, projects, and internships. Expand branches, filter by type, and open any node for prerequisites, gaps, and next steps."
        badge={<DemoBadge />}
      />
      {loading && <Loading label="Building your career graph…" />}
      {error && <ErrorState message={error} onRetry={load} />}
      {graph && (
        <ReactFlowProvider>
          <GraphCanvas graph={graph} />
        </ReactFlowProvider>
      )}
    </div>
  );
}
