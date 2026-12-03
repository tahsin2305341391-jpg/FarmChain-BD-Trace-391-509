import { Button, Icon } from '../ui';
import { formatDateTime } from '../../utils/format';

/**
 * Shows a PASS / FAIL integrity verification result with the individual
 * verification steps, detected issues and the honest limitation statement.
 */
export default function IntegrityPanel({ verification, onReverify, loading = false, compact = false }) {
  if (!verification) return null;
  const pass = verification.result === 'PASS';
  return (
    <div className={`overflow-hidden rounded-2xl border ${pass ? 'border-brand-200' : 'border-red-200'}`}>
      <div className={`flex flex-col gap-3 p-5 ${pass ? 'bg-gradient-to-r from-brand-50 to-white' : 'bg-gradient-to-r from-red-50 to-white'}`}>
        <div className="flex items-start gap-3">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${pass ? 'bg-brand-600' : 'bg-red-600'} text-white shadow-sm`}>
            <Icon name={pass ? 'shieldCheck' : 'shieldAlert'} className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-bold uppercase tracking-wider ${pass ? 'text-brand-700' : 'text-red-700'}`}>
              Integrity verification · {verification.result}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-slate-800">{verification.message}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {verification.eventsChecked} event(s) checked · {formatDateTime(verification.verifiedAt)}
            </p>
          </div>
        </div>
        {onReverify && (
          <Button variant="secondary" size="sm" icon="refresh" loading={loading} onClick={onReverify} className="no-print self-start">Verify again</Button>
        )}
      </div>

      {!compact && (
        <div className="space-y-4 border-t border-slate-100 bg-white p-5">
          <ul className="grid gap-2">
            {verification.checks?.map((c) => (
              <li key={c.step} className="flex items-start gap-2 text-sm">
                <Icon name={c.passed ? 'checkCircle' : 'xCircle'} className={`mt-0.5 h-4 w-4 shrink-0 ${c.passed ? 'text-brand-600' : 'text-red-600'}`} />
                <span className="text-slate-700"><span className="text-slate-400">Step {c.step}.</span> {c.name}</span>
              </li>
            ))}
          </ul>
          {verification.issues?.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-bold text-red-800">Detected issues</p>
              <ul className="mt-2 space-y-1.5 text-sm text-red-700">
                {verification.issues.map((issue, i) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <li key={i} className="flex gap-2">
                    <span className="font-mono text-xs font-semibold">[{issue.code}]</span>
                    <span>{issue.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(verification.headHash || verification.storedHeadHash) && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Final chain hash (SHA-256)</p>
              <p className="hash mt-1">{verification.headHash || verification.storedHeadHash}</p>
            </div>
          )}
          <p className="flex gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
            {verification.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
