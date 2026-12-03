import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AsyncContent, Button, Card, EmptyState, Icon, PageHeader, Pagination, SearchInput, Select, StatusBadge, Tabs,
} from '../../components/ui';
import { TransferResponseModal } from '../../components/batch/ActionModals';
import { transferApi } from '../../api/services';
import { useAsync, useDebounce } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import {
  ROLE_LABEL, TRANSFER_STATUS, displayName, formatDateTime, formatQuantity,
} from '../../utils/format';

const VIEWS = {
  incoming: {
    title: (role) => (role === 'RETAILER' ? 'Incoming batches' : 'Incoming transfer requests'),
    description: 'Batches other participants want to hand over to you. Accept only after you have physically received the goods.',
    params: { direction: 'incoming' },
    tabs: [{ value: 'PENDING', label: 'Awaiting response' }, { value: '', label: 'All incoming' }],
    defaultStatus: 'PENDING',
  },
  outgoing: {
    title: (role) => (role === 'FARMER' ? 'Transfer requests' : 'Transfer management'),
    description: 'Custody transfer requests you have sent. You remain the custodian until the recipient accepts.',
    params: { direction: 'outgoing' },
    tabs: [{ value: 'PENDING', label: 'Pending' }, { value: 'ACCEPTED', label: 'Accepted' }, { value: 'REJECTED', label: 'Rejected' }, { value: '', label: 'All' }],
    defaultStatus: 'PENDING',
  },
  history: {
    title: () => 'Transfer history',
    description: 'Every custody transfer you have sent or received, with its outcome.',
    params: { direction: 'all' },
    tabs: [{ value: '', label: 'All' }, { value: 'ACCEPTED', label: 'Accepted' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' }],
    defaultStatus: '',
  },
  all: {
    title: () => 'Transfer monitoring',
    description: 'All custody transfers in the system.',
    params: {},
    tabs: [{ value: '', label: 'All' }, { value: 'PENDING', label: 'Pending' }, { value: 'ACCEPTED', label: 'Accepted' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' }],
    defaultStatus: '',
  },
};

function Party({ party }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium text-slate-800">{displayName(party)}</p>
      <p className="text-xs text-slate-500">{ROLE_LABEL[party.role]}{party.location ? ` · ${party.location}` : ''}</p>
    </div>
  );
}

export default function TransfersPage({ view }) {
  const { user } = useAuth();
  const cfg = VIEWS[view];
  const [status, setStatus] = useState(cfg.defaultStatus);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null); // { transfer, type }
  const query = useDebounce(q);

  const { data, loading, error, reload } = useAsync(
    () => transferApi.list({ ...cfg.params, status, q: query, page, limit: 15 }),
    [view, status, query, page],
  );

  const actionsFor = (t) => {
    if (t.status !== 'PENDING') return null;
    if (t.to.id === user.id) {
      return (
        <>
          <Button size="sm" icon="check" onClick={() => setAction({ transfer: t, type: 'accept' })}>Accept</Button>
          <Button size="sm" variant="secondary" onClick={() => setAction({ transfer: t, type: 'reject' })}>Reject</Button>
        </>
      );
    }
    if (t.from.id === user.id) {
      return <Button size="sm" variant="secondary" icon="ban" onClick={() => setAction({ transfer: t, type: 'cancel' })}>Cancel</Button>;
    }
    return null;
  };

  return (
    <div>
      <PageHeader
        title={cfg.title(user.role)}
        description={cfg.description}
        actions={view === 'outgoing' && user.role === 'FARMER'
          ? <Link to="/app/batches" className="btn-primary"><Icon name="send" className="h-4 w-4" /> New transfer</Link>
          : view === 'outgoing' && user.role === 'DISTRIBUTOR'
            ? <Link to="/app/inventory" className="btn-primary"><Icon name="send" className="h-4 w-4" /> Transfer from inventory</Link> : null}
      />
      <Tabs tabs={cfg.tabs} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <Card bodyClassName="">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search by product, batch code or participant…" />
        </div>
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Batch</th><th>From</th><th>To</th><th>Requested</th><th>Status</th><th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <Link to={`/app/batches/${t.batch.id}`} className="font-semibold text-slate-900 hover:text-brand-700">{t.batch.productName}</Link>
                          <p className="font-mono text-xs text-slate-500">{t.batch.batchCode} · {formatQuantity(t.batch.quantity, t.batch.unit)}</p>
                        </td>
                        <td><Party party={t.from} /></td>
                        <td><Party party={t.to} /></td>
                        <td className="whitespace-nowrap text-xs text-slate-500">
                          {formatDateTime(t.createdAt)}
                          {t.note && <p className="mt-1 max-w-[220px] truncate text-slate-600" title={t.note}>“{t.note}”</p>}
                        </td>
                        <td>
                          <StatusBadge map={TRANSFER_STATUS} value={t.status} />
                          {t.respondedAt && <p className="mt-1 text-xs text-slate-500">{formatDateTime(t.respondedAt)}</p>}
                          {t.responseNote && <p className="mt-0.5 max-w-[200px] truncate text-xs text-slate-600" title={t.responseNote}>“{t.responseNote}”</p>}
                        </td>
                        <td><div className="flex justify-end gap-1.5">{actionsFor(t)}<Link to={`/app/batches/${t.batch.id}`} className="btn-ghost btn-sm">View</Link></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="divide-y divide-slate-100 lg:hidden">
                {data.items.map((t) => (
                  <li key={t.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/app/batches/${t.batch.id}`} className="font-semibold text-slate-900">{t.batch.productName}</Link>
                        <p className="font-mono text-xs text-slate-500">{t.batch.batchCode} · {formatQuantity(t.batch.quantity, t.batch.unit)}</p>
                      </div>
                      <StatusBadge map={TRANSFER_STATUS} value={t.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                      <div><p className="text-[11px] font-semibold uppercase text-slate-400">From</p><Party party={t.from} /></div>
                      <div><p className="text-[11px] font-semibold uppercase text-slate-400">To</p><Party party={t.to} /></div>
                    </div>
                    <p className="text-xs text-slate-500">Requested {formatDateTime(t.createdAt)}{t.note ? ` · “${t.note}”` : ''}</p>
                    {t.responseNote && <p className="text-xs text-slate-600">Response: “{t.responseNote}”</p>}
                    <div className="flex flex-wrap gap-2">{actionsFor(t)}</div>
                  </li>
                ))}
              </ul>
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : (
            <EmptyState icon="inbox" title="No transfers found" description={status === 'PENDING' ? 'There is nothing waiting for a response.' : 'Transfers matching this view will appear here.'} />
          ))}
        </AsyncContent>
      </Card>
      <TransferResponseModal
        open={Boolean(action)}
        action={action?.type}
        transfer={action?.transfer}
        onClose={() => setAction(null)}
        onDone={reload}
      />
    </div>
  );
}
