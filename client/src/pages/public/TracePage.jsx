import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert, Badge, Card, Icon, LoadingBlock, Photo, StatusBadge,
} from '../../components/ui';
import CustodyTimeline from '../../components/trace/CustodyTimeline';
import JourneyStepper from '../../components/trace/JourneyStepper';
import IntegrityPanel from '../../components/trace/IntegrityPanel';
import { publicApi } from '../../api/services';
import { useAsync } from '../../hooks/useAsync';
import {
  AVAILABILITY, BATCH_STATUS, ROLE_LABEL, formatDate, formatQuantity,
} from '../../utils/format';

function Fact({ icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={icon} className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="mt-0.5 break-words text-sm font-semibold text-slate-800">{value || '—'}</p>
      </div>
    </div>
  );
}

/** Public consumer traceability page (no login). */
export default function TracePage() {
  const { traceId } = useParams();
  const { data, loading, error, reload } = useAsync(() => publicApi.trace(traceId), [traceId]);
  const [verification, setVerification] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState(null);

  const reverify = async () => {
    setVerifying(true);
    setVerifyError(null);
    try {
      setVerification(await publicApi.verify(traceId));
    } catch (err) {
      setVerifyError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <div className="container-page py-16"><div className="card"><LoadingBlock label="Loading product history…" /></div></div>;
  if (error) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-lg text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-red-600"><Icon name={error.status === 404 || error.status === 422 ? 'search' : 'alert'} className="h-7 w-7" /></span>
          <h1 className="mt-4 text-2xl font-extrabold">{error.status === 404 || error.status === 422 ? 'Product not found' : 'Unable to load product'}</h1>
          <p className="mt-2 text-slate-500">{error.status === 404 || error.status === 422 ? 'We could not find a product for this traceability code. Check the code and try again.' : error.message}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/scan" className="btn-primary">Scan again</Link>
            {error.status !== 404 && error.status !== 422 && <button type="button" onClick={reload} className="btn-secondary">Retry</button>}
          </div>
        </div>
      </div>
    );
  }

  const { product, farmer, currentHolder, timeline } = data;
  const v = verification || data.verification;
  const pass = v.result === 'PASS';

  return (
    <div className="bg-slate-50">
      <div className="container-page py-8 sm:py-12">
        {/* Header */}
        <div className="card overflow-hidden">
          <Photo name="produce" overlay="left" eager sizes="(min-width: 1280px) 1216px, 100vw">
          <div className="px-6 py-8 text-white sm:px-8 sm:py-10">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-leaf-300">Product traceability record</p>
                <h1 className="mt-1 text-3xl font-extrabold text-white sm:text-4xl">{product.productName}</h1>
                <p className="mt-1 text-sm text-white/80">
                  {product.category}{product.variety ? ` · ${product.variety}` : ''} · Batch <span className="font-mono">{product.batchCode}</span>
                </p>
              </div>
              <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${pass ? 'bg-white text-brand-800' : 'bg-red-600 text-white'}`}>
                <Icon name={pass ? 'shieldCheck' : 'shieldAlert'} className="h-5 w-5" />
                {pass ? 'Custody record verified' : 'Integrity check failed'}
              </span>
            </div>
          </div>
          </Photo>
          <div className="border-b border-slate-100 px-6 py-7 sm:px-8">
            <p className="mb-5 text-xs font-bold uppercase tracking-wider text-slate-400">Supply chain progress</p>
            <JourneyStepper product={product} farmer={farmer} events={timeline} />
          </div>
          <div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
            <Fact icon="mapPin" label="Origin" value={`${product.originFarm}, ${product.originLocation}`} />
            <Fact icon="calendar" label="Harvested" value={formatDate(product.harvestDate)} />
            <Fact icon="sprout" label="Farmer" value={`${farmer.name}${farmer.location ? ` · ${farmer.location}` : ''}`} />
            <Fact icon="box" label="Batch quantity" value={formatQuantity(product.quantity, product.unit)} />
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:px-8">
            <span className="text-sm text-slate-500">Current stage:</span>
            <StatusBadge map={BATCH_STATUS} value={product.status} />
            <span className="text-sm text-slate-500">Held by <strong className="text-slate-700">{currentHolder.name}</strong> ({ROLE_LABEL[currentHolder.role]})</span>
            {product.availabilityStatus && (
              <>
                <span className="hidden text-slate-300 sm:inline">|</span>
                <span className="text-sm text-slate-500">Availability:</span>
                <StatusBadge map={AVAILABILITY} value={product.availabilityStatus} />
                {product.availabilityStatus !== 'OUT_OF_STOCK' && (
                  <Badge tone="slate">{formatQuantity(product.availableQuantity, product.unit)} available</Badge>
                )}
              </>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <Card title="Supply chain journey" subtitle={`${timeline.length} recorded custody events, oldest first`}>
              <CustodyTimeline events={timeline} verification={v} />
            </Card>
          </div>
          <div className="space-y-6 lg:col-span-2">
            {verifyError && <Alert tone="error">Could not re-run verification: {verifyError}</Alert>}
            <IntegrityPanel verification={v} onReverify={reverify} loading={verifying} />
            <Card title="What does this mean?">
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex gap-2"><Icon name="link" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> Each event is linked to the previous one by a SHA-256 hash.</li>
                <li className="flex gap-2"><Icon name="shieldCheck" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> “Verified” means none of the stored records were altered after they were written.</li>
                <li className="flex gap-2"><Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /> The record reflects what participants entered; it is not a laboratory test of the product.</li>
              </ul>
              <Link to="/scan" className="btn-secondary mt-5 w-full"><Icon name="scan" className="h-4 w-4" /> Scan another product</Link>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
