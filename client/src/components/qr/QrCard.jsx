import { Button, CopyButton, Icon } from '../ui';
import { formatDateTime } from '../../utils/format';

function download(filename, href) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Displays a generated traceability QR code with download / print actions. */
/** `wide` lays the code and actions side by side (use in dialogs / wide columns). */
export default function QrCard({ qr, wide = false }) {
  if (!qr) return null;
  const base = `farmchain-${qr.batchCode}`;
  const downloadSvg = () => {
    const blob = new Blob([qr.svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    download(`${base}.svg`, url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const printLabel = () => {
    const win = window.open('', '_blank', 'width=420,height=560');
    if (!win) return;
    const doc = win.document;
    doc.title = `QR label ${qr.batchCode}`;
    const style = doc.createElement('style');
    style.textContent = 'body{font-family:system-ui,sans-serif;text-align:center;padding:24px;color:#14412e}'
      + 'img{width:260px;height:260px}h1{font-size:18px;margin:8px 0 2px}p{font-size:12px;margin:4px 0;color:#475569}';
    doc.head.appendChild(style);
    const img = doc.createElement('img');
    img.src = qr.dataUrl;
    img.alt = 'Traceability QR code';
    const h1 = doc.createElement('h1');
    h1.textContent = qr.productName;
    const p1 = doc.createElement('p');
    p1.textContent = `Batch ${qr.batchCode}`;
    const p2 = doc.createElement('p');
    p2.textContent = 'Scan to trace this product from farm to table - FarmChain Trace';
    doc.body.append(img, h1, p1, p2);
    img.onload = () => { win.focus(); win.print(); };
  };

  return (
    <div className={`flex flex-col items-center gap-5 ${wide ? 'sm:flex-row sm:items-start' : ''}`}>
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <img src={qr.dataUrl} alt={`Traceability QR code for batch ${qr.batchCode}`} className="h-48 w-48 sm:h-52 sm:w-52" />
      </div>
      <div className={`w-full min-w-0 flex-1 space-y-3 text-center ${wide ? 'sm:text-left' : ''}`}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Public traceability link</p>
          <a href={qr.traceUrl} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm font-medium text-brand-700 hover:underline">{qr.traceUrl}</a>
        </div>
        <p className="text-xs text-slate-500">
          Trace code <span className="font-mono font-semibold text-slate-700">{qr.publicTraceId}</span>
          {qr.generatedAt && <> · issued {formatDateTime(qr.generatedAt)}</>}
        </p>
        <div className={`flex flex-wrap justify-center gap-2 ${wide ? 'sm:justify-start' : ''}`}>
          <Button variant="primary" size="sm" icon="download" onClick={() => download(`${base}.png`, qr.dataUrl)}>PNG</Button>
          <Button variant="secondary" size="sm" icon="download" onClick={downloadSvg}>SVG</Button>
          <Button variant="secondary" size="sm" icon="printer" onClick={printLabel}>Print label</Button>
          <CopyButton value={qr.traceUrl} label="Copy link" />
        </div>
        <p className={`flex items-start justify-center gap-1.5 text-xs text-slate-500 ${wide ? 'sm:justify-start' : ''}`}>
          <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Consumers can scan this code with any phone camera — no account is needed.
        </p>
      </div>
    </div>
  );
}
