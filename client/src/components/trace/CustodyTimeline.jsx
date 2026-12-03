import { useState } from 'react';
import { Icon } from '../ui';
import { AVAILABILITY, MOVEMENT_LABEL, ROLE_LABEL, formatDateTime, shortHash } from '../../utils/format';

const EVENT_STYLE = {
  BATCH_REGISTERED: { icon: 'sprout', color: 'bg-brand-600 text-white' },
  BATCH_UPDATED: { icon: 'edit', color: 'bg-slate-500 text-white' },
  TRANSFER_REQUESTED: { icon: 'send', color: 'bg-amber-500 text-white' },
  TRANSFER_ACCEPTED: { icon: 'swap', color: 'bg-brand-600 text-white' },
  TRANSFER_REJECTED: { icon: 'xCircle', color: 'bg-red-500 text-white' },
  TRANSFER_CANCELLED: { icon: 'ban', color: 'bg-slate-400 text-white' },
  MOVEMENT_RECORDED: { icon: 'truck', color: 'bg-sky-600 text-white' },
  AVAILABILITY_UPDATED: { icon: 'layers', color: 'bg-violet-600 text-white' },
  QR_GENERATED: { icon: 'qr', color: 'bg-slate-800 text-white' },
};

function Detail({ label, value }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-xs text-slate-600 ring-1 ring-inset ring-slate-200">
      <span className="font-semibold text-slate-500">{label}:</span> {value}
    </span>
  );
}

function EventDetails({ event }) {
  const d = event.details || {};
  switch (event.eventType) {
    case 'MOVEMENT_RECORDED':
      return (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Detail label="Status" value={MOVEMENT_LABEL[d.movementType] || d.movementType} />
          <Detail label="Location" value={d.location} />
          <Detail label="Note" value={d.note} />
        </div>
      );
    case 'AVAILABILITY_UPDATED':
      return (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Detail label="Availability" value={AVAILABILITY[d.availabilityStatus]?.label} />
          <Detail label="Available" value={d.availableQuantity} />
        </div>
      );
    case 'TRANSFER_REQUESTED':
    case 'TRANSFER_ACCEPTED':
      return d.note ? <div className="mt-2"><Detail label="Note" value={d.note} /></div> : null;
    case 'TRANSFER_REJECTED':
    case 'TRANSFER_CANCELLED':
      return d.reason ? <div className="mt-2"><Detail label="Reason" value={d.reason} /></div> : null;
    case 'BATCH_UPDATED': {
      const changes = d.changes ? Object.entries(d.changes) : [];
      if (changes.length) {
        return (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {changes.map(([field, c]) => <Detail key={field} label={field} value={`${c.from ?? '—'} → ${c.to ?? '—'}`} />)}
          </div>
        );
      }
      return d.changedFields?.length ? <div className="mt-2"><Detail label="Changed" value={d.changedFields.join(', ')} /></div> : null;
    }
    default:
      return null;
  }
}

/**
 * Chronological custody history. Each entry shows who acted, what happened and
 * the SHA-256 link to the previous record. `verification` (optional) marks
 * individual events that failed hash verification.
 */
export default function CustodyTimeline({ events = [], verification }) {
  const [showHashes, setShowHashes] = useState(false);
  const invalidSeq = new Set(
    (verification?.issues || []).filter((i) => i.sequenceNo).map((i) => i.sequenceNo),
  );

  if (!events.length) return <p className="py-6 text-center text-sm text-slate-500">No custody events recorded yet.</p>;

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button type="button" onClick={() => setShowHashes((s) => !s)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-800">
          <Icon name="hash" className="h-4 w-4" /> {showHashes ? 'Hide' : 'Show'} SHA-256 hashes
        </button>
      </div>
      <ol className="relative">
        {events.map((event, index) => {
          const style = EVENT_STYLE[event.eventType] || { icon: 'info', color: 'bg-slate-500 text-white' };
          const broken = invalidSeq.has(event.sequenceNo);
          const last = index === events.length - 1;
          return (
            <li key={`${event.sequenceNo}-${event.eventHash}`} className="relative flex gap-4 pb-6">
              {!last && <span className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 bg-slate-200" aria-hidden="true" />}
              <span className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full ring-4 ring-white ${broken ? 'bg-red-600 text-white' : style.color}`}>
                <Icon name={broken ? 'shieldAlert' : style.icon} className="h-5 w-5" />
              </span>
              <div className={`min-w-0 flex-1 rounded-xl border p-4 ${broken ? 'border-red-200 bg-red-50/60' : 'border-slate-200 bg-white'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Event #{event.sequenceNo}</p>
                    <h3 className="text-sm font-bold text-slate-900">{event.title}</h3>
                  </div>
                  <time className="text-xs text-slate-500" dateTime={event.timestamp}>{formatDateTime(event.timestamp)}</time>
                </div>
                <p className="mt-1.5 text-sm text-slate-600">{event.description}</p>
                {event.actor && (
                  <p className="mt-2 text-xs text-slate-500">
                    By <span className="font-semibold text-slate-700">{event.actor.name}</span>
                    {event.actor.role && <> · {ROLE_LABEL[event.actor.role]}</>}
                    {event.actor.location && <> · {event.actor.location}</>}
                  </p>
                )}
                <EventDetails event={event} />
                {broken && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-700">
                    <Icon name="alert" className="h-4 w-4" /> This record failed integrity verification.
                  </p>
                )}
                {showHashes && (
                  <div className="mt-3 space-y-1 rounded-lg bg-slate-50 p-2.5">
                    <p className="hash"><span className="font-semibold text-slate-600">prev:</span> {event.previousHash}</p>
                    <p className="hash"><span className="font-semibold text-slate-600">hash:</span> {event.eventHash}</p>
                  </div>
                )}
                {!showHashes && (
                  <p className="mt-2 font-mono text-[11px] text-slate-400" title={event.eventHash}>
                    <Icon name="link" className="mr-1 inline h-3 w-3" />{shortHash(event.eventHash)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
