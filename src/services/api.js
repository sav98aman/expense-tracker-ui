import { Linking, Platform } from 'react-native';
import { ENDPOINTS, buildApiUrl } from '../config/endpoints';
import { ENV_CONFIG } from '../config/env';
import { getClientTimeZone } from '../utils/format';
import { auth } from './firebase';
import {
  clearSession,
  getSessionToken,
  notifyAuthExpired,
  setSession,
  updateSessionToken,
} from './session';

export const APP_VERSION = ENV_CONFIG.appVersion;
export const CLIENT_PLATFORM = ENV_CONFIG.clientPlatform;
export const API_URL = ENV_CONFIG.apiUrl;

const PUBLIC_AUTH_ROUTES = new Set([
  ENDPOINTS.AUTH.LOGIN,
  ENDPOINTS.AUTH.REGISTER,
  ENDPOINTS.AUTH.REFRESH,
]);

async function tryRecoverSession(path, user) {
  if (PUBLIC_AUTH_ROUTES.has(path)) return false;
  try {
    if (user) {
      await user.getIdToken(true);
      return true;
    }
    const curToken = getSessionToken();
    if (!curToken) return false;
    const res = await fetch(buildApiUrl(ENDPOINTS.AUTH.REFRESH), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${curToken}`,
      },
    });
    const text = await res.text();
    const json = text ? JSON.parse(text) : {};
    if (res.ok && json.ok && json.data?.token) {
      setSession({ token: json.data.token, user: json.data.user });
      return true;
    }
  } catch {
    // fallback to clearing expired session
  }
  return false;
}

async function request(path, options = {}, attempt = 0, retriedAuth = false) {
  const user = auth?.currentUser;
  const token = user ? await user.getIdToken() : getSessionToken();
  const clientTz = getClientTimeZone();

  try {
    const res = await fetch(buildApiUrl(path), {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(clientTz ? { 'X-Client-Timezone': clientTz } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

    if ((res.status === 502 || res.status === 503) && attempt < 1) {
      await new Promise((r) => setTimeout(r, 1500));
      return request(path, options, attempt + 1, retriedAuth);
    }

    const text = await res.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = {};
    }

    if (res.status === 401 && !PUBLIC_AUTH_ROUTES.has(path)) {
      if (!retriedAuth && json.error?.code !== 'TOKEN_REVOKED') {
        const recovered = await tryRecoverSession(path, user);
        if (recovered) {
          return request(path, options, attempt, true);
        }
      }
      clearSession();
      notifyAuthExpired();
    }

    if (!res.ok || !json.ok) {
      const err = new Error(json.error?.message || `Server unavailable (${res.status}) — please retry`);
      err.code = json.error?.code;
      err.details = json.error?.details || null;
      throw err;
    }
    return json.data;
  } catch (err) {
    if (attempt < 1 && (!err?.code || err.name === 'TypeError')) {
      await new Promise((r) => setTimeout(r, 1500));
      return request(path, options, attempt + 1, retriedAuth);
    }
    throw err;
  }
}

export const api = {
  warmUp: () => fetch(buildApiUrl(ENDPOINTS.HEALTH.PING)).catch(() => {}),
  registerEmail: (payload) =>
    request(ENDPOINTS.AUTH.REGISTER, { method: 'POST', body: JSON.stringify(payload) }),
  loginEmail: (payload) =>
    request(ENDPOINTS.AUTH.LOGIN, { method: 'POST', body: JSON.stringify(payload) }),
  changePassword: async (payload) => {
    const data = await request(ENDPOINTS.AUTH.CHANGE_PASSWORD, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.token) updateSessionToken(data.token);
    return data;
  },
  refreshSession: async () => {
    const data = await request(ENDPOINTS.AUTH.REFRESH, { method: 'POST' });
    if (data?.token) setSession({ token: data.token, user: data.user });
    return data;
  },
  logoutAll: () => request(ENDPOINTS.AUTH.LOGOUT_ALL, { method: 'POST' }).catch(() => {}),
  syncSession: (meta = {}) =>
    request(ENDPOINTS.AUTH.SESSION, { method: 'POST', body: JSON.stringify(meta) }),
  bootstrap: (month) =>
    request(ENDPOINTS.FINANCE.BOOTSTRAP(month, CLIENT_PLATFORM, APP_VERSION)),
  checkAppVersion: (seed = '') =>
    request(ENDPOINTS.APP.VERSION_CHECK(CLIENT_PLATFORM, APP_VERSION, seed)),
  getAppReleases: () => request(ENDPOINTS.APP.RELEASES),
  getCareerRoles: () => request(ENDPOINTS.PUBLIC.CAREER_ROLES),
  applyCareer: (payload) =>
    request(ENDPOINTS.PUBLIC.CAREER_APPLY, { method: 'POST', body: JSON.stringify(payload) }),
  lookupCareerStatus: (ticketCode, email) =>
    request(ENDPOINTS.PUBLIC.CAREER_STATUS(ticketCode, email)),
  analytics: (month) => request(ENDPOINTS.FINANCE.ANALYTICS(month)),
  addExpense: (payload) =>
    request(ENDPOINTS.FINANCE.EXPENSES, { method: 'POST', body: JSON.stringify(payload) }),
  updateExpense: (id, payload) =>
    request(ENDPOINTS.FINANCE.EXPENSE_BY_ID(id), { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteExpense: (id) => request(ENDPOINTS.FINANCE.EXPENSE_BY_ID(id), { method: 'DELETE' }),
  restoreExpense: (id) => request(ENDPOINTS.FINANCE.EXPENSE_RESTORE(id), { method: 'POST' }),
  saveSettings: (patch) =>
    request(ENDPOINTS.FINANCE.SETTINGS, { method: 'PATCH', body: JSON.stringify(patch) }),
  saveCategory: (cat) =>
    request(ENDPOINTS.FINANCE.CATEGORIES, { method: 'POST', body: JSON.stringify(cat) }),
  savePaymentMethod: (pm) =>
    request(ENDPOINTS.FINANCE.PAYMENT_METHODS, { method: 'POST', body: JSON.stringify(pm) }),
  parseSms: (messages, autoSave = true) =>
    request(ENDPOINTS.FINANCE.SMS_PARSE, {
      method: 'POST',
      body: JSON.stringify({ messages, autoSave }),
    }),

  // Plans, Membership & Recurring Bills
  getPlans: () => request(ENDPOINTS.SUBSCRIPTIONS.PLANS),
  getPlanByCode: (code) => request(ENDPOINTS.SUBSCRIPTIONS.PLAN_BY_CODE(code)),
  getSubscription: () => request(ENDPOINTS.SUBSCRIPTIONS.OVERVIEW),
  startProTrial: () => request(ENDPOINTS.SUBSCRIPTIONS.TRIAL, { method: 'POST' }),
  createSubscriptionCheckout: (payload) =>
    request(ENDPOINTS.SUBSCRIPTIONS.CHECKOUT, { method: 'POST', body: JSON.stringify(payload) }),
  verifySubscriptionCheckout: (payload) =>
    request(ENDPOINTS.SUBSCRIPTIONS.VERIFY, { method: 'POST', body: JSON.stringify(payload) }),
  cancelSubscription: () => request(ENDPOINTS.SUBSCRIPTIONS.CANCEL, { method: 'POST' }),
  getRecurringSubscriptions: () => request(ENDPOINTS.SUBSCRIPTIONS.RECURRING),
  saveRecurringSubscription: (payload) =>
    request(ENDPOINTS.SUBSCRIPTIONS.RECURRING, { method: 'POST', body: JSON.stringify(payload) }),
  updateRecurringSubscription: (id, patch) =>
    request(ENDPOINTS.SUBSCRIPTIONS.RECURRING_BY_ID(id), {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteRecurringSubscription: (id) =>
    request(ENDPOINTS.SUBSCRIPTIONS.RECURRING_BY_ID(id), { method: 'DELETE' }),
  logRecurringNow: (id) =>
    request(ENDPOINTS.SUBSCRIPTIONS.RECURRING_LOG_NOW(id), { method: 'POST' }),

  // Firebase Push Notifications (FCM token & user preferences)
  registerPushToken: (payload) =>
    request(ENDPOINTS.NOTIFICATIONS.TOKEN, { method: 'POST', body: JSON.stringify(payload) }),
  unregisterPushToken: (token) =>
    request(ENDPOINTS.NOTIFICATIONS.TOKEN, {
      method: 'DELETE',
      body: JSON.stringify({ token: token || '' }),
    }),
  getNotificationPreferences: () => request(ENDPOINTS.NOTIFICATIONS.PREFERENCES),
  saveNotificationPreferences: (patch) =>
    request(ENDPOINTS.NOTIFICATIONS.PREFERENCES, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // PDF & Excel Financial Reports
  previewReport: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    ).toString();
    return request(ENDPOINTS.REPORTS.PREVIEW(qs));
  },
  downloadReport: async (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    ).toString();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const user = auth?.currentUser;
      const token = user ? await user.getIdToken() : getSessionToken();
      const clientTz = getClientTimeZone();
      const res = await fetch(buildApiUrl(ENDPOINTS.REPORTS.EXPORT(qs)), {
        headers: {
          ...(clientTz ? { 'X-Client-Timezone': clientTz } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        let json = {};
        try {
          json = text ? JSON.parse(text) : {};
        } catch {
          json = {};
        }
        const err = new Error(json.error?.message || `Export failed (${res.status})`);
        err.code = json.error?.code;
        err.details = json.error?.details || null;
        throw err;
      }
      const blob = await res.blob();
      const disp = res.headers.get('content-disposition') || '';
      const fnMatch = disp.match(/filename="?([^"]+)"?/i);
      const ext = String(params.format || 'pdf').toLowerCase() === 'xlsx' ? 'xlsx' : 'pdf';
      const filename = fnMatch?.[1] || `finley-report.${ext}`;
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      return { filename };
    }
    const linkData = await request(ENDPOINTS.REPORTS.EXPORT_LINK(qs), { method: 'POST' });
    if (linkData?.relativePath) {
      await Linking.openURL(buildApiUrl(linkData.relativePath));
    }
    return linkData;
  },

  // Admin role-only APIs
  adminOverview: (page = 0, size = 50) => request(ENDPOINTS.ADMIN.OVERVIEW(page, size)),
  adminSetUserRole: (uid, role) =>
    request(ENDPOINTS.ADMIN.USER_ROLE(uid), { method: 'PATCH', body: JSON.stringify({ role }) }),
  adminSetUserStatus: (uid, isActive) =>
    request(ENDPOINTS.ADMIN.USER_STATUS(uid), {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  adminUserRecords: (uid) => request(ENDPOINTS.ADMIN.USER_RECORDS(uid)),
  adminSetUserSubscription: (uid, payload) =>
    request(ENDPOINTS.ADMIN.USER_SUBSCRIPTION(uid), {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminListPlans: () => request(ENDPOINTS.ADMIN.PLANS),
  adminUpsertPlan: (code, payload) =>
    request(ENDPOINTS.ADMIN.PLAN_BY_CODE(code), {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminListAppVersions: () => request(ENDPOINTS.ADMIN.APP_VERSION),
  adminFetchGithubReleases: () => request(ENDPOINTS.ADMIN.GITHUB_RELEASES),
  adminGetRevenue: () => request(ENDPOINTS.ADMIN.REVENUE),
  adminGetUserDetail: (uid) => request(ENDPOINTS.ADMIN.USER_DETAIL(uid)),
  adminDeleteUser: (uid) => request(ENDPOINTS.ADMIN.DELETE_USER(uid), { method: 'DELETE' }),
  adminSendCouponOffer: (payload) =>
    request(ENDPOINTS.ADMIN.SEND_OFFER, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpsertAppVersion: (payload) =>
    request(ENDPOINTS.ADMIN.APP_VERSION, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminListInquiries: (status = '', type = '') => request(ENDPOINTS.ADMIN.INQUIRIES(status, type)),
  adminUpdateInquiry: (id, payload) =>
    request(ENDPOINTS.ADMIN.INQUIRY_BY_ID(id), {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
