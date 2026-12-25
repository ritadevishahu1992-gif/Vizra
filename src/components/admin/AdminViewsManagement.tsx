import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminFetch,
  formatShortDateTime,
  hasAdminPermission,
  type AdminSessionUser,
} from '../../utils/adminApi';
import {
  AdminCard,
  ConfirmationDialog,
  ErrorState,
  InfoBanner,
  PermissionGuard,
  SectionHeader,
  StatusIndicator,
} from './AdminUI';
import { DataTable, type DataTableColumn } from './DataTable';

// ============================================================================
// 1. USER MANAGEMENT CENTER
// ============================================================================

interface AdminUserRow {
  uid: string;
  email: string | null;
  displayName: string;
  emailVerified: boolean;
  providers: string[];
  status: 'active' | 'suspended' | 'disabled';
  planId: string;
  creditsUsed: number;
  projectSubmissionsCount: number;
  adminRole: string | null;
  createdAt: string;
  lastSignInAt: string | null;
}

export const AdminUsersView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [available, setAvailable] = useState(true);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    uid: string;
    email: string;
    action: 'suspend' | 'restore' | 'disable';
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const canManage = hasAdminPermission(session, 'users:manage');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        perPage: '25',
        status: statusFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await adminFetch<any>(`/api/admin/users?${qs.toString()}`);
      setAvailable(Boolean(res.available));
      setUnavailableReason(res.reason || null);
      setUsers(res.users || []);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotal(res.pagination?.total || 0);
    } catch (err: any) {
      setError(err?.message || 'Unable to fetch user directory.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openUserDetail = async (uid: string) => {
    try {
      const res = await adminFetch<any>(`/api/admin/users/${encodeURIComponent(uid)}`);
      setSelectedUser(res.user);
    } catch (err: any) {
      setError(err?.message || 'Failed to load user details.');
    }
  };

  const confirmUserAction = async (reason: string) => {
    if (!actionTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/users/${encodeURIComponent(actionTarget.uid)}/action`, {
        method: 'POST',
        body: { action: actionTarget.action, reason, confirmed: true },
      });
      setActionTarget(null);
      setSelectedUser(null);
      await loadUsers();
    } catch (err: any) {
      setError(err?.message || 'User action failed.');
    } finally {
      setBusy(false);
    }
  };

  const columns: DataTableColumn<AdminUserRow>[] = [
    {
      key: 'user',
      header: 'User',
      render: (u) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{u.displayName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {u.email || 'No email'} · <span className="font-mono">{u.uid.slice(0, 8)}…</span>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <StatusIndicator
          status={u.status === 'active' ? 'online' : u.status === 'suspended' ? 'warning' : 'offline'}
          label={u.status === 'active' ? 'Active' : u.status === 'suspended' ? 'Suspended' : 'Disabled'}
        />
      ),
    },
    {
      key: 'verified',
      header: 'Verified',
      render: (u) =>
        u.emailVerified ? (
          <StatusIndicator compact status="approved" label="Verified" />
        ) : (
          <StatusIndicator compact status="pending" label="Pending" />
        ),
    },
    {
      key: 'plan',
      header: 'Plan',
      render: (u) => <span className="capitalize font-medium">{u.planId}</span>,
    },
    {
      key: 'projects',
      header: 'Projects',
      render: (u) => <span className="tabular-nums">{u.projectSubmissionsCount}</span>,
    },
    {
      key: 'created',
      header: 'Registered',
      render: (u) => <span className="whitespace-nowrap">{formatShortDateTime(u.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => void openUserDetail(u.uid)}
            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/10"
          >
            Inspect
          </button>
          {canManage && u.status === 'active' && (
            <button
              type="button"
              onClick={() =>
                setActionTarget({ uid: u.uid, email: u.email || u.uid, action: 'suspend' })
              }
              className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              Suspend
            </button>
          )}
          {canManage && u.status !== 'active' && (
            <button
              type="button"
              onClick={() =>
                setActionTarget({ uid: u.uid, email: u.email || u.uid, action: 'restore' })
              }
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
            >
              Restore
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PermissionGuard session={session} permission="users:read">
      <SectionHeader
        title="User Management"
        description="Search registered Supabase accounts, inspect permitted activity, and manage account status with audit logging."
        actions={
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={loadUsers} />}

      {!available && unavailableReason && (
        <InfoBanner tone="warning" className="mb-4">
          <strong>Live directory awaiting configuration:</strong> {unavailableReason}
        </InfoBanner>
      )}

      <DataTable
        data={users}
        columns={columns}
        rowKey={(u) => u.uid}
        searchValue={search}
        onSearchChange={(val) => {
          setPage(1);
          setSearch(val);
        }}
        searchPlaceholder="Search name, email, or user ID..."
        loading={loading}
        page={page}
        totalPages={totalPages}
        totalItems={total}
        onPageChange={setPage}
        onRowClick={(u) => void openUserDetail(u.uid)}
        emptyMessage={
          available
            ? 'No users match the current filter.'
            : 'Connect SUPABASE_SERVICE_ROLE_KEY on the server to populate the live user directory.'
        }
        filters={
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="disabled">Disabled</option>
          </select>
        }
      />

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {selectedUser.email || 'User Account'}
                </h2>
                <p className="font-mono text-[11px] text-slate-500">{selectedUser.uid}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
                <div className="text-slate-500">Status</div>
                <div className="mt-1 font-semibold capitalize">{selectedUser.status}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
                <div className="text-slate-500">Plan</div>
                <div className="mt-1 font-semibold capitalize">{selectedUser.planId}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
                <div className="text-slate-500">Registered</div>
                <div className="mt-1 font-medium">{formatShortDateTime(selectedUser.createdAt)}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
                <div className="text-slate-500">Last Sign-In</div>
                <div className="mt-1 font-medium">{formatShortDateTime(selectedUser.lastSignInAt)}</div>
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Project Submissions ({selectedUser.projects?.length || 0})
              </h3>
              {(selectedUser.projects || []).length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">No project submissions.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {selectedUser.projects.map((p: any) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 dark:bg-white/[0.04]"
                    >
                      <span className="truncate font-medium">{p.title}</span>
                      <span className="capitalize text-slate-500">{p.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(actionTarget)}
        title={`${actionTarget?.action === 'restore' ? 'Restore' : actionTarget?.action === 'disable' ? 'Disable' : 'Suspend'} Account`}
        description={`This will ${actionTarget?.action} account "${actionTarget?.email}". The action is synced with Supabase Auth (when configured) and permanently recorded in the audit log.`}
        confirmLabel={actionTarget?.action === 'restore' ? 'Restore Account' : 'Confirm Action'}
        destructive={actionTarget?.action !== 'restore'}
        busy={busy}
        onConfirm={confirmUserAction}
        onClose={() => setActionTarget(null)}
      />
    </PermissionGuard>
  );
};

// ============================================================================
// 2. PROJECT MANAGEMENT
// ============================================================================

interface AdminProjectRow {
  id: string;
  ownerUid: string;
  title: string;
  category: string;
  description: string;
  notes: string;
  status: 'submitted' | 'in_review' | 'approved' | 'rejected' | 'changes_requested' | 'archived';
  submittedAt: string;
  moderatorNotes: Array<{ id: string; author: string; text: string; createdAt: string }>;
  reviewHistory: Array<{
    id: string;
    action: string;
    fromStatus: string;
    toStatus: string;
    actor: string;
    reason?: string;
    timestamp: string;
  }>;
}

export const AdminProjectsView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [projects, setProjects] = useState<AdminProjectRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminProjectRow | null>(null);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  const canModerate = hasAdminPermission(session, 'projects:moderate');

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await adminFetch<{ projects: AdminProjectRow[] }>(
        `/api/admin/projects?${qs.toString()}`
      );
      setProjects(res.projects || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load project submissions.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const updateProject = async (id: string, status?: string, noteText?: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch<{ project: AdminProjectRow }>(
        `/api/admin/projects/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          body: {
            ...(status ? { status } : {}),
            ...(noteText?.trim() ? { comment: noteText.trim() } : {}),
          },
        }
      );
      setSelected(res.project);
      setComment('');
      await loadProjects();
    } catch (err: any) {
      setError(err?.message || 'Failed to update project.');
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (s: string) => {
    const map: Record<string, { kind: any; label: string }> = {
      submitted: { kind: 'pending', label: 'Submitted' },
      in_review: { kind: 'info', label: 'In Review' },
      approved: { kind: 'approved', label: 'Approved' },
      rejected: { kind: 'rejected', label: 'Rejected' },
      changes_requested: { kind: 'warning', label: 'Changes Requested' },
      archived: { kind: 'neutral', label: 'Archived' },
    };
    const m = map[s] || { kind: 'neutral', label: s };
    return <StatusIndicator status={m.kind} label={m.label} />;
  };

  const columns: DataTableColumn<AdminProjectRow>[] = [
    {
      key: 'title',
      header: 'Project',
      render: (p) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{p.title}</div>
          <div className="line-clamp-1 text-[11px] text-slate-500">{p.description}</div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (p) => <span className="capitalize">{p.category}</span>,
    },
    {
      key: 'creator',
      header: 'Creator ID',
      render: (p) => <span className="font-mono text-[11px]">{p.ownerUid.slice(0, 10)}…</span>,
    },
    {
      key: 'status',
      header: 'Review Status',
      render: (p) => statusBadge(p.status),
    },
    {
      key: 'date',
      header: 'Submitted',
      render: (p) => <span className="whitespace-nowrap">{formatShortDateTime(p.submittedAt)}</span>,
    },
  ];

  return (
    <PermissionGuard session={session} permission="projects:read">
      <SectionHeader
        title="Project Submissions"
        description="Synchronized directly with VIZRA's existing submissions store (data/submissions_store.json). No duplicate submission database."
        actions={
          <button
            type="button"
            onClick={() => void loadProjects()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {error && <ErrorState message={error} onRetry={loadProjects} />}

      <DataTable
        data={projects}
        columns={columns}
        rowKey={(p) => p.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search title, description, or ID..."
        loading={loading}
        onRowClick={(p) => setSelected(p)}
        emptyMessage="No project submissions found in data/submissions_store.json."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="in_review">In Review</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived</option>
          </select>
        }
      />

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selected.title}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {statusBadge(selected.status)}
                  <span>· {selected.category}</span>
                  <span>· Submitted {formatShortDateTime(selected.submittedAt)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-4 rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700 dark:bg-white/[0.04] dark:text-slate-300">
              {selected.description}
            </p>

            {canModerate && (
              <div className="mt-4 flex flex-wrap gap-2">
                {(
                  [
                    ['approved', 'Approve', 'bg-emerald-600 text-white hover:bg-emerald-700'],
                    ['in_review', 'Mark In Review', 'bg-blue-600 text-white hover:bg-blue-700'],
                    ['changes_requested', 'Request Changes', 'bg-amber-600 text-white hover:bg-amber-700'],
                    ['rejected', 'Reject', 'bg-[#DC143C] text-white hover:bg-[#B91032]'],
                    ['archived', 'Archive', 'bg-slate-600 text-white hover:bg-slate-700'],
                  ] as const
                ).map(([st, label, cls]) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy || selected.status === st}
                    onClick={() => void updateProject(selected.id, st)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${cls}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {canModerate && (
              <div className="mt-5">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Add Moderator Note
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Internal review note..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy || !comment.trim()}
                    onClick={() => void updateProject(selected.id, undefined, comment)}
                    className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 dark:bg-[#DC143C]"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">Moderator Notes</h3>
                <div className="mt-2 space-y-2">
                  {(selected.moderatorNotes || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No notes yet.</p>
                  ) : (
                    selected.moderatorNotes.map((n) => (
                      <div key={n.id} className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-white/[0.04]">
                        <div className="text-slate-700 dark:text-slate-200">{n.text}</div>
                        <div className="mt-1 text-[10px] text-slate-400">
                          {n.author} · {formatShortDateTime(n.createdAt)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">Review History</h3>
                <div className="mt-2 space-y-2">
                  {(selected.reviewHistory || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No status changes recorded.</p>
                  ) : (
                    selected.reviewHistory.map((h) => (
                      <div key={h.id} className="rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-white/[0.04]">
                        <div className="font-medium text-slate-700 dark:text-slate-200">
                          {h.fromStatus} → {h.toStatus}
                        </div>
                        <div className="mt-1 text-[10px] text-slate-400">
                          {h.actor} · {formatShortDateTime(h.timestamp)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 3. CONTENT MANAGEMENT (BLOG + SEO/GEO + KNOWLEDGE CONSOLES)
// ============================================================================

export const AdminContentView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [articles, setArticles] = useState<any[]>([]);
  const [translationSummary, setTranslationSummary] = useState<any | null>(null);
  const [knowledge, setKnowledge] = useState<any | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'AI Foundations', description: '', body: '' });
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canManage = hasAdminPermission(session, 'content:manage');

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [artRes, knowRes] = await Promise.all([
        adminFetch<any>(`/api/admin/content/articles${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`),
        adminFetch<any>('/api/admin/content/knowledge'),
      ]);
      setArticles(artRes.articles || []);
      setTranslationSummary(artRes.translationSummary || null);
      setKnowledge(knowRes || null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load content catalog.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await adminFetch('/api/admin/content/articles', {
        method: 'POST',
        body: form,
      });
      setShowCreate(false);
      setForm({ title: '', category: 'AI Foundations', description: '', body: '' });
      setSuccessMsg('Article published to the VIZRA blog catalog.');
      await loadContent();
    } catch (err: any) {
      setError(err?.message || 'Unable to publish article.');
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<any>[] = [
    {
      key: 'title',
      header: 'Article & SEO Slug',
      render: (a) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{a.title}</div>
          <div className="font-mono text-[11px] text-slate-400">/blog/{a.slug}</div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (a) => a.category },
    { key: 'author', header: 'Author', render: (a) => a.author },
    { key: 'published', header: 'Published', render: (a) => a.publishedAt || '—' },
    {
      key: 'link',
      header: 'Preview',
      render: (a) => (
        <a
          href={`/blog/${a.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#DC143C] hover:underline"
        >
          Open <ExternalLink className="h-3 w-3" />
        </a>
      ),
    },
  ];

  return (
    <PermissionGuard session={session} permission="content:read">
      <SectionHeader
        title="Content Management"
        description="Unified blog articles, SEO/GEO metadata, multilingual publishing queue, and knowledge database overview."
        actions={
          <>
            <a
              href="/admin/translations"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            >
              Translations Console <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="/admin/knowledge"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
            >
              Knowledge Console <ExternalLink className="h-3 w-3" />
            </a>
            {canManage && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
              >
                <Plus className="h-3.5 w-3.5" /> New Article
              </button>
            )}
          </>
        }
      />

      {successMsg && (
        <InfoBanner tone="success" className="mb-4">
          {successMsg}
        </InfoBanner>
      )}
      {error && <ErrorState message={error} onRetry={loadContent} />}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <AdminCard className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Published Articles</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {translationSummary?.totalArticles ?? articles.length}
          </div>
        </AdminCard>
        <AdminCard className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Supported Languages</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {translationSummary?.totalLanguages ?? '—'}
          </div>
        </AdminCard>
        <AdminCard className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Knowledge Models</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {knowledge?.counts?.models ?? '—'}
          </div>
        </AdminCard>
        <AdminCard className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Pending Translations</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {translationSummary?.totalPending ?? 0}
          </div>
        </AdminCard>
      </div>

      <DataTable
        data={articles}
        columns={columns}
        rowKey={(a) => a.slug}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search articles by title, slug, or category..."
        loading={loading}
      />

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handlePublish}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Publish New Blog Article
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Title (SEO Heading)
                </label>
                <input
                  required
                  minLength={5}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Meta Description
                </label>
                <textarea
                  required
                  minLength={15}
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Article Body (paragraphs separated by blank lines)
                </label>
                <textarea
                  required
                  minLength={30}
                  rows={5}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
              >
                {saving ? 'Publishing...' : 'Publish Article'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 4. ANNOUNCEMENTS
// ============================================================================

export const AdminAnnouncementsView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: '',
    summary: '',
    category: 'feature',
    status: 'published',
    targetAudience: 'all',
    isNewFeature: true,
    expiresAt: '',
  });
  const [saving, setSaving] = useState(false);

  const canManage = hasAdminPermission(session, 'announcements:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ announcements: any[] }>('/api/admin/announcements');
      setItems(res.announcements || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: form,
      });
      setShowModal(false);
      setForm({
        title: '',
        summary: '',
        category: 'feature',
        status: 'published',
        targetAudience: 'all',
        isNewFeature: true,
        expiresAt: '',
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to create announcement.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (id: string, nextStatus: string) => {
    await adminFetch(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    await load();
  };

  const deleteItem = async (id: string) => {
    await adminFetch(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await load();
  };

  const columns: DataTableColumn<any>[] = [
    {
      key: 'title',
      header: 'Announcement',
      render: (a) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{a.title}</div>
          <div className="line-clamp-1 text-[11px] text-slate-500">{a.summary}</div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (a) => <span className="capitalize">{a.category}</span> },
    { key: 'audience', header: 'Audience', render: (a) => <span className="capitalize">{a.targetAudience}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (a) => (
        <StatusIndicator
          status={a.status === 'published' ? 'online' : a.status === 'scheduled' ? 'info' : 'neutral'}
          label={a.status}
        />
      ),
    },
    { key: 'created', header: 'Created', render: (a) => formatShortDateTime(a.createdAt) },
    {
      key: 'actions',
      header: 'Actions',
      render: (a) =>
        canManage ? (
          <div className="flex items-center gap-1.5">
            {a.status !== 'published' ? (
              <button
                type="button"
                onClick={() => void toggleStatus(a.id, 'published')}
                className="rounded-lg border border-emerald-200 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300"
              >
                Publish
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void toggleStatus(a.id, 'archived')}
                className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300"
              >
                Archive
              </button>
            )}
            <button
              type="button"
              onClick={() => void deleteItem(a.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
              aria-label="Delete announcement"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <PermissionGuard session={session} permission="announcements:read">
      <SectionHeader
        title="Platform Announcements"
        description="Publish updates, feature launches, maintenance notices, and target specific audiences."
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC143C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91032]"
            >
              <Megaphone className="h-3.5 w-3.5" /> New Announcement
            </button>
          )
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      <DataTable
        data={items}
        columns={columns}
        rowKey={(a) => a.id}
        loading={loading}
        emptyMessage="No announcements created yet. Click New Announcement to publish one."
      />

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Create Announcement
              </h2>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <input
                required
                minLength={3}
                placeholder="Announcement headline"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <textarea
                required
                minLength={8}
                rows={3}
                placeholder="Short summary..."
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#DC143C] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                >
                  <option value="feature">Feature</option>
                  <option value="update">Update</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="security">Security</option>
                  <option value="general">General</option>
                </select>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                >
                  <option value="published">Publish Now</option>
                  <option value="draft">Save as Draft</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.targetAudience}
                  onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                >
                  <option value="all">All Visitors</option>
                  <option value="authenticated">Signed-in Users</option>
                  <option value="pro">Pro Plan</option>
                  <option value="admins">Admins Only</option>
                </select>
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
                  <input
                    type="checkbox"
                    checked={form.isNewFeature}
                    onChange={(e) => setForm({ ...form, isNewFeature: e.target.checked })}
                  />
                  Mark New Feature
                </label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/10">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91032] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Announcement'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PermissionGuard>
  );
};

// ============================================================================
// 5. SUPPORT & SAFETY REPORTS QUEUE
// ============================================================================

export const AdminSupportView: React.FC<{ session: AdminSessionUser }> = ({ session }) => {
  const [tickets, setTickets] = useState<any[]>([]);
  const [earlyAccessCount, setEarlyAccessCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [note, setNote] = useState('');
  const [resolution, setResolution] = useState('');
  const [busy, setBusy] = useState(false);

  const canManage = hasAdminPermission(session, 'support:manage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await adminFetch<any>(`/api/admin/support?${qs.toString()}`);
      setTickets(res.tickets || []);
      setEarlyAccessCount(res.earlyAccessCount || 0);
    } catch (err: any) {
      setError(err?.message || 'Unable to load support queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateTicket = async (id: string, patch: Record<string, unknown>) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/support/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      });
      setNote('');
      await load();
      setSelected((prev: any) => (prev && prev.id === id ? { ...prev, ...patch } : prev));
    } catch (err: any) {
      setError(err?.message || 'Failed to update ticket.');
    } finally {
      setBusy(false);
    }
  };

  const columns: DataTableColumn<any>[] = [
    {
      key: 'subject',
      header: 'Ticket',
      render: (t) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{t.subject}</div>
          <div className="line-clamp-1 text-[11px] text-slate-500">{t.summary}</div>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (t) => (
        <span className="capitalize">
          {t.sourceType === 'safety_report' ? 'Safety Report' : 'Contact Form'}
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => (
        <StatusIndicator
          status={
            t.priority === 'urgent' || t.priority === 'high'
              ? 'rejected'
              : t.priority === 'medium'
                ? 'warning'
                : 'neutral'
          }
          label={t.priority}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <StatusIndicator
          status={
            t.status === 'resolved' || t.status === 'closed'
              ? 'approved'
              : t.status === 'in_progress'
                ? 'info'
                : 'pending'
          }
          label={t.status.replace('_', ' ')}
        />
      ),
    },
    { key: 'created', header: 'Received', render: (t) => formatShortDateTime(t.createdAt) },
  ];

  return (
    <PermissionGuard session={session} permission="support:read">
      <SectionHeader
        title="Support & Moderation"
        description={`Unified queue of contact form inquiries and trust & safety reports. Early-access signups recorded: ${earlyAccessCount}.`}
      />

      {error && <ErrorState message={error} onRetry={load} />}

      <DataTable
        data={tickets}
        columns={columns}
        rowKey={(t) => t.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search tickets..."
        loading={loading}
        onRowClick={(t) => {
          setSelected(t);
          setResolution(t.resolution || '');
        }}
        emptyMessage="No support inquiries or safety reports in queue."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="waiting">Waiting</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        }
      />

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#16161C]">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {selected.subject}
                </h2>
                <p className="text-xs text-slate-500">
                  {selected.requesterName} {selected.requesterEmail ? `· ${selected.requesterEmail}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-white/[0.04] dark:text-slate-300">
              {selected.summary}
            </p>
            {canManage && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(['open', 'in_progress', 'waiting', 'resolved', 'closed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy}
                      onClick={() => void updateTicket(selected.id, { status: st })}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        selected.status === st
                          ? 'border-[#DC143C] bg-[#DC143C] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
                <input
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  placeholder="Resolution summary..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
                <div className="flex gap-2">
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add internal note..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void updateTicket(selected.id, {
                        ...(note.trim() ? { note: note.trim() } : {}),
                        ...(resolution.trim() ? { resolution: resolution.trim() } : {}),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-[#DC143C]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Update
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </PermissionGuard>
  );
};
