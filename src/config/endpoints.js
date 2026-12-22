import { ENV_CONFIG } from './env';

const P = ENV_CONFIG.apiPrefix;

/**
 * Single centralized registry of all backend API endpoints.
 * Modify API routes or base URL here/in env.* without touching UI screens or hooks.
 */
export const ENDPOINTS = {
  HEALTH: {
    PING: '/ping',
    HEALTH: '/health',
  },
  APP: {
    VERSION_CHECK: (platform, version, seed = '') =>
      `${P}/app-version/check?platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(version)}&seed=${encodeURIComponent(seed)}`,
    RELEASES: `${P}/app/releases`,
    DOWNLOAD: (platform = 'auto') =>
      platform === 'auto' ? `/download/auto` : `/download/${encodeURIComponent(platform)}`,
  },
  PUBLIC: {
    INQUIRIES: `${P}/public/inquiries`,
    INQUIRY_LOOKUP: (ticketCode, email) =>
      `${P}/public/inquiries/lookup?ticketCode=${encodeURIComponent(ticketCode)}&email=${encodeURIComponent(email)}`,
    CAREER_ROLES: `${P}/public/careers/roles`,
    CAREER_APPLY: `${P}/public/careers/apply`,
    CAREER_STATUS: (ticketCode, email) =>
      `${P}/public/careers/status?ticketCode=${encodeURIComponent(ticketCode)}&email=${encodeURIComponent(email)}`,
  },
  AUTH: {
    REGISTER: `${P}/auth/register`,
    LOGIN: `${P}/auth/login`,
    CHANGE_PASSWORD: `${P}/auth/change-password`,
    REFRESH: `${P}/auth/refresh`,
    LOGOUT_ALL: `${P}/auth/logout-all`,
    SESSION: `${P}/auth/session`,
  },
  FINANCE: {
    BOOTSTRAP: (month, platform, version) =>
      `${P}/bootstrap?month=${encodeURIComponent(month)}&platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(version)}`,
    ANALYTICS: (month) => `${P}/analytics?month=${encodeURIComponent(month)}`,
    EXPENSES: `${P}/expenses`,
    EXPENSE_BY_ID: (id) => `${P}/expenses/${encodeURIComponent(id)}`,
    EXPENSE_RESTORE: (id) => `${P}/expenses/${encodeURIComponent(id)}/restore`,
    SETTINGS: `${P}/settings`,
    CATEGORIES: `${P}/categories`,
    PAYMENT_METHODS: `${P}/payment-methods`,
    SMS_PARSE: `${P}/sms/parse`,
  },
  SUBSCRIPTIONS: {
    OVERVIEW: `${P}/subscription`,
    PLANS: `${P}/subscription/plans`,
    PLAN_BY_CODE: (code) => `${P}/subscription/plans/${encodeURIComponent(code)}`,
    TRIAL: `${P}/subscription/trial`,
    CHECKOUT: `${P}/subscription/checkout`,
    VERIFY: `${P}/subscription/verify`,
    CANCEL: `${P}/subscription/cancel`,
    RECURRING: `${P}/recurring-subscriptions`,
    RECURRING_BY_ID: (id) => `${P}/recurring-subscriptions/${encodeURIComponent(id)}`,
    RECURRING_LOG_NOW: (id) => `${P}/recurring-subscriptions/${encodeURIComponent(id)}/log-now`,
  },
  NOTIFICATIONS: {
    TOKEN: `${P}/notifications/token`,
    PREFERENCES: `${P}/notifications/preferences`,
  },
  REPORTS: {
    PREVIEW: (qs) => `${P}/reports/preview?${qs}`,
    EXPORT: (qs) => `${P}/reports/export?${qs}`,
    EXPORT_LINK: (qs) => `${P}/reports/export-link?${qs}`,
  },
  ADMIN: {
    OVERVIEW: (page = 0, size = 50) =>
      `${P}/admin/overview?page=${encodeURIComponent(page)}&size=${encodeURIComponent(size)}`,
    USER_ROLE: (uid) => `${P}/admin/users/${encodeURIComponent(uid)}/role`,
    USER_STATUS: (uid) => `${P}/admin/users/${encodeURIComponent(uid)}/status`,
    USER_RECORDS: (uid) => `${P}/admin/users/${encodeURIComponent(uid)}/records`,
    USER_SUBSCRIPTION: (uid) => `${P}/admin/users/${encodeURIComponent(uid)}/subscription`,
    PLANS: `${P}/admin/plans`,
    PLAN_BY_CODE: (code) => `${P}/admin/plans/${encodeURIComponent(code)}`,
    APP_VERSION: `${P}/admin/app-version`,
    GITHUB_RELEASES: `${P}/admin/app-version/github-releases`,
    REVENUE: `${P}/admin/revenue`,
    USER_DETAIL: (uid) => `${P}/admin/users/${encodeURIComponent(uid)}/detail`,
    DELETE_USER: (uid) => `${P}/admin/users/${encodeURIComponent(uid)}`,
    SEND_OFFER: `${P}/admin/revenue/send-offer`,
    INQUIRIES: (status = '', type = '') => {
      const qs = new URLSearchParams(
        Object.entries({ status, type }).filter(([, v]) => Boolean(v))
      ).toString();
      return qs ? `${P}/admin/inquiries?${qs}` : `${P}/admin/inquiries`;
    },
    INQUIRY_BY_ID: (id) => `${P}/admin/inquiries/${encodeURIComponent(id)}`,
  },
};

export function buildApiUrl(path) {
  return `${ENV_CONFIG.apiUrl}${path}`;
}
