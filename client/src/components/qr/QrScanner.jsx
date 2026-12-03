import { useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner, Html5QrcodeScanType } from 'html5-qrcode';
import { Alert } from '../ui';

/**
 * Camera / image-file QR scanner built on html5-qrcode.
 * Calls onDetected(text) once per successful scan.
 * Camera access requires a secure context (HTTPS or http://localhost).
 */
export default function QrScanner({ onDetected }) {
  const callbackRef = useRef(onDetected);
  const [insecure] = useState(() => typeof window !== 'undefined' && !window.isSecureContext);
  callbackRef.current = onDetected;

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      'qr-reader',
      {
        fps: 10,
        qrbox: (w, h) => {
          const size = Math.floor(Math.min(w, h) * 0.7);
          return { width: size, height: size };
        },
        rememberLastUsedCamera: true,
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA, Html5QrcodeScanType.SCAN_TYPE_FILE],
      },
      false,
    );
    let handled = false;
    scanner.render(
      (text) => {
        if (handled) return;
        handled = true;
        scanner.clear().catch(() => {});
        callbackRef.current?.(text);
      },
      () => { /* per-frame "no QR found" callbacks are expected; ignore */ },
    );
    return () => {
      scanner.clear().catch(() => {});
    };
  }, []);

  return (
    <div>
      {insecure && (
        <div className="mb-4">
          <Alert tone="warning" title="Camera unavailable on insecure connection">
            Browsers only allow camera access over HTTPS. You can still scan by uploading a photo of the QR code, or enter the code manually.
          </Alert>
        </div>
      )}
      <div id="qr-reader" className="overflow-hidden rounded-2xl bg-slate-50" />
    </div>
  );
}
