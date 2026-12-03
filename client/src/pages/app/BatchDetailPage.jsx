import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert, AsyncContent, Badge, Button, Card, DefinitionList, Icon, Modal, PageHeader, StatusBadge, CopyButton,
} from '../../components/ui';
import CustodyTimeline from '../../components/trace/CustodyTimeline';
import IntegrityPanel from '../../components/trace/IntegrityPanel';
import QrCard from '../../components/qr/QrCard';
import BatchForm from '../../components/batch/BatchForm';
import {
  AvailabilityModal, MovementModal, TransferRequestModal, TransferResponseModal,
} from '../../components/batch/ActionModals';
import { batchApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  AVAILABILITY, BATCH_STATUS, MOVEMENT_LABEL, ROLE_LABEL, displayName, formatDate, formatDateTime, formatQuantity,
} from '../../utils/format';

export default function BatchDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [modal, setModal] = useState(null);
  const [verification, setVerification] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [qr, setQr] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);

  const load = useCallback(async () => {
    const [batch, events, movements] = await Promise.all([batchApi.get(id), batchApi.events(id), batchApi.movements(id)]);
    let qrData = null;
    if (batch.qrGeneratedAt) qrData = await batchApi.getQr(id).catch(() => null);
    setQr(qrData);
    return { batch, events, movements };
  }, [id]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const verify = async () => {
    setVerifying(true);
    try {
      setVerification(await batchApi.verify(id));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const generateQr = async () => {
    setQrLoading(true);
    try {
      const { data: q, message } = await batchApi.generateQr(id);
      setQr(q);
      toast.success(message);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setQrLoading(false);
    }
  };

  const refresh = () => { setVerification(null); reload(); };

  return (
    <AsyncContent loading={loading && !data} error={error} onRetry={reload}>
      {data && (() => {
        const { batch, events, movements } = data;
        const isCustodian = batch.currentCustodian.id === user.id;
        const pending = batch.pendingTransfer;
        const canEdit = user.role === 'FARMER' && batch.farmer.id === user.id && batch.status === 'AT_FARM'
          && !events.some((e) => e.eventType === 'TRANSFER_REQUESTED');
        const canTransfer = isCustodian && !pending
          && ((user.role === 'FARMER' && batch.status === 'AT_FARM') || (user.role === 'DISTRIBUTOR' && batch.status === 'WITH_DISTRIBUTOR'));
        const canMove = isCustodian && user.role === 'DISTRIBUTOR' && batch.status === 'WITH_DISTRIBUTOR';
        const isRetailHolder = isCustodian && user.role === 'RETAILER' && batch.status === 'WITH_RETAILER';
        const pendingForMe = pending && pending.toUserId === user.id;
        const pendingFromMe = pending && pending.fromUserId === user.id;
        const pendingTransfer = pending ? {
          id: pending.id, batch: { productName: batch.productName, batchCode: batch.batchCode, quantity: batch.quantity, unit: batch.unit },
        } : null;

        return (
          <div>
            <PageHeader
              back={{ to: user.role === 'ADMIN' || user.role === 'FARMER' ? '/app/batches' : '/app/inventory', label: 'Back to batches' }}
              title={batch.productName}
              description={`${batch.category}${batch.variety ? ` · ${batch.variety}` : ''} · Batch ${batch.batchCode}`}
              actions={(
                <>
                  <Link to={`/trace/${batch.publicTraceId}`} target="_blank" className="btn-secondary"><Icon name="eye" className="h-4 w-4" /> Public page</Link>
                  {canEdit && <Button variant="secondary" icon="edit" onClick={() => setModal('edit')}>Edit details</Button>}
                  {canTransfer && <Button icon="send" onClick={() => setModal('transfer')}>Transfer custody</Button>}
                  {canMove && <Button icon="truck" onClick={() => setModal('movement')}>Record movement</Button>}
                  {isRetailHolder && <Button icon="layers" onClick={() => setModal('availability')}>Update availability</Button>}
                </>
              )}
            />

            {pending && (
              <div className="mb-6">
                <Alert tone="warning" title="Custody transfer pending">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      Waiting for <strong>{pending.toOrganization || pending.toName}</strong> ({ROLE_LABEL[pending.toRole]}) to respond since {formatDateTime(pending.createdAt)}.
                    </span>
                    <span className="flex gap-2">
                      {pendingForMe && (
                        <>
                          <Button size="sm" icon="check" onClick={() => setModal('accept')}>Accept</Button>
                          <Button size="sm" variant="secondary" onClick={() => setModal('reject')}>Reject</Button>
                        </>
                      )}
                      {pendingFromMe && <Button size="sm" variant="secondary" icon="ban" onClick={() => setModal('cancel')}>Cancel request</Button>}
                    </span>
                  </div>
                </Alert>
              </div>
            )}

            <div className="grid gap-6 xl:grid-cols-3">
              <div className="space-y-6 xl:col-span-2">
                <Card title="Batch information" actions={<StatusBadge map={BATCH_STATUS} value={batch.status} />}>
                  <DefinitionList items={[
                    ['Batch code', <span key="c" className="font-mono">{batch.batchCode}</span>],
                    ['Product', `${batch.productName}${batch.variety ? ` (${batch.variety})` : ''}`],
                    ['Quantity', formatQuantity(batch.quantity, batch.unit)],
                    ['Harvest date', formatDate(batch.harvestDate)],
                    ['Farm', batch.originFarm],
                    ['Origin location', batch.originLocation],
                    ['Farmer', `${displayName(batch.farmer)}${batch.farmer.location ? ` · ${batch.farmer.location}` : ''}`],
                    ['Current custodian', `${displayName(batch.currentCustodian)} (${ROLE_LABEL[batch.currentCustodian.role]})`],
                    ['Registered', formatDateTime(batch.createdAt)],
                    ['Custody events', batch.eventCount],
                    batch.status === 'WITH_RETAILER' && ['Availability', (
                      <span key="a" className="flex flex-wrap items-center gap-2">
                        <StatusBadge map={AVAILABILITY} value={batch.availabilityStatus} />
                        <span className="text-xs text-slate-500">{formatQuantity(batch.availableQuantity, batch.unit)} available</span>
                      </span>
                    )],
                    batch.notes && ['Notes', batch.notes],
                  ]}
                  />
                  <div className="mt-5 rounded-xl bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Chain head (SHA-256)</p>
                      <CopyButton value={batch.chainHeadHash} label="Copy hash" />
                    </div>
                    <p className="hash">{batch.chainHeadHash}</p>
                  </div>
                </Card>

                <Card title="Custody history" subtitle="Chronological, hash-linked custody events">
                  <CustodyTimeline events={events} verification={verification} />
                </Card>
              </div>

              <div className="space-y-6">
                <Card title="Integrity verification" subtitle="Recalculate every SHA-256 hash in this batch's chain">
                  {verification ? (
                    <IntegrityPanel verification={verification} onReverify={verify} loading={verifying} />
                  ) : (
                    <div className="text-center">
                      <Icon name="shield" className="mx-auto h-10 w-10 text-brand-600" />
                      <p className="mt-2 text-sm text-slate-500">Check that none of the {batch.eventCount} stored custody records were modified.</p>
                      <Button className="mt-4 w-full" icon="shieldCheck" loading={verifying} onClick={verify}>Verify integrity</Button>
                    </div>
                  )}
                </Card>

                {(batch.status === 'WITH_RETAILER' || qr) && (
                  <Card title="Consumer QR code">
                    {qr ? <QrCard qr={qr} /> : isRetailHolder ? (
                      <div className="text-center">
                        <Icon name="qr" className="mx-auto h-10 w-10 text-brand-600" />
                        <p className="mt-2 text-sm text-slate-500">Generate a QR label that links consumers to this batch&apos;s public traceability page.</p>
                        <Button className="mt-4 w-full" icon="qr" loading={qrLoading} onClick={generateQr}>Generate QR code</Button>
                      </div>
                    ) : <p className="text-sm text-slate-500">The retailer has not generated a QR code yet.</p>}
                  </Card>
                )}

                <Card title="Movement records" subtitle="Recorded by distributors">
                  {movements.length ? (
                    <ul className="space-y-3">
                      {movements.map((m) => (
                        <li key={m.id} className="flex gap-3">
                          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-700"><Icon name="mapPin" className="h-4 w-4" /></span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800">{MOVEMENT_LABEL[m.movementType]} · {m.location}</p>
                            <p className="text-xs text-slate-500">{formatDateTime(m.recordedAt)} · {displayName(m.recordedBy)}</p>
                            {m.note && <p className="mt-0.5 text-xs text-slate-600">{m.note}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-slate-500">No movement records yet.</p>}
                  {canMove && <Button variant="secondary" className="mt-4 w-full" icon="plus" onClick={() => setModal('movement')}>Add movement</Button>}
                </Card>

                <Card title="Public traceability">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Trace code</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-800">{batch.publicTraceId}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link to={`/trace/${batch.publicTraceId}`} target="_blank" className="btn-secondary btn-sm"><Icon name="eye" className="h-4 w-4" /> Open public page</Link>
                    <Badge tone="slate">No login required</Badge>
                  </div>
                </Card>
              </div>
            </div>

            <TransferRequestModal open={modal === 'transfer'} onClose={() => setModal(null)} batch={batch} senderRole={user.role} onDone={refresh} />
            <MovementModal open={modal === 'movement'} onClose={() => setModal(null)} batch={batch} onDone={refresh} />
            <AvailabilityModal open={modal === 'availability'} onClose={() => setModal(null)} batch={batch} onDone={refresh} />
            <TransferResponseModal open={['accept', 'reject', 'cancel'].includes(modal)} action={modal} transfer={pendingTransfer} onClose={() => setModal(null)} onDone={refresh} />
            <Modal open={modal === 'edit'} onClose={() => setModal(null)} title="Correct batch details" description="Allowed only before any transfer is requested. The correction is recorded in the custody chain." size="lg">
              <BatchForm
                isEdit
                initial={{
                  quantity: batch.quantity, unit: batch.unit, harvestDate: batch.harvestDate, originFarm: batch.originFarm, originLocation: batch.originLocation, notes: batch.notes || '',
                }}
                submitLabel="Save corrections"
                onCancel={() => setModal(null)}
                onSubmit={async (payload) => {
                  const { message } = await batchApi.update(batch.id, payload);
                  toast.success(message);
                  setModal(null);
                  refresh();
                }}
              />
            </Modal>
          </div>
        );
      })()}
    </AsyncContent>
  );
}
