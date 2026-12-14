import { ENV_CONFIG } from '../config/env';
import { todayIsoDate } from './format';

/**
 * Fallback route-to-feature policy map used before /subscription entitlements hydrate.
 * Once loaded from the backend, subscription.entitlements.policies overrides these rules
 * so backend and mobile enforce the exact same centralized policy collection.
 */
const DEFAULT_POLICIES = {
  PAST_MONTH_HISTORY: {
    featureKey: 'PAST_MONTH_HISTORY',
    title: 'Historical Months & Trends',
    message: 'Viewing past months requires an active Finley Pro or Family plan.',
    allowedPlans: ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY'],
    uiRoutes: ['month:past'],
    freeLimit: 0,
  },
  ADVANCED_ANALYTICS: {
    featureKey: 'ADVANCED_ANALYTICS',
    title: 'Pro AI Forecast & Wealth Simulator',
    message: 'Month-end projections, payday burn, and XIRR wealth simulations require Finley Pro or Family.',
    allowedPlans: ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY'],
    uiRoutes: ['insights:advanced'],
    freeLimit: 0,
  },
  UNLIMITED_CATEGORIES: {
    featureKey: 'UNLIMITED_CATEGORIES',
    title: 'Unlimited Custom Categories',
    message: `Creating more than ${ENV_CONFIG.subscription?.freeMaxTotalCategories ?? 15} active categories requires Finley Pro or Family.`,
    allowedPlans: ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY'],
    uiRoutes: ['settings:categories'],
    freeLimit: ENV_CONFIG.subscription?.freeMaxTotalCategories ?? 15,
  },
  UNLIMITED_RECURRING: {
    featureKey: 'UNLIMITED_RECURRING',
    title: 'Unlimited Recurring Bills',
    message: `Tracking more than ${ENV_CONFIG.subscription?.freeMaxRecurringTrackers ?? 5} recurring bills requires Finley Pro or Family.`,
    allowedPlans: ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY'],
    uiRoutes: ['subscriptions:recurring'],
    freeLimit: ENV_CONFIG.subscription?.freeMaxRecurringTrackers ?? 5,
  },
  ADVANCED_REPORTS: {
    featureKey: 'ADVANCED_REPORTS',
    title: 'Yearly, Custom Range & Comparison Reports',
    message: 'Full-year reports, custom date ranges, timeframe comparisons, and deep Excel/PDF analytics require Finley Pro or Family.',
    allowedPlans: ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY'],
    uiRoutes: ['reports:advanced'],
    freeLimit: 0,
  },
};

const ROUTE_TO_FEATURE = {
  'month:past': 'PAST_MONTH_HISTORY',
  'insights:advanced': 'ADVANCED_ANALYTICS',
  'settings:categories': 'UNLIMITED_CATEGORIES',
  'subscriptions:recurring': 'UNLIMITED_RECURRING',
  'reports:advanced': 'ADVANCED_REPORTS',
};

function shiftMonthOffset(monthKey, delta) {
  const [y, m] = String(monthKey || '').split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getPolicyMap(subscription) {
  const serverPolicies = subscription?.entitlements?.policies;
  if (serverPolicies && typeof serverPolicies === 'object') {
    return { ...DEFAULT_POLICIES, ...serverPolicies };
  }
  return DEFAULT_POLICIES;
}

export function isPlanActive(subscription) {
  const status = String(subscription?.current?.status || '').toUpperCase();
  return status === 'ACTIVE' || status === 'TRIALING';
}

export function isPlanInList(subscription, allowedPlans = []) {
  if (!isPlanActive(subscription)) return false;
  const currentPlan = String(subscription?.current?.planCode || 'FREE').toUpperCase();
  return allowedPlans.some((p) => String(p).toUpperCase() === currentPlan);
}

/**
 * Evaluates a centralized feature policy from the common policy collection.
 */
export function checkFeatureAccess(subscription, featureKey, context = {}) {
  const policies = getPolicyMap(subscription);
  const policy = policies[featureKey];
  if (!policy) {
    return { allowed: true, featureKey };
  }

  const unlockedByPlan =
    typeof policy.unlocked === 'boolean'
      ? policy.unlocked
      : isPlanInList(subscription, policy.allowedPlans);

  if (unlockedByPlan) {
    return { allowed: true, featureKey, policy };
  }

  if (featureKey === 'PAST_MONTH_HISTORY') {
    const requestedMonth = String(context.monthKey || '').trim();
    if (/^\d{4}-\d{2}$/.test(requestedMonth)) {
      const currentMonth = todayIsoDate().slice(0, 7);
      const freeMonths = Math.max(
        0,
        Number(
          subscription?.entitlements?.freeHistoryMonths ??
            policy.freeLimit ??
            0
        )
      );
      const minAllowedMonth = shiftMonthOffset(currentMonth, -freeMonths);
      if (requestedMonth >= minAllowedMonth) {
        return { allowed: true, featureKey, policy };
      }
      return {
        allowed: false,
        featureKey,
        title: policy.title,
        message:
          freeMonths === 0
            ? `Viewing past month (${requestedMonth}) requires an active Finley Pro or Family plan.`
            : `Viewing months before ${minAllowedMonth} (${requestedMonth}) requires an active Finley Pro or Family plan.`,
        requiredPlans: policy.allowedPlans || [],
        requestedMonth,
        minAllowedMonth,
      };
    }
    return { allowed: true, featureKey, policy };
  }

  if (featureKey === 'ADVANCED_REPORTS') {
    const scope = String(context.scope || 'MONTH').toUpperCase();
    const cmp = String(context.compareMode || 'NONE').toUpperCase();
    const currentMonth = todayIsoDate().slice(0, 7);
    const reqMonth = String(context.monthKey || currentMonth);
    if (scope === 'MONTH' && (cmp === 'NONE' || !cmp) && reqMonth === currentMonth) {
      return { allowed: true, featureKey, policy };
    }
  }

  if (typeof policy.freeLimit === 'number' && policy.freeLimit > 0 && context.currentCount != null) {
    if (Number(context.currentCount) < policy.freeLimit) {
      return { allowed: true, featureKey, policy };
    }
  }

  return {
    allowed: false,
    featureKey,
    title: policy.title,
    message: policy.message,
    requiredPlans: policy.allowedPlans || [],
  };
}

/**
 * Evaluates UI route / screen navigation access using the common route-to-feature collection.
 */
export function checkRouteAccess(subscription, routeKey, context = {}) {
  const policies = getPolicyMap(subscription);
  let featureKey = ROUTE_TO_FEATURE[routeKey];
  if (!featureKey) {
    const matched = Object.values(policies).find(
      (p) => Array.isArray(p.uiRoutes) && p.uiRoutes.includes(routeKey)
    );
    featureKey = matched?.featureKey;
  }
  if (!featureKey) {
    return { allowed: true, routeKey };
  }
  return checkFeatureAccess(subscription, featureKey, context);
}
