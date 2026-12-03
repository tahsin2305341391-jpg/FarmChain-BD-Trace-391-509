/**
 * One function per backend endpoint. Components never build URLs themselves.
 * Write operations resolve to { data, message } so callers can show the
 * server's confirmation message; read operations resolve to the data only.
 */
import { http } from './http';

export const authApi = {
  login: (credentials) => http.post('/auth/login', credentials, { auth: false }),
  register: (payload) => http.post('/auth/register', payload, { auth: false }),
  me: () => http.get('/auth/me'),
};

export const profileApi = {
  get: () => http.get('/profile'),
  update: (payload) => http.put('/profile', payload),
  changePassword: (payload) => http.put('/profile/password', payload),
  recipients: (q) => http.get('/users/recipients', { q }),
};

export const dashboardApi = {
  get: () => http.get('/dashboard'),
};

export const productApi = {
  list: (params) => http.get('/products', params),
  get: (id) => http.get(`/products/${id}`),
  create: (payload) => http.post('/products', payload),
  update: (id, payload) => http.put(`/products/${id}`, payload),
  setStatus: (id, isActive) => http.patch(`/products/${id}/status`, { isActive }),
};

export const batchApi = {
  list: (params) => http.get('/batches', params),
  get: (id) => http.get(`/batches/${id}`),
  create: (payload) => http.post('/batches', payload),
  update: (id, payload) => http.put(`/batches/${id}`, payload),
  events: (id) => http.get(`/batches/${id}/events`),
  verify: (id) => http.get(`/batches/${id}/verify`),
  movements: (id) => http.get(`/batches/${id}/movements`),
  recordMovement: (id, payload) => http.post(`/batches/${id}/movements`, payload),
  updateAvailability: (id, payload) => http.patch(`/batches/${id}/availability`, payload),
  generateQr: (id) => http.post(`/batches/${id}/qr`),
  getQr: (id) => http.get(`/batches/${id}/qr`),
};

export const transferApi = {
  list: (params) => http.get('/transfers', params),
  get: (id) => http.get(`/transfers/${id}`),
  create: (payload) => http.post('/transfers', payload),
  accept: (id, note) => http.post(`/transfers/${id}/accept`, { note }),
  reject: (id, reason) => http.post(`/transfers/${id}/reject`, { reason }),
  cancel: (id, reason) => http.post(`/transfers/${id}/cancel`, { reason }),
};

export const publicApi = {
  trace: (traceId) => http.get(`/public/trace/${encodeURIComponent(traceId)}`, undefined, { auth: false }),
  verify: (traceId) => http.get(`/public/trace/${encodeURIComponent(traceId)}/verify`, undefined, { auth: false }),
  stats: () => http.get('/public/stats', undefined, { auth: false }),
};

export const adminApi = {
  users: (params) => http.get('/admin/users', params),
  setUserStatus: (id, status) => http.patch(`/admin/users/${id}/status`, { status }),
  setUserRole: (id, role) => http.patch(`/admin/users/${id}/role`, { role }),
  auditLogs: (params) => http.get('/admin/audit-logs', params),
  integrityChecks: (params) => http.get('/admin/integrity-checks', params),
  verifyAll: () => http.post('/admin/integrity/verify-all'),
};
