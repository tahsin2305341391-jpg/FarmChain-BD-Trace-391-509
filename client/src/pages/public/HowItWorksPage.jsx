import { Link } from 'react-router-dom';
import { Icon, PublicHero } from '../../components/ui';

const WORKFLOW = [
  { icon: 'sprout', role: 'Farmer', title: 'Product registration', text: 'The farmer registers a batch with product, quantity, unit, harvest date and origin. The system generates a unique batch code, a public trace code and the first (genesis) custody event.' },
  { icon: 'send', role: 'Farmer', title: 'Transfer request', text: 'The farmer sends a custody transfer request to a registered distributor. It stays PENDING until the distributor accepts or rejects it.' },
  { icon: 'truck', role: 'Distributor', title: 'Acceptance & movement', text: 'On acceptance, the distributor becomes the current custodian. Movement and location updates are recorded as they happen.' },
  { icon: 'store', role: 'Retailer', title: 'Retail transfer', text: 'The distributor requests a transfer to a retailer. After acceptance, the retailer manages product availability.' },
  { icon: 'qr', role: 'Retailer', title: 'QR code generation', text: 'The retailer generates a QR code linked to the batch\'s public traceability identifier and prints it on the product label.' },
  { icon: 'scan', role: 'Consumer', title: 'Consumer verification', text: 'Consumers scan the QR code to view product information, the chronological custody history and the integrity verification result — without an account.' },
];

const VERIFY = [
  'Retrieve custody events in chronological order',
  'Check that sequence numbers are continuous',
  'Validate each previous-hash reference',
  'Recalculate every event hash with SHA-256',
  'Compare calculated hashes with stored hashes',
  'Verify the final chain hash and event count',
];

export default function HowItWorksPage() {
  return (
    <div>
      <PublicHero
        photo="sorting"
        eyebrow="How it works"
        title="From harvest to shelf, every hand-over is recorded and linked"
        text="Six steps connect farmers, distributors, retailers and consumers through one verifiable custody history."
      />

      <section className="container-page py-14">
        <ol className="relative mx-auto max-w-3xl space-y-6">
          {WORKFLOW.map((s, i) => (
            <li key={s.title} className="card card-hover flex gap-5 p-6">
              <div className="flex flex-col items-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-700 text-white"><Icon name={s.icon} className="h-6 w-6" /></span>
                <span className="mt-2 font-display text-sm font-extrabold text-slate-300">0{i + 1}</span>
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-600">{s.role}</span>
                <h2 className="text-lg font-bold">{s.title}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-slate-200 bg-white py-14 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Data integrity</p>
            <h2 className="mt-2 text-3xl font-extrabold">SHA-256 hash-linked custody records</h2>
            <p className="mt-4 text-slate-600">
              Every custody event stores the batch identifier, sequence number, event type, actor, previous and new
              custodian, transfer identifier, event data, timestamp and the <strong>hash of the previous event</strong>.
              A SHA-256 hash of all of this becomes the event&apos;s own hash — and is embedded in the next event.
            </p>
            <p className="mt-3 text-slate-600">
              Changing any historical value changes its hash and breaks every link after it, so the verification
              procedure reports exactly which record no longer matches.
            </p>
            <div className="mt-6 rounded-xl bg-brand-950 p-4 font-mono text-xs leading-relaxed text-brand-100">
              <p><span className="text-slate-500">#1</span> prev: 0000…0000 → hash: <span className="text-harvest-400">a41f…9c2e</span></p>
              <p><span className="text-slate-500">#2</span> prev: <span className="text-harvest-400">a41f…9c2e</span> → hash: <span className="text-sky-300">77d0…13ab</span></p>
              <p><span className="text-slate-500">#3</span> prev: <span className="text-sky-300">77d0…13ab</span> → hash: 5be9…f004</p>
            </div>
          </div>
          <div className="card p-6 sm:p-8">
            <h3 className="font-bold">Verification procedure</h3>
            <ol className="mt-4 space-y-3">
              {VERIFY.map((v, i) => (
                <li key={v} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">{i + 1}</span>
                  {v}
                </li>
              ))}
            </ol>
            <p className="mt-6 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              Hash-linked records support tampering detection. They do not independently guarantee physical product
              authenticity or the accuracy of information originally entered.
            </p>
            <Link to="/scan" className="btn-primary mt-6 w-full">Try it — verify a product</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
