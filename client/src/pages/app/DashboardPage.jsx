import { Link } from 'react-router-dom';
import {
  BarList, Card, DonutChart, EmptyState, ErrorState, Icon, Photo, StatCard, StatSkeleton, StatusBadge,
} from '../../components/ui';
import { ROLE_IMAGE } from '../../content/images';
import BatchTable from '../../components/batch/BatchTable';
import { dashboardApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import {
  TRANSFER_STATUS, displayName, formatQuantity, timeAgo,
} from '../../utils/format';

function TransferList({ transfers, direction, emptyText }) {
  if (!transfers?.length) return <EmptyState icon="inbox" title="Nothing here" description={emptyText} />;
  return (
    <ul className="divide-y divide-slate-100">
      {transfers.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
          <div className="min-w-0">
            <Link to={`/app/batches/${t.batch.id}`} className="font-semibold text-slate-900 hover:text-brand-700">{t.batch.productName}</Link>
            <p className="text-xs text-slate-500">
              <span className="font-mono">{t.batch.batchCode}</span> · {formatQuantity(t.batch.quantity, t.batch.unit)} ·{' '}
              {direction === 'incoming' ? `from ${displayName(t.from)}` : `to ${displayName(t.to)}`} · {timeAgo(t.createdAt)}
            </p>
          </div>
          <StatusBadge map={TRANSFER_STATUS} value={t.status} />
        </li>
      ))}
    </ul>
  );
}

function FarmerDashboard({ data }) {
  const s = data.stats;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Registered batches" value={s.total_batches} icon="boxes" to="/app/batches" />
        <StatCard label="Still at farm" value={s.at_farm} icon="sprout" tone="amber" />
        <StatCard label="Dispatched" value={s.dispatched} icon="truck" tone="sky" hint="Accepted by a distributor" />
        <StatCard label="Pending transfers" value={s.pending_outgoing} icon="send" tone="violet" to="/app/transfers/outgoing" hint={`${s.rejected_transfers} rejected in total`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Batch pipeline" subtitle="Where your registered batches are now">
          <DonutChart
            centerLabel="Batches"
            data={[
              { label: 'Still at farm', value: s.at_farm, color: 'amber' },
              { label: 'Dispatched to distributors', value: s.dispatched, color: 'green' },
            ]}
          />
        </Card>
        <Card title="Harvest summary" className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ['Active products', s.active_products, 'tag', '/app/products'],
              ['Recorded in kg', `${Number(s.total_kg || 0).toLocaleString()} kg`, 'layers', '/app/batches'],
              ['Rejected transfers', s.rejected_transfers, 'xCircle', '/app/transfers/history'],
            ].map(([label, value, icon, to]) => (
              <Link key={label} to={to} className="rounded-xl border border-slate-200 p-4 transition hover:border-brand-200 hover:bg-brand-50/40">
                <Icon name={icon} className="h-5 w-5 text-brand-600" />
                <p className="mt-3 font-display text-xl font-bold text-slate-900">{value}</p>
                <p className="text-xs text-slate-500">{label}</p>
              </Link>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-500">The kilogram total counts batches registered in kg only; other units are not converted.</p>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Recent batches" bodyClassName="" actions={<Link to="/app/batches/new" className="btn-primary btn-sm"><Icon name="plus" className="h-4 w-4" /> Register batch</Link>}>
          {data.recentBatches.length ? <BatchTable batches={data.recentBatches} /> : (
            <EmptyState icon="sprout" title="No batches yet" description="Add a product to your catalogue, then register your first harvest batch." action={<Link to="/app/products" className="btn-primary">Manage products</Link>} />
          )}
        </Card>
        <Card className="xl:col-span-2" title="Recent transfer requests" bodyClassName="" actions={<Link to="/app/transfers/history" className="text-sm font-semibold text-brand-700">View all</Link>}>
          <TransferList transfers={data.recentTransfers} direction="outgoing" emptyText="Transfers you send to distributors will appear here." />
        </Card>
      </div>
    </>
  );
}

function HandlerDashboard({ data, role }) {
  const s = data.stats;
  const isRetailer = role === 'RETAILER';
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={isRetailer ? 'Incoming batches' : 'Incoming requests'} value={s.pending_incoming} icon="inbox" tone="amber" to="/app/transfers/incoming" hint="Awaiting your response" />
        <StatCard label={isRetailer ? 'In inventory' : 'Batches in custody'} value={isRetailer ? s.in_inventory : s.in_custody} icon="boxes" to="/app/inventory" />
        {isRetailer ? (
          <>
            <StatCard label="In stock / low stock" value={`${s.in_stock} / ${s.low_stock}`} icon="layers" tone="sky" hint={`${s.out_of_stock} out of stock`} to="/app/availability" />
            <StatCard label="QR codes issued" value={s.qr_generated} icon="qr" tone="violet" to="/app/qr-codes" />
          </>
        ) : (
          <>
            <StatCard label="Movements recorded" value={s.movements_recorded} icon="truck" tone="sky" to="/app/movements" />
            <StatCard label="Forwarded to retailers" value={s.forwarded} icon="send" tone="violet" hint={`${s.pending_outgoing} pending`} to="/app/transfers/outgoing" />
          </>
        )}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {isRetailer ? (
          <Card title="Stock availability" subtitle="Batches currently in your inventory">
            <DonutChart
              centerLabel="In inventory"
              total={s.in_inventory}
              data={[
                { label: 'In stock', value: s.in_stock, color: 'green' },
                { label: 'Low stock', value: s.low_stock, color: 'amber' },
                { label: 'Out of stock', value: s.out_of_stock, color: 'red' },
                { label: 'Not yet set', value: Math.max(0, s.in_inventory - s.in_stock - s.low_stock - s.out_of_stock), color: 'slate' },
              ]}
            />
          </Card>
        ) : (
          <Card title="Custody activity" subtitle="Your transfers and movement records">
            <BarList
              data={[
                { label: 'Batches received from farmers', value: s.received, color: 'green' },
                { label: 'Forwarded to retailers', value: s.forwarded, color: 'forest' },
                { label: 'Movement records', value: s.movements_recorded, color: 'sky' },
                { label: 'Pending incoming', value: s.pending_incoming, color: 'amber' },
                { label: 'Pending outgoing', value: s.pending_outgoing, color: 'violet' },
              ]}
            />
          </Card>
        )}
        <Card title="Quick actions">
          <div className="grid gap-3 sm:grid-cols-2">
            {(isRetailer ? [
              ['inbox', 'Review incoming batches', '/app/transfers/incoming'],
              ['layers', 'Update availability', '/app/availability'],
              ['qr', 'Generate QR labels', '/app/qr-codes'],
              ['history', 'Custody history', '/app/history'],
            ] : [
              ['inbox', 'Review incoming requests', '/app/transfers/incoming'],
              ['truck', 'Record a movement', '/app/movements'],
              ['send', 'Transfer to a retailer', '/app/transfers/outgoing'],
              ['history', 'Custody history', '/app/history'],
            ]).map(([icon, label, to]) => (
              <Link key={to} to={to} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-semibold text-slate-700 transition hover:border-brand-200 hover:bg-brand-50/40">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon name={icon} className="h-[18px] w-[18px]" /></span>
                {label}
                <Icon name="chevronRight" className="ml-auto h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-2" title="Awaiting your response" bodyClassName="" actions={<Link to="/app/transfers/incoming" className="text-sm font-semibold text-brand-700">Review</Link>}>
          <TransferList transfers={data.pendingIncoming} direction="incoming" emptyText="No pending transfer requests right now." />
        </Card>
        <Card className="xl:col-span-3" title={isRetailer ? 'Current inventory' : 'Batches in your custody'} bodyClassName="" actions={<Link to="/app/inventory" className="text-sm font-semibold text-brand-700">View all</Link>}>
          {data.recentBatches.length ? <BatchTable batches={data.recentBatches} showCustodian={false} showAvailability={isRetailer} /> : (
            <EmptyState icon="boxes" title="No batches in custody" description="Accepted transfers will appear here." />
          )}
        </Card>
      </div>
    </>
  );
}

const ACTION_LABEL = (a) => a.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function AdminDashboard({ data }) {
  const s = data.stats;
  const integrityTotal = s.integrity.pass + s.integrity.fail;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Registered users" value={s.total_users} icon="users" to="/app/admin/users" hint={`${s.pending_users} pending · ${s.suspended_users} suspended`} />
        <StatCard label="Product batches" value={s.total_batches} icon="boxes" tone="sky" to="/app/batches" hint={`${s.total_products} catalogue products`} />
        <StatCard label="Custody transfers" value={s.total_transfers} icon="swap" tone="violet" to="/app/transfers/all" hint={`${s.pending_transfers} pending`} />
        <StatCard
          label="Integrity (latest checks)"
          value={integrityTotal ? `${s.integrity.pass} / ${integrityTotal}` : 'Not run'}
          icon={s.integrity.fail ? 'shieldAlert' : 'shieldCheck'}
          tone={s.integrity.fail ? 'red' : 'green'}
          to="/app/admin/integrity"
          hint={s.integrity.fail ? `${s.integrity.fail} batch(es) failing` : integrityTotal ? 'All checked batches passing' : 'No verification run yet'}
        />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Users by role">
          <DonutChart
            centerLabel="Users"
            data={[
              { label: 'Farmers', value: s.usersByRole.FARMER || 0, color: 'green' },
              { label: 'Distributors', value: s.usersByRole.DISTRIBUTOR || 0, color: 'sky' },
              { label: 'Retailers', value: s.usersByRole.RETAILER || 0, color: 'amber' },
              { label: 'Administrators', value: s.usersByRole.ADMIN || 0, color: 'violet' },
            ]}
          />
        </Card>
        <Card title="Batches by stage">
          <DonutChart
            centerLabel="Batches"
            data={[
              { label: 'At farm', value: s.batchesByStatus.AT_FARM || 0, color: 'amber' },
              { label: 'With distributor', value: s.batchesByStatus.WITH_DISTRIBUTOR || 0, color: 'sky' },
              { label: 'With retailer', value: s.batchesByStatus.WITH_RETAILER || 0, color: 'green' },
            ]}
          />
          <p className="mt-4 text-xs text-slate-500">{s.total_events} hash-linked custody events recorded.</p>
        </Card>
        <Card title="Transfers by status">
          <BarList
            total={s.total_transfers || 1}
            data={[
              { label: 'Accepted', value: s.transfersByStatus.ACCEPTED || 0, color: 'green' },
              { label: 'Pending', value: s.transfersByStatus.PENDING || 0, color: 'amber' },
              { label: 'Rejected', value: s.transfersByStatus.REJECTED || 0, color: 'red' },
              { label: 'Cancelled', value: s.transfersByStatus.CANCELLED || 0, color: 'slate' },
            ]}
          />
          <p className="mt-4 text-xs text-slate-500">{s.activity_24h} audited actions in the last 24 hours.</p>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Recent activity" bodyClassName="" actions={<Link to="/app/admin/audit-logs" className="text-sm font-semibold text-brand-700">Audit logs</Link>}>
          <ul className="divide-y divide-slate-100">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><Icon name="activity" className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{ACTION_LABEL(a.action)}</p>
                  <p className="truncate text-xs text-slate-500">{a.actor ? a.actor.fullName : 'System / anonymous'} · {timeAgo(a.createdAt)}</p>
                </div>
              </li>
            ))}
            {!data.recentActivity.length && <li className="px-6 py-8 text-center text-sm text-slate-500">No activity yet.</li>}
          </ul>
        </Card>
        <Card title="Record integrity" subtitle="Latest verification result per batch">
          {integrityTotal ? (
            <DonutChart
              centerLabel="Checked"
              data={[
                { label: 'Passing', value: s.integrity.pass, color: 'green' },
                { label: 'Failing', value: s.integrity.fail, color: 'red' },
              ]}
            />
          ) : (
            <EmptyState icon="shieldCheck" title="No checks yet" description="Run a verification of every batch from Integrity Monitoring." />
          )}
          <Link to="/app/admin/integrity" className="btn-secondary mt-5 w-full"><Icon name="shieldCheck" className="h-4 w-4" /> Integrity monitoring</Link>
        </Card>
      </div>
      {s.integrity.fail > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-800"><Icon name="shieldAlert" className="h-5 w-5" /> {s.integrity.fail} batch(es) failed their latest integrity verification.</p>
          <Link to="/app/admin/integrity" className="btn-danger btn-sm">Investigate</Link>
        </div>
      )}
    </>
  );
}

const TITLES = {
  FARMER: ['Farmer dashboard', 'Register harvests and send them to distributors.'],
  DISTRIBUTOR: ['Distributor dashboard', 'Accept batches from farmers, record movement and forward to retailers.'],
  RETAILER: ['Retailer dashboard', 'Receive batches, manage availability and issue consumer QR codes.'],
  ADMIN: ['Administrator dashboard', 'Monitor users, batches, custody transfers and record integrity.'],
};

const PRIMARY_ACTION = {
  FARMER: ['/app/batches/new', 'Register a batch', 'plus'],
  DISTRIBUTOR: ['/app/transfers/incoming', 'Incoming requests', 'inbox'],
  RETAILER: ['/app/qr-codes', 'QR labels', 'qr'],
  ADMIN: ['/app/admin/integrity', 'Integrity monitoring', 'shieldCheck'],
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function WelcomeBanner({ user }) {
  const [title, description] = TITLES[user.role];
  const [to, label, icon] = PRIMARY_ACTION[user.role];
  return (
    <Photo name={ROLE_IMAGE[user.role]} overlay="left" eager sizes="(min-width: 1024px) 75vw, 100vw" className="mb-6 rounded-3xl">
      <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-leaf-300">{greeting()}, {user.fullName.split(' ')[0]}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-white/80">{description}</p>
          <p className="mt-4 text-xs text-white/60">{new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <Link to={to} className="btn-light self-start lg:self-auto"><Icon name={icon} className="h-4 w-4" /> {label}</Link>
      </div>
    </Photo>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(() => dashboardApi.get(), []);
  return (
    <div>
      <WelcomeBanner user={user} />
      {loading && <StatSkeleton />}
      {error && <div className="card"><ErrorState error={error} onRetry={reload} /></div>}
      {data && !loading && user.role === 'FARMER' && <FarmerDashboard data={data} />}
      {data && !loading && (user.role === 'DISTRIBUTOR' || user.role === 'RETAILER') && <HandlerDashboard data={data} role={user.role} />}
      {data && !loading && user.role === 'ADMIN' && <AdminDashboard data={data} />}
    </div>
  );
}
