import { useEffect, useState } from 'react';
import {
  Alert, Button, Input, LoadingBlock, Modal, Select, Textarea,
} from '../ui';
import { profileApi, batchApi, transferApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useAsync';
import {
  AVAILABILITY, MOVEMENT_TYPES, ROLE_LABEL, formatQuantity,
} from '../../utils/format';

/** Send a custody transfer request to the next participant in the chain. */
export function TransferRequestModal({ open, onClose, batch, senderRole, onDone }) {
  const toast = useToast();
  const recipientRole = senderRole === 'FARMER' ? 'DISTRIBUTOR' : 'RETAILER';
  const [q, setQ] = useState('');
  const query = useDebounce(q);
  const [recipients, setRecipients] = useState(null);
  const [toUserId, setToUserId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setRecipients(null);
    profileApi.recipients(query)
      .then((list) => !cancelled && setRecipients(list))
      .catch((err) => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [open, query]);

  useEffect(() => {
    if (open) { setToUserId(''); setNote(''); setError(null); setQ(''); }
  }, [open]);

  const submit = async () => {
    if (!toUserId) { setError(`Select a ${ROLE_LABEL[recipientRole].toLowerCase()}.`); return; }
    setSaving(true);
    setError(null);
    try {
      const { message } = await transferApi.create({ batchId: batch.id, toUserId, note: note.trim() || null });
      toast.success(message);
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="Request custody transfer"
      description={`${batch?.productName} · ${batch?.batchCode} · ${formatQuantity(batch?.quantity, batch?.unit)}`}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button icon="send" loading={saving} onClick={submit}>Send request</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <p className="text-sm text-slate-600">
          The {ROLE_LABEL[recipientRole].toLowerCase()} must accept the request before custody changes.
          You remain the custodian until then.
        </p>
        <Input label={`Search ${ROLE_LABEL[recipientRole].toLowerCase()}s`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, organisation or location" />
        {recipients === null ? <LoadingBlock label="Loading recipients…" /> : recipients.length === 0 ? (
          <Alert tone="info">No active {ROLE_LABEL[recipientRole].toLowerCase()}s found.</Alert>
        ) : (
          <div className="max-h-60 space-y-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Recipient">
            {recipients.map((r) => (
              <label key={r.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${toUserId === r.id ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20' : 'border-slate-200 hover:border-slate-300'}`}>
                <input type="radio" name="recipient" value={r.id} checked={toUserId === r.id} onChange={() => setToUserId(r.id)} className="mt-1 accent-brand-600" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{r.organizationName || r.fullName}</span>
                  <span className="block text-xs text-slate-500">{r.fullName}{r.location ? ` · ${r.location}` : ''}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        <Textarea label="Note to recipient" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Pickup details, handling instructions…" />
      </div>
    </Modal>
  );
}

/** Distributor records a movement / location update (hash-chained). */
export function MovementModal({ open, onClose, batch, onDone }) {
  const toast = useToast();
  const [values, setValues] = useState({ movementType: 'PICKED_UP', location: '', note: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setValues({ movementType: 'PICKED_UP', location: '', note: '' }); setErrors({}); setError(null); }
  }, [open]);

  const submit = async () => {
    if (values.location.trim().length < 2) { setErrors({ location: 'Enter the current location.' }); return; }
    setSaving(true);
    setError(null);
    try {
      const { message } = await batchApi.recordMovement(batch.id, {
        movementType: values.movementType, location: values.location.trim(), note: values.note.trim() || null,
      });
      toast.success(message);
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
      if (err.errors) setErrors(err.errors);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="Record product movement"
      description={`${batch?.productName} · ${batch?.batchCode}`}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button icon="truck" loading={saving} onClick={submit}>Record movement</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Select label="Movement status" required value={values.movementType} onChange={(e) => setValues((v) => ({ ...v, movementType: e.target.value }))} options={MOVEMENT_TYPES} />
        <Input label="Current location" required value={values.location} error={errors.location} onChange={(e) => { setValues((v) => ({ ...v, location: e.target.value })); setErrors({}); }} placeholder="e.g. Tejgaon Warehouse, Dhaka" maxLength={200} />
        <Textarea label="Note" value={values.note} onChange={(e) => setValues((v) => ({ ...v, note: e.target.value }))} placeholder="Vehicle, temperature, condition…" maxLength={500} />
        <p className="text-xs text-slate-500">Location is entered manually (GPS/IoT tracking is outside the project scope).</p>
      </div>
    </Modal>
  );
}

/** Retailer updates availability status and remaining quantity. */
export function AvailabilityModal({ open, onClose, batch, onDone }) {
  const toast = useToast();
  const [status, setStatus] = useState('IN_STOCK');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && batch) {
      setStatus(batch.availabilityStatus || 'IN_STOCK');
      setQty(batch.availableQuantity ?? batch.quantity);
      setNote('');
      setError(null);
    }
  }, [open, batch]);

  const submit = async () => {
    setError(null);
    const n = status === 'OUT_OF_STOCK' ? 0 : Number(qty);
    if (status !== 'OUT_OF_STOCK' && (!Number.isFinite(n) || n <= 0)) { setError('Enter the available quantity (greater than zero).'); return; }
    if (n > Number(batch.quantity)) { setError(`Available quantity cannot exceed ${formatQuantity(batch.quantity, batch.unit)}.`); return; }
    setSaving(true);
    try {
      const { message } = await batchApi.updateAvailability(batch.id, { availabilityStatus: status, availableQuantity: n, note: note.trim() || null });
      toast.success(message);
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="Update availability"
      description={`${batch?.productName} · ${batch?.batchCode} · received ${formatQuantity(batch?.quantity, batch?.unit)}`}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button icon="check" loading={saving} onClick={submit}>Save availability</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Availability">
          {Object.entries(AVAILABILITY).map(([value, { label }]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={status === value}
              onClick={() => setStatus(value)}
              className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${status === value ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-500/20' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {status !== 'OUT_OF_STOCK' && (
          <Input label={`Available quantity (${batch?.unit})`} type="number" min="0.01" step="0.01" max={batch?.quantity} value={qty} onChange={(e) => setQty(e.target.value)} />
        )}
        <Textarea label="Note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Optional" />
      </div>
    </Modal>
  );
}

/** Accept / reject / cancel a transfer with an optional note. */
export function TransferResponseModal({ open, onClose, transfer, action, onDone }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setText(''); setError(null); } }, [open]);

  const config = {
    accept: { title: 'Accept custody transfer', button: 'Accept & take custody', label: 'Note (optional)', variant: 'primary', icon: 'check' },
    reject: { title: 'Reject transfer request', button: 'Reject transfer', label: 'Reason for rejection', variant: 'danger', icon: 'xCircle' },
    cancel: { title: 'Cancel transfer request', button: 'Cancel request', label: 'Reason (optional)', variant: 'danger', icon: 'ban' },
  }[action] || {};

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const value = text.trim() || null;
      const fn = action === 'accept' ? transferApi.accept : action === 'reject' ? transferApi.reject : transferApi.cancel;
      const { message } = await fn(transfer.id, value);
      toast.success(message);
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!transfer) return null;
  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={config.title}
      description={`${transfer.batch?.productName} · ${transfer.batch?.batchCode} · ${formatQuantity(transfer.batch?.quantity, transfer.batch?.unit)}`}
      size="sm"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Back</Button>
          <Button variant={config.variant} icon={config.icon} loading={saving} onClick={submit}>{config.button}</Button>
        </>
      )}
    >
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {action === 'accept' && (
          <p className="text-sm text-slate-600">
            By accepting, you confirm you have received this batch. You will become its current custodian and the
            change will be recorded permanently in the hash-linked custody chain.
          </p>
        )}
        {action === 'reject' && <p className="text-sm text-slate-600">Custody stays with the sender. The rejection is recorded in the custody history.</p>}
        {action === 'cancel' && <p className="text-sm text-slate-600">The recipient will no longer be able to accept this request.</p>}
        <Textarea label={config.label} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
      </div>
    </Modal>
  );
}
