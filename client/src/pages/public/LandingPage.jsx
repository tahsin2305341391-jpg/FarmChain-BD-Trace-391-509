import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon, Photo } from '../../components/ui';
import { publicApi } from '../../api/services';
import { extractTraceId } from '../../utils/format';

/* ------------------------------------------------------------------ content */
const JOURNEY = [
  { icon: 'sprout', title: 'Farmer', text: 'Registers the harvest batch: crop, quantity, harvest date and farm location.', photo: 'riceHarvest' },
  { icon: 'calendar', title: 'Harvest record', text: 'The first custody event is written and sealed with a SHA-256 hash.', photo: 'sorting' },
  { icon: 'truck', title: 'Distributor', text: 'Accepts the transfer, then logs pick-up, warehouse and transit movements.', photo: 'transport' },
  { icon: 'store', title: 'Retailer', text: 'Accepts the batch, manages stock availability and prints a QR label.', photo: 'market' },
  { icon: 'scan', title: 'Consumer', text: 'Scans the QR code to see the full journey and an integrity check.', photo: 'produce' },
];

const STEPS = [
  { n: '01', title: 'Register the harvest', text: 'Farmers add their crops to a product catalogue and register each harvest as a batch with quantity, unit, harvest date and origin.' },
  { n: '02', title: 'Request a transfer', text: 'The current holder sends a transfer request to the next partner. Custody does not move until the recipient accepts.' },
  { n: '03', title: 'Accept and record', text: 'Distributors and retailers accept or reject incoming batches. Every decision and movement is appended to the batch history.' },
  { n: '04', title: 'Verify with a QR code', text: 'Retailers generate a QR label. Anyone can scan it, without an account, to see where the food came from.' },
];

const FEATURES = [
  { icon: 'shieldCheck', title: 'Hash-linked custody records', text: 'Each event stores the SHA-256 hash of the previous one, so later changes to stored history can be detected.' },
  { icon: 'swap', title: 'Accept-to-transfer custody', text: 'Hand-overs stay pending until the intended partner accepts. Rejected transfers never change ownership.' },
  { icon: 'qr', title: 'Printable QR labels', text: 'Retailers issue PNG or SVG labels that open a public product history page on any smartphone.' },
  { icon: 'truck', title: 'Movement tracking', text: 'Distributors record pick-up, warehouse, transit and delivery points as part of the custody trail.' },
  { icon: 'lock', title: 'Role-based access', text: 'Farmers, distributors, retailers and administrators each see only the actions they are allowed to take.' },
  { icon: 'activity', title: 'Monitoring and audit', text: 'Administrators review user accounts, transfers, audit logs and run integrity checks across every batch.' },
];

const BENEFITS = [
  {
    role: 'Farmers', photo: 'vegetableFarm', icon: 'sprout',
    points: ['Show buyers exactly where and when a crop was harvested', 'Keep a clear record of every batch sent to distributors', 'Build a reputation that follows the produce to the shelf'],
  },
  {
    role: 'Distributors', photo: 'transport', icon: 'truck',
    points: ['Accept only the batches you actually receive', 'Record pick-up, warehouse and transit points', 'Forward stock to retailers with a documented hand-over'],
  },
  {
    role: 'Retailers', photo: 'market', icon: 'store',
    points: ['Know the origin of every batch on your shelves', 'Update stock availability for customers', 'Print QR labels that answer the question “where is this from?”'],
  },
];

/* --------------------------------------------------------------- sections */
function SectionHeading({ eyebrow, title, text, center = false, light = false }) {
  return (
    <div className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className={`eyebrow ${light ? 'text-leaf-300' : ''}`}>{eyebrow}</p>
      <h2 className={`mt-3 text-3xl font-extrabold leading-tight sm:text-4xl ${light ? 'text-white' : ''}`}>{title}</h2>
      {text && <p className={`mt-4 text-base leading-relaxed ${light ? 'text-brand-50/80' : 'text-slate-500'}`}>{text}</p>}
    </div>
  );
}

function Stat({ value, label }) {
  return (
    <div className="px-4 py-5 text-center sm:px-6">
      <p className="font-display text-3xl font-extrabold text-brand-700 sm:text-4xl">{value ?? '—'}</p>
      <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
    </div>
  );
}

function TraceForm({ dark = false }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const id = extractTraceId(code);
    if (!id) { setError('Enter the traceability code printed under the QR label, or paste the full link.'); return; }
    navigate(`/trace/${id}`);
  };
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="trace-code" className={`label ${dark ? 'text-brand-50' : ''}`}>Traceability code or link</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="trace-code"
          value={code}
          onChange={(e) => { setCode(e.target.value); setError(''); }}
          className={`input flex-1 ${error ? 'input-error' : ''}`}
          placeholder="e.g. DXn87rEpXOwOVHpu"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'trace-code-error' : undefined}
        />
        <button type="submit" className={dark ? 'btn-light' : 'btn-primary'}>Trace product <Icon name="arrowRight" className="h-4 w-4" /></button>
      </div>
      {error && <p id="trace-code-error" className={`mt-2 text-xs font-medium ${dark ? 'text-red-200' : 'text-red-600'}`}>{error}</p>}
    </form>
  );
}

export default function LandingPage() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    publicApi.stats().then(setStats).catch(() => setStats(null));
  }, []);

  return (
    <div>
      {/* 2-5. Hero with photograph, headline and calls to action */}
      <section className="relative">
        <Photo name="hero" eager overlay="left" sizes="100vw" className="min-h-[34rem] lg:min-h-[40rem]">
          <div className="container-page flex min-h-[34rem] flex-col justify-center py-20 lg:min-h-[40rem]">
            <div className="max-w-2xl animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white ring-1 ring-inset ring-white/25 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-leaf-400" /> Farm-to-table traceability for Bangladesh
              </span>
              <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] text-white sm:text-5xl lg:text-[3.6rem]">
                From the paddy field to your plate, every hand-over on record.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-brand-50/90 sm:text-lg">
                FarmChain Trace follows each harvest batch from the farmer, through distributors and retailers, to the
                consumer. Custody moves only when a partner accepts it, and the history is protected by SHA-256 hash links.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link to="/scan" className="btn-light px-5"><Icon name="scan" className="h-4 w-4" /> Verify a product</Link>
                <Link to="/register" className="btn-outline-light px-5">Join as a partner <Icon name="arrowRight" className="h-4 w-4" /></Link>
              </div>
            </div>
          </div>
        </Photo>

        {/* 6. Platform statistics (live API data) */}
        <div className="container-page relative -mt-14 lg:-mt-16">
          <div className="card grid grid-cols-2 divide-slate-100 shadow-lift lg:grid-cols-4 lg:divide-x [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(-n+2)]:border-slate-100 lg:[&>*:nth-child(-n+2)]:border-b-0">
            <Stat value={stats?.batches} label="Batches recorded" />
            <Stat value={stats?.events} label="Custody events" />
            <Stat value={stats?.farmers} label="Active farmers" />
            <Stat value={stats?.partners} label="Distribution partners" />
          </div>
          <p className="mt-3 text-center text-xs text-slate-400">
            {stats ? 'Live figures from the FarmChain Trace database.' : 'Live figures appear here when the platform service is reachable.'}
          </p>
        </div>
      </section>

      {/* 7. How it works */}
      <section className="section container-page">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow="How FarmChain Trace works"
              title="Four steps from harvest to a verified shelf label"
              text="The platform mirrors how produce already moves in Bangladesh, from village farms to upazila collection points, wholesale markets and neighbourhood shops, and adds an accountable record to each step."
            />
            <Photo name="sorting" sizes="40vw" className="mt-8 hidden aspect-[4/3] rounded-3xl lg:block" />
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:col-span-7 lg:self-center">
            {STEPS.map((s) => (
              <li key={s.n} className="card card-hover p-6">
                <span className="font-display text-sm font-extrabold text-brand-500">{s.n}</span>
                <h3 className="mt-3 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 8. Supply chain visualisation */}
      <section className="section border-y border-slate-200 bg-white">
        <div className="container-page">
          <SectionHeading
            center
            eyebrow="The journey"
            title="Farmer → Harvest → Distributor → Retailer → Consumer"
            text="Each stage below is a real record type in FarmChain Trace. A batch only advances when the next partner accepts it."
          />
          <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {JOURNEY.map((j, i) => (
              <li key={j.title} className="group relative">
                <div className="card overflow-hidden">
                  <Photo name={j.photo} sizes="(min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw" className="aspect-[4/3]" imgClassName="transition duration-500 group-hover:scale-105" />
                  <div className="p-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white"><Icon name={j.icon} className="h-[18px] w-[18px]" /></span>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Stage {i + 1}</span>
                    </div>
                    <h3 className="mt-3 font-bold">{j.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{j.text}</p>
                  </div>
                </div>
                {i < JOURNEY.length - 1 && (
                  <span className="absolute -right-4 top-[38%] z-10 hidden h-7 w-7 place-items-center rounded-full bg-white text-brand-600 shadow-soft ring-1 ring-slate-200 lg:grid" aria-hidden="true">
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 9. Key platform features */}
      <section className="section container-page">
        <SectionHeading eyebrow="Platform features" title="Built for accountable, transparent supply chains" />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card card-hover p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-600/10"><Icon name={f.icon} className="h-5 w-5" /></span>
              <h3 className="mt-5 font-bold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 10. Product traceability explanation */}
      <section className="section bg-brand-950 text-white">
        <div className="container-page grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeading
              light
              eyebrow="Product traceability"
              title="A history that shows if it has been changed"
              text="Every custody event, from registration to each accepted transfer and movement, is stored in order. Each record includes the SHA-256 hash of the record before it, so editing or deleting an old entry breaks the chain and the verification fails."
            />
            <ul className="mt-8 space-y-4 text-sm text-brand-50/85">
              {[
                'Records are append-only; corrections are added as new events.',
                'Anyone can re-run the integrity check from the public product page.',
                'The check shows whether stored records are intact. It is not a laboratory test of the food itself.',
              ].map((t) => (
                <li key={t} className="flex gap-3"><Icon name="checkCircle" className="mt-0.5 h-5 w-5 shrink-0 text-leaf-400" /> {t}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-3" aria-label="Illustration of hash-linked custody events">
            {[
              ['#1', 'Batch registered by farmer', '9f2c…41ab', '0000…0000'],
              ['#2', 'Transfer accepted by distributor', 'c71e…08d3', '9f2c…41ab'],
              ['#3', 'Movement recorded: at warehouse', '5ad0…e912', 'c71e…08d3'],
              ['#4', 'Transfer accepted by retailer', 'e48b…7c25', '5ad0…e912'],
            ].map(([n, title, hash, prev], i) => (
              <div key={n} className="relative">
                <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-leaf-500/15 font-display text-sm font-bold text-leaf-300">{n}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white">{title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-brand-50/60">prev {prev} → hash {hash}</p>
                  </div>
                  <Icon name="link" className="h-4 w-4 shrink-0 text-leaf-400" />
                </div>
                {i < 3 && <span className="ml-9 block h-3 w-px bg-white/20" aria-hidden="true" />}
              </div>
            ))}
            <p className="pt-2 text-xs text-brand-50/50">Illustrative example; real hashes are 64 hexadecimal characters.</p>
          </div>
        </div>
      </section>

      {/* 11. QR-based verification */}
      <section className="section container-page">
        <div className="grid items-center gap-10 overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-card lg:grid-cols-2">
          <Photo name="produce" className="aspect-[4/3] h-full lg:aspect-auto lg:min-h-[26rem]" />
          <div className="p-6 sm:p-10 lg:pl-0">
            <p className="eyebrow">QR-based verification</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-tight">Scan the label. See the journey.</h2>
            <p className="mt-4 text-slate-500">
              No app and no account needed. Point your phone camera at the FarmChain Trace QR label, or type the code
              printed under it, to see the product&apos;s origin, harvest date, custody history and integrity status.
            </p>
            <div className="mt-7"><TraceForm /></div>
            <Link to="/scan" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:text-brand-800">
              <Icon name="camera" className="h-4 w-4" /> Open the camera scanner
            </Link>
          </div>
        </div>
      </section>

      {/* 12. Benefits */}
      <section className="section border-t border-slate-200 bg-white">
        <div className="container-page">
          <SectionHeading center eyebrow="Who it is for" title="Benefits for every partner in the chain" />
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {BENEFITS.map((b) => (
              <article key={b.role} className="card card-hover overflow-hidden">
                <Photo name={b.photo} overlay="bottom" sizes="(min-width: 1024px) 33vw, 100vw" className="aspect-[16/10]">
                  <div className="flex h-full items-end p-5">
                    <h3 className="flex items-center gap-2 text-xl font-bold text-white">
                      <Icon name={b.icon} className="h-5 w-5 text-leaf-300" /> {b.role}
                    </h3>
                  </div>
                </Photo>
                <ul className="space-y-3 p-6">
                  {b.points.map((p) => (
                    <li key={p} className="flex gap-3 text-sm text-slate-600"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" strokeWidth={2.2} /> {p}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 13. About */}
      <section className="section container-page">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Photo name="landscape" className="aspect-[4/3] rounded-[2rem]" />
          <div>
            <SectionHeading
              eyebrow="About FarmChain Trace"
              title="Made for Bangladesh's farm-to-market reality"
              text="Rice, vegetables and other produce often pass through several hands between a village farm and an urban shelf. FarmChain Trace gives each of those hands a simple way to record what they received and passed on, and gives shoppers a way to see it."
            />
            <p className="mt-4 text-sm leading-relaxed text-slate-500">
              The platform is a software engineering project at Daffodil International University. It uses a centralised
              PostgreSQL database with SHA-256 hash-linked records; it is not a blockchain.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/about" className="btn-secondary">Read more</Link>
              <Link to="/how-it-works" className="btn-ghost">How it works <Icon name="arrowRight" className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="container-page pb-20">
        <Photo name="riceHarvest" overlay="left" sizes="100vw" className="rounded-[2rem]">
          <div className="flex flex-col items-start justify-between gap-8 p-8 sm:p-12 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">Farmer, distributor or retailer?</h2>
              <p className="mt-3 text-brand-50/85">Create an account to register harvests, manage custody transfers and give your customers a verifiable product history.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" className="btn-light px-5">Create an account</Link>
              <Link to="/login" className="btn-outline-light px-5">Log in</Link>
            </div>
          </div>
        </Photo>
      </section>
    </div>
  );
}
