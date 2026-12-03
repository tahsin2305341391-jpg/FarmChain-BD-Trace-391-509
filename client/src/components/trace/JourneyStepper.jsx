import { Icon } from '../ui';
import { formatDate } from '../../utils/format';

const ORDER = { AT_FARM: 0, WITH_DISTRIBUTOR: 1, WITH_RETAILER: 2 };

/** First accepted transfer whose acting party has the given role (from the real event list). */
function acceptedBy(events, role) {
  return events.find((e) => e.eventType === 'TRANSFER_ACCEPTED' && e.actor?.role === role) || null;
}

/**
 * Farmer → Harvest → Distributor → Retailer → Consumer.
 * Stages are derived only from the batch status and recorded custody events; stages that
 * have not happened are shown as "Not yet reached" rather than being filled in.
 */
export default function JourneyStepper({ product, farmer, events = [] }) {
  const stage = ORDER[product.status] ?? 0;
  const dist = acceptedBy(events, 'DISTRIBUTOR');
  const ret = acceptedBy(events, 'RETAILER');
  const steps = [
    { icon: 'user', title: 'Farmer', done: true, detail: farmer?.name || 'Registered farmer' },
    { icon: 'sprout', title: 'Harvest', done: Boolean(product.harvestDate), detail: product.harvestDate ? formatDate(product.harvestDate) : 'Not recorded' },
    { icon: 'truck', title: 'Distributor', done: stage >= 1, detail: stage >= 1 ? (dist?.actor?.name || 'Accepted by distributor') : 'Not yet reached' },
    { icon: 'store', title: 'Retailer', done: stage >= 2, detail: stage >= 2 ? (ret?.actor?.name || 'Accepted by retailer') : 'Not yet reached' },
    { icon: 'scan', title: 'Consumer', done: stage >= 2, current: true, detail: stage >= 2 ? 'Available to verify' : 'Not yet at retail' },
  ];
  return (
    <ol className="grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-0" aria-label="Supply chain stages">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={s.title} className="relative flex items-center gap-3 sm:flex-col sm:items-center sm:gap-0 sm:text-center">
            {!last && (
              <span
                className={`absolute left-[19px] top-10 h-[calc(100%-1rem)] w-0.5 sm:left-1/2 sm:top-5 sm:h-0.5 sm:w-full ${steps[i + 1].done ? 'bg-brand-500' : 'bg-slate-200'}`}
                aria-hidden="true"
              />
            )}
            <span className={`relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full ring-4 ring-white ${
              s.done ? 'bg-brand-700 text-white' : 'border-2 border-dashed border-slate-300 bg-white text-slate-400'
            }`}
            >
              <Icon name={s.done ? (s.current ? s.icon : 'check') : s.icon} className="h-5 w-5" strokeWidth={s.done && !s.current ? 2.4 : 1.8} />
            </span>
            <div className="min-w-0 sm:mt-3 sm:px-2">
              <p className={`text-sm font-bold ${s.done ? 'text-slate-900' : 'text-slate-400'}`}>{s.title}</p>
              <p className={`truncate text-xs ${s.done ? 'text-slate-500' : 'text-slate-400'}`} title={s.detail}>{s.detail}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
