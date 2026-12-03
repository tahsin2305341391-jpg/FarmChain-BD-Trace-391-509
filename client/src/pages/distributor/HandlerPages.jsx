import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AsyncContent, Badge, Button, Card, EmptyState, Icon, Modal, PageHeader, StatusBadge,
} from '../../components/ui';
import BatchListPage from '../app/BatchListPage';
import QrCard from '../../components/qr/QrCard';
import {
  AvailabilityModal, MovementModal, TransferRequestModal,
} from '../../components/batch/ActionModals';
import { batchApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  AVAILABILITY, MOVEMENT_LABEL, formatDate, formatDateTime, formatQuantity, timeAgo,
} from '../../utils/format';

/** Current inventory for distributors (transfer / movement) and retailers (availability / QR). */
export function InventoryPage() {
  const { user } = useAuth();
  const [modal, setModal] = useState(null); // { type, batch }
  const [reloadKey, setReloadKey] = useState(0);
  const isRetailer = user.role === 'RETAILER';
  const done = () => setReloadKey((k) => k + 1);

  const renderActions = (b) => (isRetailer ? (
    <Button size="sm" variant="secondary" icon="layers" onClick={() => setModal({ type: 'availability', batch: b })}>Availability</Button>
  ) : (
    <>
      <Button size="sm" variant="secondary" icon="truck" onClick={() => setModal({ type: 'movement', batch: b })}>Movement</Button>
      {b.pendingTransfer
        ? <Badge tone="amber">Awaiting retailer</Badge>
        : <Button size="sm" icon="send" onClick={() => setModal({ type: 'transfer', batch: b })}>Transfer</Button>}
    </>
  ));

  return (
    <>
      <BatchListPage
        title={isRetailer ? 'Inventory' : 'Current inventory'}
        description={isRetailer
          ? 'Batches currently in your store. Manage availability and issue QR codes from each batch.'
          : 'Batches currently in your custody. Record movement and forward them to retailers.'}
        scope="current"
        showAvailability={isRetailer}
        renderActions={renderActions}
        reloadKey={reloadKey}
        emptyTitle="Your inventory is empty"
        emptyText="Batches appear here after you accept an incoming transfer."
        emptyAction={<Link to="/app/transfers/incoming" className="btn-primary">View incoming requests</Link>}
      />
      <TransferRequestModal open={modal?.type === 'transfer'} batch={modal?.batch} senderRole={user.role} onClose={() => setModal(null)} onDone={done} />
      <MovementModal open={modal?.type === 'movement'} batch={modal?.batch} onClose={() => setModal(null)} onDone={done} />
      <AvailabilityModal open={modal?.type === 'availability'} batch={modal?.batch} onClose={() => setModal(null)} onDone={done} />
    </>
  );
}

/** Distributor: record product movement / location for batches in custody. */
export function MovementsPage() {
  const [selected, setSelected] = useState(null);
  const [recording, setRecording] = useState(null);
  const batches = useAsync(() => batchApi.list({ scope: 'current', limit: 100 }), []);
  const movements = useAsync(() => (selected ? batchApi.movements(selected.id) : Promise.resolve(null)), [selected?.id]);

  const items = batches.data?.items || [];

  return (
    <div>
      <PageHeader title="Product movement" description="Record where batches in your custody are and how they are moving. Every record is added to the batch's hash-linked custody chain." />
      <AsyncContent loading={batches.loading} error={batches.error} onRetry={batches.reload}>
        {!items.length ? (
          <Card><EmptyState icon="truck" title="No batches in custody" description="Accept a transfer from a farmer to start recording movements." action={<Link to="/app/transfers/incoming" className="btn-primary">Incoming requests</Link>} /></Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-2" title="Batches in custody" bodyClassName="">
              <ul className="divide-y divide-slate-100">
                {items.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(b)}
                      className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition ${selected?.id === b.id ? 'bg-brand-50' : 'hover:bg-slate-50'}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-900">{b.productName}</span>
                        <span className="block font-mono text-xs text-slate-500">{b.batchCode} · {formatQuantity(b.quantity, b.unit)}</span>
                      </span>
                      <Icon name="chevronRight" className="h-4 w-4 text-slate-400" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card
              className="lg:col-span-3"
              title={selected ? `${selected.productName} · ${selected.batchCode}` : 'Movement log'}
              subtitle={selected ? `Origin: ${selected.originLocation} · harvested ${formatDate(selected.harvestDate)}` : 'Select a batch to view and record movements.'}
              actions={selected && <Button size="sm" icon="plus" onClick={() => setRecording(selected)}>Record movement</Button>}
            >
              {!selected ? (
                <EmptyState icon="mapPin" title="Select a batch" description="Choose a batch on the left to see its movement history." />
              ) : (
                <AsyncContent loading={movements.loading} error={movements.error} onRetry={movements.reload}>
                  {movements.data?.length ? (
                    <ol className="relative space-y-5 border-l-2 border-sky-100 pl-6">
                      {movements.data.map((m) => (
                        <li key={m.id} className="relative">
                          <span className="absolute -left-[33px] grid h-4 w-4 place-items-center rounded-full bg-sky-500 ring-4 ring-white" />
                          <p className="text-sm font-bold text-slate-900">{MOVEMENT_LABEL[m.movementType]}</p>
                          <p className="text-sm text-slate-700"><Icon name="mapPin" className="mr-1 inline h-3.5 w-3.5 text-slate-400" />{m.location}</p>
                          <p className="text-xs text-slate-500">{formatDateTime(m.recordedAt)} · {timeAgo(m.recordedAt)}</p>
                          {m.note && <p className="mt-1 text-xs text-slate-600">{m.note}</p>}
                        </li>
                      ))}
                    </ol>
                  ) : <EmptyState icon="truck" title="No movements yet" description="Record the first movement, e.g. “Picked up” at the farm." />}
                </AsyncContent>
              )}
            </Card>
          </div>
        )}
      </AsyncContent>
      <MovementModal open={Boolean(recording)} batch={recording} onClose={() => setRecording(null)} onDone={movements.reload} />
    </div>
  );
}

/** Retailer: availability overview with quick status updates. */
export function AvailabilityPage() {
  const [editing, setEditing] = useState(null);
  const { data, loading, error, reload } = useAsync(() => batchApi.list({ scope: 'current', limit: 100 }), []);
  const items = data?.items || [];
  const groups = ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'].map((s) => ({ status: s, items: items.filter((b) => b.availabilityStatus === s) }));

  return (
    <div>
      <PageHeader title="Product availability" description="Keep consumers informed — availability is shown on each product's public traceability page." />
      <AsyncContent loading={loading} error={error} onRetry={reload}>
        {!items.length ? (
          <Card><EmptyState icon="layers" title="No products in inventory" description="Accept incoming batches to manage their availability." action={<Link to="/app/transfers/incoming" className="btn-primary">Incoming batches</Link>} /></Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {groups.map((g) => (
              <Card key={g.status} title={<span className="flex items-center gap-2"><StatusBadge map={AVAILABILITY} value={g.status} /> <span className="text-sm font-medium text-slate-500">{g.items.length}</span></span>} bodyClassName="p-3">
                {g.items.length ? (
                  <ul className="space-y-2">
                    {g.items.map((b) => (
                      <li key={b.id} className="rounded-xl border border-slate-200 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link to={`/app/batches/${b.id}`} className="block truncate font-semibold text-slate-900 hover:text-brand-700">{b.productName}</Link>
                            <p className="font-mono text-xs text-slate-500">{b.batchCode}</p>
                          </div>
                          <Button size="sm" variant="secondary" onClick={() => setEditing(b)}>Update</Button>
                        </div>
                        <div className="mt-2">
                          <div className="flex justify-between text-xs text-slate-500">
                            <span>{formatQuantity(b.availableQuantity, b.unit)} of {formatQuantity(b.quantity, b.unit)}</span>
                            <span>{Math.round((Number(b.availableQuantity || 0) / Number(b.quantity)) * 100)}%</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                            <div className={`h-1.5 rounded-full ${g.status === 'IN_STOCK' ? 'bg-brand-500' : g.status === 'LOW_STOCK' ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${Math.min(100, (Number(b.availableQuantity || 0) / Number(b.quantity)) * 100)}%` }} />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="px-2 py-6 text-center text-sm text-slate-400">None</p>}
              </Card>
            ))}
          </div>
        )}
      </AsyncContent>
      <AvailabilityModal open={Boolean(editing)} batch={editing} onClose={() => setEditing(null)} onDone={reload} />
    </div>
  );
}

/** Retailer: generate and manage consumer QR codes. */
export function QrCodesPage() {
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const { data, loading, error, reload } = useAsync(() => batchApi.list({ scope: 'current', limit: 100 }), []);
  const items = data?.items || [];

  const open = async (batch, generate) => {
    setBusyId(batch.id);
    try {
      if (generate) {
        const { data: qr, message } = await batchApi.generateQr(batch.id);
        toast.success(message);
        setViewing(qr);
        reload();
      } else {
        setViewing(await batchApi.getQr(batch.id));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader title="QR codes" description="Generate a unique QR code for each batch. Consumers scan it to see the product's origin, journey and integrity status." />
      <AsyncContent loading={loading} error={error} onRetry={reload}>
        {!items.length ? (
          <Card><EmptyState icon="qr" title="No batches in your store" description="QR codes can be generated once you have accepted a batch." /></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((b) => (
              <div key={b.id} className="card flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/app/batches/${b.id}`} className="block truncate font-bold text-slate-900 hover:text-brand-700">{b.productName}</Link>
                    <p className="font-mono text-xs text-slate-500">{b.batchCode}</p>
                  </div>
                  {b.qrGeneratedAt ? <Badge tone="green">QR issued</Badge> : <Badge tone="amber">No QR yet</Badge>}
                </div>
                <p className="mt-2 text-xs text-slate-500">From {b.originLocation} · {formatQuantity(b.quantity, b.unit)}</p>
                <div className="mt-auto pt-4">
                  {b.qrGeneratedAt ? (
                    <Button variant="secondary" className="w-full" icon="eye" loading={busyId === b.id} onClick={() => open(b, false)}>View QR code</Button>
                  ) : (
                    <Button className="w-full" icon="qr" loading={busyId === b.id} onClick={() => open(b, true)}>Generate QR code</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </AsyncContent>
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing ? `${viewing.productName} · ${viewing.batchCode}` : ''} description="Print this label and attach it to the product." size="lg">
        <QrCard qr={viewing} wide />
      </Modal>
    </div>
  );
}
