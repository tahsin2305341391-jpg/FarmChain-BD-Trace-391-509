import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert, AsyncContent, Badge, Button, Card, ConfirmDialog, EmptyState, Icon, PageHeader, Pagination, SearchInput, Select, StatusBadge, Tabs,
} from '../../components/ui';
import { adminApi, productApi } from '../../api/services';
import { useAsync, useDebounce } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  ACCOUNT_STATUS, ROLE_LABEL, formatDate, formatDateTime, timeAgo,
} from '../../utils/format';

const ROLE_OPTIONS = Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = Object.entries(ACCOUNT_STATUS).map(([value, { label }]) => ({ value, label }));

// ------------------------------------------------------------------- Users
/** Role selector + status button for one user (shared by the table and the mobile cards). */
function UserControls({ u, self, onChange, stacked = false }) {
  return (
    <div className={`flex gap-2 ${stacked ? 'flex-wrap' : 'justify-end'}`}>
      <select
        aria-label={`Change role for ${u.fullName}`}
        className={`input py-1.5 text-xs ${stacked ? 'flex-1' : 'w-36'}`}
        value={u.role}
        disabled={self}
        onChange={(e) => onChange({ user: u, kind: 'role', value: e.target.value })}
      >
        {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {u.status === 'ACTIVE' ? (
        <Button size="sm" variant="secondary" disabled={self} onClick={() => onChange({ user: u, kind: 'status', value: 'SUSPENDED' })}>Suspend</Button>
      ) : (
        <Button size="sm" disabled={self} onClick={() => onChange({ user: u, kind: 'status', value: 'ACTIVE' })}>{u.status === 'PENDING' ? 'Approve' : 'Reactivate'}</Button>
      )}
    </div>
  );
}

export function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(null); // { user, kind: 'status'|'role', value }
  const [busy, setBusy] = useState(false);
  const query = useDebounce(q);
  const { data, loading, error, reload } = useAsync(() => adminApi.users({ q: query, role, status, page, limit: 15 }), [query, role, status, page]);

  const apply = async () => {
    setBusy(true);
    try {
      const fn = pending.kind === 'status' ? adminApi.setUserStatus : adminApi.setUserRole;
      const { message } = await fn(pending.user.id, pending.value);
      toast.success(message);
      setPending(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="User management" description="Review registered accounts, approve or suspend access, and manage roles." />
      <Card bodyClassName="">
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-4 sm:p-5">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, email, organisation…" className="sm:col-span-2" />
          <Select aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} placeholder="All roles" options={ROLE_OPTIONS} />
          <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder="All statuses" options={STATUS_OPTIONS} />
        </div>
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="table-base">
                  <thead><tr><th>User</th><th>Role</th><th>Organisation</th><th>Status</th><th>Joined</th><th className="text-right">Manage</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((u) => {
                      const self = u.id === me.id;
                      return (
                        <tr key={u.id}>
                          <td>
                            <p className="font-semibold text-slate-900">{u.fullName}{self && <span className="ml-1 text-xs text-slate-400">(you)</span>}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td><Badge tone={u.role === 'ADMIN' ? 'violet' : 'sky'}>{ROLE_LABEL[u.role]}</Badge></td>
                          <td className="text-sm">{u.organizationName || '—'}<p className="text-xs text-slate-500">{u.location || ''}</p></td>
                          <td><StatusBadge map={ACCOUNT_STATUS} value={u.status} /></td>
                          <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(u.createdAt)}<p>{u.lastLoginAt ? `Last login ${timeAgo(u.lastLoginAt)}` : 'Never logged in'}</p></td>
                          <td>
                            <UserControls u={u} self={self} onChange={setPending} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-slate-100 lg:hidden">
                {data.items.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <li key={u.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{u.fullName}{self && <span className="ml-1 text-xs text-slate-400">(you)</span>}</p>
                          <p className="break-all text-xs text-slate-500">{u.email}</p>
                        </div>
                        <StatusBadge map={ACCOUNT_STATUS} value={u.status} />
                      </div>
                      <p className="text-xs text-slate-500">
                        {u.organizationName || 'No organisation'}{u.location ? ` · ${u.location}` : ''} · joined {formatDate(u.createdAt)}
                      </p>
                      <UserControls u={u} self={self} onChange={setPending} stacked />
                    </li>
                  );
                })}
              </ul>
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : <EmptyState icon="users" title="No users found" description="Try a different search or filter." />)}
        </AsyncContent>
      </Card>
      <ConfirmDialog
        open={Boolean(pending)}
        onClose={() => setPending(null)}
        onConfirm={apply}
        loading={busy}
        tone={pending?.value === 'SUSPENDED' ? 'danger' : 'primary'}
        title={pending?.kind === 'role' ? 'Change user role?' : pending?.value === 'SUSPENDED' ? 'Suspend account?' : 'Activate account?'}
        message={pending?.kind === 'role'
          ? `Change ${pending?.user.fullName} from ${ROLE_LABEL[pending?.user.role]} to ${ROLE_LABEL[pending?.value]}? Roles can only be changed for users who have no custody records.`
          : pending?.value === 'SUSPENDED'
            ? `${pending?.user.fullName} will be signed out immediately and cannot log in or receive transfers. Their custody history is preserved.`
            : `${pending?.user.fullName} will be able to log in and take part in custody transfers.`}
        confirmLabel={pending?.kind === 'role' ? 'Change role' : pending?.value === 'SUSPENDED' ? 'Suspend' : 'Activate'}
      />
    </div>
  );
}

// ---------------------------------------------------------------- Products
export function AdminProductsPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [toggling, setToggling] = useState(null);
  const [busy, setBusy] = useState(false);
  const query = useDebounce(q);
  const { data, loading, error, reload } = useAsync(() => productApi.list({ q: query, page, limit: 20 }), [query, page]);

  const toggle = async () => {
    setBusy(true);
    try {
      const { message } = await productApi.setStatus(toggling.id, !toggling.isActive);
      toast.success(message);
      setToggling(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Product management" description="All agricultural products registered by farmers. Deactivated products cannot be used for new batches." />
      <Card bodyClassName="">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search product, category or farmer…" />
        </div>
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="table-base">
                  <thead><tr><th>Product</th><th>Category</th><th>Farmer</th><th>Batches</th><th>Status</th><th className="text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((p) => (
                      <tr key={p.id}>
                        <td><p className="font-semibold text-slate-900">{p.name}</p><p className="text-xs text-slate-500">{p.variety || '—'}</p></td>
                        <td>{p.category}</td>
                        <td>{p.farmer?.organizationName || p.farmer?.fullName}</td>
                        <td>{p.batchCount}</td>
                        <td>{p.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Inactive</Badge>}</td>
                        <td className="text-right"><Button size="sm" variant={p.isActive ? 'secondary' : 'primary'} onClick={() => setToggling(p)}>{p.isActive ? 'Deactivate' : 'Activate'}</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-slate-100 md:hidden">
                {data.items.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{p.name}{p.variety ? ` · ${p.variety}` : ''}</p>
                      <p className="text-xs text-slate-500">{p.category} · {p.farmer?.organizationName || p.farmer?.fullName} · {p.batchCount} batch(es)</p>
                      <div className="mt-1.5">{p.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Inactive</Badge>}</div>
                    </div>
                    <Button size="sm" variant={p.isActive ? 'secondary' : 'primary'} onClick={() => setToggling(p)}>{p.isActive ? 'Deactivate' : 'Activate'}</Button>
                  </li>
                ))}
              </ul>
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : <EmptyState icon="tag" title="No products" description="Products created by farmers will appear here." />)}
        </AsyncContent>
      </Card>
      <ConfirmDialog
        open={Boolean(toggling)}
        onClose={() => setToggling(null)}
        onConfirm={toggle}
        loading={busy}
        tone={toggling?.isActive ? 'danger' : 'primary'}
        title={toggling?.isActive ? 'Deactivate product?' : 'Activate product?'}
        message="This only affects new batch registrations; existing batches and custody history are unchanged."
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}

// -------------------------------------------------------------- Audit logs
const humanise = (a) => a.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export function AuditLogsPage() {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(null);
  const query = useDebounce(q);
  const { data, loading, error, reload } = useAsync(() => adminApi.auditLogs({ q: query, action, page, limit: 25 }), [query, action, page]);

  return (
    <div>
      <PageHeader title="Audit logs" description="System activity: registrations, logins, batch operations, transfers, administrative changes and integrity checks." actions={<Button variant="secondary" icon="refresh" onClick={reload}>Refresh</Button>} />
      <Card bodyClassName="">
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-3 sm:p-5">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search action, user or entity…" className="sm:col-span-2" />
          <Select aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} placeholder="All actions" options={(data?.actions || []).map((a) => ({ value: a, label: humanise(a) }))} />
        </div>
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <ul className="divide-y divide-slate-100">
                {data.items.map((log) => (
                  <li key={log.id} className="px-5 py-3.5 sm:px-6">
                    <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setExpanded(expanded === log.id ? null : log.id)} aria-expanded={expanded === log.id}>
                      <span className="flex min-w-0 items-center gap-3">
                        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${log.action.includes('FAILED') || log.action.includes('REJECT') ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'}`}>
                          <Icon name={log.action.startsWith('LOGIN') ? 'login' : log.action.includes('TRANSFER') ? 'swap' : log.action.includes('INTEGRITY') ? 'shieldCheck' : log.action.startsWith('USER') ? 'user' : 'activity'} className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-800">{humanise(log.action)}</span>
                          <span className="block truncate text-xs text-slate-500">
                            {log.actor ? `${log.actor.fullName} (${ROLE_LABEL[log.actor.role]})` : 'Anonymous'}
                            {log.entityType && ` · ${log.entityType.toLowerCase()}`}
                            {log.ipAddress && ` · ${log.ipAddress}`}
                          </span>
                        </span>
                      </span>
                      <span className="text-xs text-slate-500" title={formatDateTime(log.createdAt)}>{formatDateTime(log.createdAt)}</span>
                    </button>
                    {expanded === log.id && (
                      <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-brand-100">{JSON.stringify({ entityId: log.entityId, ...log.details }, null, 2)}</pre>
                    )}
                  </li>
                ))}
              </ul>
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : <EmptyState icon="clipboard" title="No activity found" />)}
        </AsyncContent>
      </Card>
    </div>
  );
}

// --------------------------------------------------------------- Integrity
export function IntegrityPage() {
  const toast = useToast();
  const [result, setResult] = useState('');
  const [page, setPage] = useState(1);
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState(null);
  const { data, loading, error, reload } = useAsync(() => adminApi.integrityChecks({ result, page, limit: 20 }), [result, page]);

  const runAll = async () => {
    setRunning(true);
    try {
      const { data: s, message } = await adminApi.verifyAll();
      setSummary(s);
      toast[s.failed ? 'error' : 'success'](s.failed ? `${s.failed} batch(es) failed verification.` : message);
      setPage(1);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Integrity monitoring"
        description="Re-verify the SHA-256 hash chain of every batch and review verification results, including failures detected from public trace pages."
        actions={<Button icon="shieldCheck" loading={running} onClick={runAll}>Verify all batches</Button>}
      />

      {summary && (
        <div className="mb-6">
          {summary.failed === 0 ? (
            <Alert tone="success" title="All batches passed">{summary.passed} of {summary.totalBatches} batch chains are intact ({formatDateTime(summary.verifiedAt)}).</Alert>
          ) : (
            <Alert tone="error" title={`${summary.failed} of ${summary.totalBatches} batches failed verification`}>
              <ul className="mt-2 space-y-2">
                {summary.failedBatches.map((b) => (
                  <li key={b.batchId}>
                    <Link to={`/app/batches/${b.batchId}`} className="font-semibold underline">{b.productName} · {b.batchCode}</Link>
                    <ul className="ml-4 list-disc text-xs">{b.issues.map((i, idx) => <li key={idx}>[{i.code}] {i.message}</li>)}</ul>
                  </li>
                ))}
              </ul>
            </Alert>
          )}
          <p className="mt-2 text-xs text-slate-500">{summary.disclaimer}</p>
        </div>
      )}

      <Tabs tabs={[{ value: '', label: 'All checks' }, { value: 'FAIL', label: 'Failures' }, { value: 'PASS', label: 'Passed' }]} value={result} onChange={(v) => { setResult(v); setPage(1); }} />
      <Card bodyClassName="">
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Batch</th><th>Result</th><th>Events</th><th>Source</th><th>Checked</th><th>Issues</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((c) => (
                      <tr key={c.id}>
                        <td><Link to={`/app/batches/${c.batchId}`} className="font-semibold text-slate-900 hover:text-brand-700">{c.productName}</Link><p className="font-mono text-xs text-slate-500">{c.batchCode}</p></td>
                        <td>{c.result === 'PASS' ? <Badge tone="green" dot>PASS</Badge> : <Badge tone="red" dot>FAIL</Badge>}</td>
                        <td>{c.eventsChecked}</td>
                        <td className="text-xs">{c.source === 'PUBLIC' ? 'Public trace page' : c.source === 'ADMIN' ? 'Administrator' : 'Participant'}{c.checkedBy && <p className="text-slate-500">{c.checkedBy.fullName}</p>}</td>
                        <td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(c.checkedAt)}</td>
                        <td className="max-w-xs text-xs text-red-700">{c.issues.length ? c.issues.map((i) => i.code).filter((v, i, a) => a.indexOf(v) === i).join(', ') : <span className="text-slate-400">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : (
            <EmptyState icon="shieldCheck" title="No verification results yet" description="Run “Verify all batches” to check every custody chain." action={<Button icon="shieldCheck" loading={running} onClick={runAll}>Verify all batches</Button>} />
          ))}
        </AsyncContent>
      </Card>
    </div>
  );
}
