import { auth } from './firebase';
import { getSessionToken } from './session';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://expense-tracker-wu45.onrender.com').replace(/\/$/, '');

async function request(path, options = {}, attempt = 0) {
  const user = auth?.currentUser;
  const token = user ? await user.getIdToken() : getSessionToken();

  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

    if ((res.status === 502 || res.status === 503) && attempt < 1) {
      await new Promise((r) => setTimeout(r, 1500));
      return request(path, options, attempt + 1);
    }

    const text = await res.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = {};
    }
    if (!res.ok || !json.ok) {
      const err = new Error(json.error?.message || `Server waking up (${res.status}) — please retry`);
      err.code = json.error?.code;
      throw err;
    }
    return json.data;
  } catch (err) {
    if (attempt < 1 && (!err?.code || err.name === 'TypeError')) {
      await new Promise((r) => setTimeout(r, 1500));
      return request(path, options, attempt + 1);
    }
    throw err;
  }
}

export const api = {
  warmUp: () => fetch(`${API_URL}/ping`).catch(() => {}),
  registerEmail: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  loginEmail: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/api/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  syncSession: (meta = {}) =>
    request('/api/auth/session', { method: 'POST', body: JSON.stringify(meta) }),
  bootstrap: (month) => request(`/api/bootstrap?month=${encodeURIComponent(month)}`),
  analytics: (month) => request(`/api/analytics?month=${encodeURIComponent(month)}`),
  addExpense: (payload) =>
    request('/api/expenses', { method: 'POST', body: JSON.stringify(payload) }),
  updateExpense: (id, payload) =>
    request(`/api/expenses/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteExpense: (id) => request(`/api/expenses/${id}`, { method: 'DELETE' }),
  restoreExpense: (id) => request(`/api/expenses/${id}/restore`, { method: 'POST' }),
  saveSettings: (patch) =>
    request('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) }),
  saveCategory: (cat) =>
    request('/api/categories', { method: 'POST', body: JSON.stringify(cat) }),
  savePaymentMethod: (pm) =>
    request('/api/payment-methods', { method: 'POST', body: JSON.stringify(pm) }),
  parseSms: (messages, autoSave = true) =>
    request('/api/sms/parse', { method: 'POST', body: JSON.stringify({ messages, autoSave }) }),

  // Admin role-only APIs
  adminOverview: () => request('/api/admin/overview'),
  adminSetUserRole: (uid, role) =>
    request(`/api/admin/users/${encodeURIComponent(uid)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  adminSetUserStatus: (uid, isActive) =>
    request(`/api/admin/users/${encodeURIComponent(uid)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  adminUserRecords: (uid) => request(`/api/admin/users/${encodeURIComponent(uid)}/records`),
};
