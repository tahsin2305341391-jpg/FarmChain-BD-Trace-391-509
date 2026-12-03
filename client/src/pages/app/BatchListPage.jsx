import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AsyncContent, Card, EmptyState, Icon, PageHeader, Pagination, SearchInput, Select,
} from '../../components/ui';
import BatchTable from '../../components/batch/BatchTable';
import { batchApi } from '../../api/services';
import { useAsync, useDebounce } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import { AVAILABILITY, BATCH_STATUS } from '../../utils/format';

/**
 * Generic, role-aware batch list used for: farmer batch management,
 * distributor/retailer inventory & history, and admin batch monitoring.
 */
export default function BatchListPage({
  title, description, scope = 'all', showFarmer, showAvailability, actions, renderActions, emptyTitle, emptyText, emptyAction, reloadKey,
}) {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounce(q);

  const { data, loading, error, reload } = useAsync(
    () => batchApi.list({ scope, q: query, status, availability, page, limit: 15 }),
    [scope, query, status, availability, page, reloadKey],
  );

  const resetPage = (fn) => (v) => { fn(v); setPage(1); };
  const isAdmin = user.role === 'ADMIN';

  return (
    <div>
      <PageHeader title={title} description={description} actions={actions} />
      <Card bodyClassName="">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:p-5">
          <SearchInput value={q} onChange={resetPage(setQ)} placeholder="Search by product, batch code or origin…" className="flex-1" />
          {scope !== 'current' && (
            <div className="sm:w-48">
              <Select aria-label="Filter by stage" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} placeholder="All stages" options={Object.entries(BATCH_STATUS).map(([value, { label }]) => ({ value, label }))} />
            </div>
          )}
          {showAvailability && (
            <div className="sm:w-48">
              <Select aria-label="Filter by availability" value={availability} onChange={(e) => resetPage(setAvailability)(e.target.value)} placeholder="All availability" options={Object.entries(AVAILABILITY).map(([value, { label }]) => ({ value, label }))} />
            </div>
          )}
          <button type="button" onClick={reload} className="btn-ghost btn-sm self-end sm:self-auto" aria-label="Refresh"><Icon name="refresh" className="h-4 w-4" /></button>
        </div>
        <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
          {data && (data.items.length ? (
            <>
              <BatchTable
                batches={data.items}
                showFarmer={showFarmer ?? (isAdmin || user.role !== 'FARMER')}
                showCustodian={scope !== 'current'}
                showAvailability={showAvailability}
                actions={renderActions}
              />
              <Pagination pagination={data.pagination} onPage={setPage} />
            </>
          ) : (
            <EmptyState
              icon="boxes"
              title={q || status || availability ? 'No matching batches' : emptyTitle || 'No batches yet'}
              description={q || status || availability ? 'Try a different search or filter.' : emptyText}
              action={!q && !status && !availability ? emptyAction : null}
            />
          ))}
        </AsyncContent>
      </Card>
    </div>
  );
}

export function FarmerBatchesPage() {
  return (
    <BatchListPage
      title="Batch management"
      description="Every batch you have registered, with its current stage and custodian."
      actions={<Link to="/app/batches/new" className="btn-primary"><Icon name="plus" className="h-4 w-4" /> Register batch</Link>}
      emptyText="Register your first harvest batch to start its custody chain."
      emptyAction={<Link to="/app/batches/new" className="btn-primary">Register batch</Link>}
    />
  );
}

export function AdminBatchesPage() {
  return (
    <BatchListPage
      title="Batch monitoring"
      description="All product batches across the supply chain. Open a batch to view its full custody history and verify its integrity."
      showFarmer
      showAvailability
      emptyText="Batches registered by farmers will appear here."
    />
  );
}

export function HistoryPage() {
  return (
    <BatchListPage
      title="History"
      description="Batches you previously held and passed on. Custody history remains available for reference."
      scope="history"
      emptyTitle="No history yet"
      emptyText="Batches you forward to the next participant will appear here."
    />
  );
}
