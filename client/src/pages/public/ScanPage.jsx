import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Icon, Photo } from '../../components/ui';
import QrScanner from '../../components/qr/QrScanner';
import { extractTraceId } from '../../utils/format';

export default function ScanPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [scanKey, setScanKey] = useState(0);

  const handleScan = (text) => {
    const id = extractTraceId(text);
    if (id) {
      navigate(`/trace/${id}`);
    } else {
      setError('This QR code is not a FarmChain Trace product code.');
      setScanKey((k) => k + 1); // restart scanner
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const id = extractTraceId(code);
    if (!id) { setError('Enter a valid traceability code (12–32 letters, numbers, - or _) or a trace link.'); return; }
    navigate(`/trace/${id}`);
  };

  return (
    <div>
      <Photo name="produce" eager overlay="dark" sizes="100vw" className="h-56 sm:h-64">
        <div className="container-page flex h-full flex-col items-center justify-end pb-8 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-inset ring-white/25 backdrop-blur"><Icon name="scan" className="h-6 w-6" /></span>
          <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">Verify a product</h1>
          <p className="mt-2 max-w-lg text-sm text-white/85 sm:text-base">Scan the FarmChain Trace QR label with your camera, upload a photo of it, or type the code. No account needed.</p>
        </div>
      </Photo>
    <div className="container-page -mt-4 pb-14 sm:pb-20">
      <div className="relative mx-auto max-w-2xl">

        {error && <div className="mb-6"><Alert tone="error">{error}</Alert></div>}

        <Card>
          <QrScanner key={scanKey} onDetected={handleScan} />
        </Card>

        <Card className="mt-6" title="Enter the code manually" subtitle="The traceability code is printed below the QR code on the label.">
          <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row" noValidate>
            <input value={code} onChange={(e) => { setCode(e.target.value); setError(null); }} className="input flex-1" placeholder="Trace code or link" aria-label="Trace code or link" />
            <Button type="submit" icon="search">Trace</Button>
          </form>
        </Card>

        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {[['camera', 'Allow camera access', 'Your browser asks once; the image never leaves your device.'], ['qr', 'Frame the label', 'Hold the QR code inside the box until it is read.'], ['shieldCheck', 'Check the result', 'See origin, journey and the integrity status.']].map(([icon, title, text]) => (
            <li key={title} className="card p-4">
              <Icon name={icon} className="h-5 w-5 text-brand-600" />
              <p className="mt-2 text-sm font-bold text-slate-800">{title}</p>
              <p className="mt-1 text-xs text-slate-500">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
    </div>
  );
}
