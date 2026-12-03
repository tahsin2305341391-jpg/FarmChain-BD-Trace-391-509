import { Link } from 'react-router-dom';
import { Icon, Photo, PublicHero } from '../../components/ui';

const PROBLEMS = [
  'Lack of transparency regarding product origins',
  'Difficulty verifying harvesting information',
  'Fragmented, manually maintained supply chain records',
  'Limited visibility into product movement and custody changes',
  'Difficulty identifying unauthorized modifications to historical records',
  'Limited consumer access to reliable product information',
];

const STACK = [
  ['Frontend', 'React.js, Tailwind CSS, React Router'],
  ['Backend', 'Node.js, Express.js, RESTful API'],
  ['Database', 'PostgreSQL'],
  ['Security', 'JWT authentication, bcrypt password hashing'],
  ['Data integrity', 'SHA-256 (Node.js crypto)'],
  ['QR codes', 'qrcode (generation), html5-qrcode (scanning)'],
];

export default function AboutPage() {
  return (
    <div>
      <PublicHero
        photo="landscape"
        eyebrow="About the project"
        title="FarmChain Trace"
        text="A web-based agricultural supply chain traceability platform for Bangladesh, developed as a software engineering project at Daffodil International University by Taskin Tanisha Tahsin and Joya."
      />
    <div className="container-page py-14 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <div className="grid gap-4 sm:grid-cols-3">
          {['riceHarvest', 'market', 'produce'].map((n) => <Photo key={n} name={n} sizes="(min-width: 640px) 256px, 100vw" className="aspect-[4/3] rounded-2xl" />)}
        </div>

        <h2 className="mt-14 text-2xl font-bold">The problem</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {PROBLEMS.map((p) => (
            <li key={p} className="flex gap-2.5 card p-4 text-sm text-slate-600">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-harvest-500" /> {p}
            </li>
          ))}
        </ul>

        <h2 className="mt-12 text-2xl font-bold">Our approach</h2>
        <p className="mt-3 text-slate-600">
          FarmChain Trace provides a centralized digital environment where product batches are registered, transferred
          through authenticated custody requests, and verified by consumers through QR codes. Instead of a full
          decentralized blockchain, it uses a <strong>centralized PostgreSQL database with SHA-256 hash-linked custody
          records</strong>: each event stores the hash of the previous event, forming a chain whose integrity can be
          re-verified at any time.
        </p>

        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-bold"><Icon name="info" className="h-5 w-5" /> Honest limitations</p>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            <li>Hash-linked records detect modification of stored records; they do not prove physical product authenticity.</li>
            <li>The system depends on the accuracy of information entered by authorized users.</li>
            <li>GPS/IoT tracking, payments, AI anomaly detection, native apps and multilingual UI are out of scope.</li>
          </ul>
        </div>

        <h2 className="mt-12 text-2xl font-bold">Technology stack</h2>
        <dl className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-slate-200/70">
          {STACK.map(([k, v]) => (
            <div key={k} className="grid gap-1 px-5 py-3.5 sm:grid-cols-3">
              <dt className="text-sm font-semibold text-slate-900">{k}</dt>
              <dd className="text-sm text-slate-600 sm:col-span-2">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link to="/how-it-works" className="btn-primary">See how it works</Link>
          <Link to="/scan" className="btn-secondary">Verify a product</Link>
        </div>
      </div>
    </div>
    </div>
  );
}
