export const ROLE_LABEL = {
  FARMER: 'Farmer',
  DISTRIBUTOR: 'Distributor',
  RETAILER: 'Retailer',
  ADMIN: 'Administrator',
};

export const UNITS = [
  { value: 'KG', label: 'Kilogram (kg)' },
  { value: 'TON', label: 'Ton' },
  { value: 'PIECE', label: 'Piece' },
  { value: 'DOZEN', label: 'Dozen' },
  { value: 'CRATE', label: 'Crate' },
  { value: 'SACK', label: 'Sack' },
  { value: 'LITRE', label: 'Litre' },
];
export const UNIT_SHORT = { KG: 'kg', TON: 't', PIECE: 'pcs', DOZEN: 'doz', CRATE: 'crates', SACK: 'sacks', LITRE: 'L' };

export const BATCH_STATUS = {
  AT_FARM: { label: 'At farm', tone: 'amber' },
  WITH_DISTRIBUTOR: { label: 'With distributor', tone: 'sky' },
  WITH_RETAILER: { label: 'With retailer', tone: 'green' },
};

export const TRANSFER_STATUS = {
  PENDING: { label: 'Pending', tone: 'amber' },
  ACCEPTED: { label: 'Accepted', tone: 'green' },
  REJECTED: { label: 'Rejected', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'slate' },
};

export const AVAILABILITY = {
  IN_STOCK: { label: 'In stock', tone: 'green' },
  LOW_STOCK: { label: 'Low stock', tone: 'amber' },
  OUT_OF_STOCK: { label: 'Out of stock', tone: 'red' },
};

export const ACCOUNT_STATUS = {
  ACTIVE: { label: 'Active', tone: 'green' },
  PENDING: { label: 'Pending approval', tone: 'amber' },
  SUSPENDED: { label: 'Suspended', tone: 'red' },
};

export const MOVEMENT_TYPES = [
  { value: 'PICKED_UP', label: 'Picked up' },
  { value: 'IN_TRANSIT', label: 'In transit' },
  { value: 'AT_WAREHOUSE', label: 'At warehouse' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
];
export const MOVEMENT_LABEL = Object.fromEntries(MOVEMENT_TYPES.map((m) => [m.value, m.label]));

export const CATEGORIES = ['Grain', 'Vegetable', 'Fruit', 'Pulse', 'Spice', 'Tea', 'Fish', 'Dairy', 'Poultry', 'Other'];

export function formatQuantity(quantity, unit) {
  if (quantity === null || quantity === undefined) return '—';
  const n = Number(quantity);
  const text = Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return unit ? `${text} ${UNIT_SHORT[unit] || unit.toLowerCase()}` : text;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [name, size] of units) {
    const n = Math.floor(seconds / size);
    if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}

export const displayName = (party) => (party ? party.organizationName || party.fullName || party.name || '—' : '—');

export const shortHash = (hash) => (hash ? `${hash.slice(0, 10)}…${hash.slice(-6)}` : '—');

export const todayIso = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

/** Extract a public trace ID from scanned QR text (full URL or bare code). */
export function extractTraceId(text) {
  const value = String(text || '').trim();
  const fromUrl = value.match(/\/trace\/([A-Za-z0-9_-]{12,32})(?:[/?#]|$)/);
  if (fromUrl) return fromUrl[1];
  if (/^[A-Za-z0-9_-]{12,32}$/.test(value)) return value;
  return null;
}
