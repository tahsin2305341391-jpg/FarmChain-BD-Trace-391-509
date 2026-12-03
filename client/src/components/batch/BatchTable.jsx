import { Link } from 'react-router-dom';
import { Badge, Icon, StatusBadge } from '../ui';
import {
  AVAILABILITY, BATCH_STATUS, displayName, formatDate, formatQuantity,
} from '../../utils/format';

/**
 * Responsive batch list: a table on desktop, stacked cards on mobile.
 * `columns` toggles optional columns; `actions(batch)` renders row actions.
 */
export default function BatchTable({ batches, showFarmer = false, showCustodian = true, showAvailability = false, actions }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="table-base">
          <thead>
            <tr>
              <th>Batch</th>
              <th>Quantity</th>
              <th>Harvested</th>
              {showFarmer && <th>Farmer</th>}
              {showCustodian && <th>Current custodian</th>}
              <th>Status</th>
              {showAvailability && <th>Availability</th>}
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {batches.map((b) => (
              <tr key={b.id}>
                <td>
                  <Link to={`/app/batches/${b.id}`} className="font-semibold text-slate-900 hover:text-brand-700">{b.productName}</Link>
                  <p className="whitespace-nowrap font-mono text-xs text-slate-500">{b.batchCode}</p>
                </td>
                <td className="whitespace-nowrap">{formatQuantity(b.quantity, b.unit)}</td>
                <td className="whitespace-nowrap">{formatDate(b.harvestDate)}</td>
                {showFarmer && <td>{displayName(b.farmer)}</td>}
                {showCustodian && <td>{displayName(b.currentCustodian)}</td>}
                <td>
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge map={BATCH_STATUS} value={b.status} />
                    {b.pendingTransfer && <Badge tone="amber">Transfer pending</Badge>}
                  </div>
                </td>
                {showAvailability && (
                  <td>
                    <StatusBadge map={AVAILABILITY} value={b.availabilityStatus} />
                    {b.availableQuantity !== null && b.availableQuantity !== undefined && (
                      <p className="mt-1 text-xs text-slate-500">{formatQuantity(b.availableQuantity, b.unit)} left</p>
                    )}
                  </td>
                )}
                <td className="text-right">
                  <div className="flex justify-end gap-1.5">
                    {actions ? actions(b) : null}
                    <Link to={`/app/batches/${b.id}`} className="btn-secondary btn-sm">View</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {batches.map((b) => (
          <li key={b.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link to={`/app/batches/${b.id}`} className="font-semibold text-slate-900">{b.productName}</Link>
                <p className="whitespace-nowrap font-mono text-xs text-slate-500">{b.batchCode}</p>
              </div>
              <StatusBadge map={BATCH_STATUS} value={b.status} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
              <span><Icon name="box" className="mr-1 inline h-3.5 w-3.5" />{formatQuantity(b.quantity, b.unit)}</span>
              <span><Icon name="calendar" className="mr-1 inline h-3.5 w-3.5" />{formatDate(b.harvestDate)}</span>
              {showCustodian && <span><Icon name="user" className="mr-1 inline h-3.5 w-3.5" />{displayName(b.currentCustodian)}</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {b.pendingTransfer && <Badge tone="amber">Transfer pending</Badge>}
              {showAvailability && <StatusBadge map={AVAILABILITY} value={b.availabilityStatus} />}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {actions ? actions(b) : null}
              <Link to={`/app/batches/${b.id}`} className="btn-secondary btn-sm">View details</Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
