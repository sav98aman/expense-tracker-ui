import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../components/BottomSheet';
import { api } from '../services/api';
import { buildApiUrl, ENDPOINTS } from '../config/endpoints';
import { formatMoney } from '../utils/format';
import { RADII, useResponsive, webCursor } from '../theme';
import {
  AlertBanner,
  AppButton,
  Badge,
  Card,
  ConfirmModal,
  EmptyState,
  InputField,
  SectionHeader,
  SegmentedControl,
  StatTile,
} from '../components/ui/AppPrimitives';

function isAndroidApkLink(url) {
  const value = String(url || '').trim().toLowerCase();
  return value.includes('/download/android') || /\.apk([?#].*)?$/.test(value);
}

function isDirectHttpsApkUrl(url) {
  const value = String(url || '').trim().toLowerCase();
  return value.startsWith('https://') && /\.apk([?#].*)?$/.test(value);
}

function versionCompare(left, right) {
  const parse = (value) => (String(value || '').match(/\d+/g) || []).map(Number);
  const a = parse(left);
  const b = parse(right);
  for (let i = 0; i < 3; i += 1) {
    const delta = (a[i] || 0) - (b[i] || 0);
    if (delta) return delta > 0 ? 1 : -1;
  }
  return 0;
}

function getRolloutLinkError(platform, mode, minVersion, maxVersion, androidUrl, iosUrl, webUrl) {
  const minVal = String(minVersion || '').trim();
  const maxVal = String(maxVersion || '').trim();
  if (maxVal && versionCompare(maxVal, minVal || '1.0.0') < 0) {
    return 'Max Supported Version cannot be lower than Min Supported Version.';
  }

  const aUrl = String(androidUrl || '').trim();
  const iUrl = String(iosUrl || '').trim();
  const wUrl = String(webUrl || '').trim();
  const rolloutCanPrompt = mode !== 'NONE' || versionCompare(minVal, '1.0.0') > 0;

  if (platform === 'android') {
    if (aUrl && !isDirectHttpsApkUrl(aUrl)) {
      return 'Use a direct HTTPS URL ending in .apk for Android.';
    }
    return rolloutCanPrompt && !aUrl
      ? 'Paste the direct HTTPS .apk URL before enabling an Android soft or forced rollout.'
      : '';
  }
  if (platform === 'web') {
    return wUrl && (!/^https:\/\//i.test(wUrl) || isAndroidApkLink(wUrl))
      ? 'Use an HTTPS website URL for the Web download target.'
      : '';
  }
  if (platform === 'ios') {
    if (isAndroidApkLink(iUrl)) {
      return 'iOS cannot install an Android APK. Add an App Store, TestFlight, or signed iOS install link.';
    }
    const lowerIos = iUrl.toLowerCase();
    if (lowerIos.includes('/download/ios') || lowerIos.includes('/app/download/ios') || lowerIos.includes('/download/android')) {
      return 'The branded download alias cannot be used as its own update source. Add the actual iOS install link.';
    }
    if (iUrl && !/^https:\/\//i.test(iUrl)) {
      return 'Use an HTTPS App Store, TestFlight, or signed iOS install link.';
    }
    return rolloutCanPrompt && !/^https:\/\//i.test(iUrl)
      ? 'Add a valid HTTPS iOS install link before enabling an iOS soft or forced update.'
      : '';
  }
  if (platform === 'all') {
    if (aUrl && !isDirectHttpsApkUrl(aUrl)) {
      return 'Android link must be a direct HTTPS URL ending in .apk.';
    }
    if (isAndroidApkLink(iUrl)) {
      return 'iOS link cannot point to an Android .apk file. Add an App Store, TestFlight, or iOS install link.';
    }
    const lowerIos = iUrl.toLowerCase();
    if (lowerIos.includes('/download/ios') || lowerIos.includes('/app/download/ios') || lowerIos.includes('/download/android')) {
      return 'iOS link cannot point to the branded download alias itself.';
    }
    if (iUrl && !/^https:\/\//i.test(iUrl)) {
      return 'iOS link must be a valid HTTPS URL (App Store / TestFlight / IPA).';
    }
    if (rolloutCanPrompt && (!isDirectHttpsApkUrl(aUrl) || !/^https:\/\//i.test(iUrl))) {
      return 'An ALL rollout requires BOTH a direct Android .apk link and a valid HTTPS iOS install link.';
    }
  }
  return '';
}

export function AdminScreen({ theme, currentUid, settings }) {
  const [adminTab, setAdminTab] = useState('users'); // 'users' | 'plans' | 'rollout'
  const [overview, setOverview] = useState(null);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [inspected, setInspected] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  // Dynamic plans manager state
  const [plans, setPlans] = useState([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState('PRO_MONTHLY');
  const [planName, setPlanName] = useState('');
  const [planTagline, setPlanTagline] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planPriceInr, setPlanPriceInr] = useState('');
  const [planPriceUsd, setPlanPriceUsd] = useState('');
  const [planDurationDays, setPlanDurationDays] = useState('30');
  const [planBillingCycle, setPlanBillingCycle] = useState('MONTHLY');
  const [planFeaturesText, setPlanFeaturesText] = useState('');
  const [planRecommended, setPlanRecommended] = useState(false);
  const [planActive, setPlanActive] = useState(true);
  const [planOfferActive, setPlanOfferActive] = useState(false);
  const [planDiscountPercent, setPlanDiscountPercent] = useState('0');
  const [planOfferLabel, setPlanOfferLabel] = useState('');
  const [planOfferExpiresAt, setPlanOfferExpiresAt] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  // App Version rollout policy state
  const [policies, setPolicies] = useState([]);
  const [releaseHistory, setReleaseHistory] = useState([]);
  const [verPlatform, setVerPlatform] = useState('android');
  const [verLatest, setVerLatest] = useState('1.0.7');
  const [verMin, setVerMin] = useState('1.0.0');
  const [verMax, setVerMax] = useState('');
  const [verMode, setVerMode] = useState('NONE');
  const [verRollout, setVerRollout] = useState('100');
  const [verTitle, setVerTitle] = useState('Update Available');
  const [verMsg, setVerMsg] = useState('Please update Finley for improvements and bug fixes.');
  const [verUrl, setVerUrl] = useState('');
  const [verAndroidUrl, setVerAndroidUrl] = useState('');
  const [verIosUrl, setVerIosUrl] = useState('');
  const [verNotifyUsers, setVerNotifyUsers] = useState(false);
  const [ghReleases, setGhReleases] = useState([]);
  const [ghLoading, setGhLoading] = useState(false);
  const [selectedGhTag, setSelectedGhTag] = useState('');
  const rolloutLinkError = getRolloutLinkError(
    verPlatform,
    verMode,
    verMin,
    verMax,
    verAndroidUrl,
    verIosUrl,
    verUrl
  );

  // Support & Careers Inbox state
  const [inquiries, setInquiries] = useState([]);
  const [inboxTypeFilter, setInboxTypeFilter] = useState('ALL'); // 'ALL' | 'SUPPORT' | 'CAREER'
  const [inboxFilter, setInboxFilter] = useState('ALL');
  const [noteDrafts, setNoteDrafts] = useState({});

  // Revenue & Leads analytics state
  const [revenueData, setRevenueData] = useState(null);
  const [revenueLoading, setRevenueLoading] = useState(false);
  const [revenueFilter, setRevenueFilter] = useState('leads');
  const [expandedCustomerUid, setExpandedCustomerUid] = useState('');
  const [showUnpaidHistory, setShowUnpaidHistory] = useState(false);
  const [userDetailOpen, setUserDetailOpen] = useState(false);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [userDetail, setUserDetail] = useState(null);
  const [detailShowAllOrders, setDetailShowAllOrders] = useState(false);
  const [planModalUser, setPlanModalUser] = useState(null);
  const [planDraftCode, setPlanDraftCode] = useState('PRO_MONTHLY');
  const [planDraftStatus, setPlanDraftStatus] = useState('ACTIVE');
  const [planDraftDays, setPlanDraftDays] = useState('30');
  const [savingUserPlan, setSavingUserPlan] = useState(false);

  const openPlanManager = useCallback((u) => {
    if (!u) return;
    const currentPlan = u.subscriptionPlan || u.planCode || 'FREE';
    const currentStatus = u.subscriptionStatus || u.status || 'ACTIVE';
    setPlanModalUser(u);
    setPlanDraftCode(currentPlan);
    setPlanDraftStatus(currentStatus);
    setPlanDraftDays(
      currentPlan === 'PRO_YEARLY'
        ? '365'
        : currentPlan === 'PRO_HALF_YEARLY'
          ? '180'
          : currentPlan === 'PRO_QUARTERLY'
            ? '90'
            : '30'
    );
  }, []);

  const handleSaveUserPlan = useCallback(async () => {
    if (!planModalUser) return;
    setSavingUserPlan(true);
    try {
      const days = Math.max(1, parseInt(planDraftDays, 10) || 30);
      await api.adminSetUserSubscription(planModalUser.uid, {
        planCode: planDraftCode,
        status: planDraftStatus,
        durationDays: planDraftCode === 'FREE' ? null : days,
      });
      setBanner({
        type: 'ok',
        text: `Updated ${planModalUser.email || planModalUser.uid} to ${planDraftCode} (${planDraftStatus}).`,
      });
      setPlanModalUser(null);
      await loadOverview();
    } catch (err) {
      setBanner({ type: 'err', text: err?.message || 'Could not update subscription.' });
    } finally {
      setSavingUserPlan(false);
    }
  }, [planModalUser, planDraftCode, planDraftStatus, planDraftDays, loadOverview]);

  const handleDeleteUser = useCallback(async (u) => {
    try {
      await api.adminDeleteUser(u.uid);
      setBanner({ type: 'ok', text: `Deleted user ${u.email || u.uid} and all associated records.` });
      await loadOverview();
    } catch (err) {
      setBanner({ type: 'err', text: err?.message || 'Could not delete user.' });
    }
  }, [loadOverview]);

  const openUserDetail = useCallback(async (uid) => {
    if (!uid) return;
    setUserDetailOpen(true);
    setUserDetailLoading(true);
    setUserDetail(null);
    setDetailShowAllOrders(false);
    try {
      const res = await api.adminGetUserDetail(uid);
      setUserDetail(res.data || null);
    } catch (err) {
      setBanner({ type: 'err', text: err?.message || 'Could not load user details.' });
      setUserDetailOpen(false);
    } finally {
      setUserDetailLoading(false);
    }
  }, []); // 'leads' | 'paid' | 'abandoned' | 'all'
  const [couponTarget, setCouponTarget] = useState(null);
  const [couponCode, setCouponCode] = useState('COMEBACK20');
  const [couponMsg, setCouponMsg] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);

  const { isDesktop, isWide, padX, gridGap } = useResponsive();

  const loadOverview = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, plansRes, verRes, inqRes] = await Promise.all([
        api.adminOverview(targetPage, 25),
        api.adminListPlans().catch(() => null),
        api.adminListAppVersions().catch(() => null),
        api.adminListInquiries('').catch(() => null),
      ]);
      setOverview(ovRes);
      if (plansRes?.plans) setPlans(plansRes.plans);
      if (verRes?.policies) setPolicies(verRes.policies);
      if (verRes?.releases) setReleaseHistory(verRes.releases);
      if (inqRes?.inquiries) setInquiries(inqRes.inquiries);
    } catch (err) {
      setError(err.message || 'Could not load admin dashboard');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadOverview(page);
  }, [page, loadOverview]);

  useEffect(() => {
    const p = plans.find((x) => x.code === selectedPlanCode) || plans[0];
    if (!p) return;
    if (!plans.some((x) => x.code === selectedPlanCode)) setSelectedPlanCode(p.code);
    setPlanName(p.name || '');
    setPlanTagline(p.tagline || '');
    setPlanDesc(p.description || '');
    setPlanPriceInr(String(p.basePriceInr ?? p.priceInr ?? 0));
    setPlanPriceUsd(String(p.basePriceUsd ?? p.priceUsd ?? 0));
    setPlanDurationDays(String(p.durationDays ?? 30));
    setPlanBillingCycle(String(p.billingCycle || 'MONTHLY'));
    setPlanFeaturesText((p.features || []).join('\n'));
    setPlanRecommended(Boolean(p.recommended));
    setPlanActive(p.active !== false);
    setPlanOfferActive(Boolean(p.offerActive));
    setPlanDiscountPercent(String(p.discountPercent ?? 0));
    setPlanOfferLabel(String(p.offerLabel || ''));
    setPlanOfferExpiresAt(p.offerExpiresAt ? String(p.offerExpiresAt).slice(0, 10) : '');
  }, [plans, selectedPlanCode]);

  useEffect(() => {
    if (selectedGhTag) return;
    const pol = policies.find((x) => x.platform === verPlatform);
    const androidPol = policies.find((x) => x.platform === 'android');
    const iosPol = policies.find((x) => x.platform === 'ios');
    if (!pol) {
      setVerLatest(verPlatform === 'android' || verPlatform === 'ios' || verPlatform === 'all' ? '1.0.7' : '1.0.0');
      setVerMin('1.0.0');
      setVerMax('');
      setVerMode('NONE');
      setVerRollout('100');
      setVerTitle('Update Available');
      setVerMsg('Please update Finley for improvements and bug fixes.');
      setVerUrl('');
      setVerAndroidUrl(androidPol?.androidStoreUrl || androidPol?.storeUrl || '');
      setVerIosUrl(iosPol?.iosStoreUrl || iosPol?.storeUrl || '');
      setVerNotifyUsers(false);
      return;
    }
    setVerLatest(pol.latestVersion || (verPlatform === 'android' || verPlatform === 'ios' || verPlatform === 'all' ? '1.0.7' : '1.0.0'));
    setVerMin(pol.minSupportedVersion || '1.0.0');
    setVerMax(pol.maxSupportedVersion || '');
    setVerMode(pol.updateMode || 'NONE');
    setVerRollout(String(pol.rolloutPercent ?? 100));
    setVerTitle(pol.updateTitle || 'Update Available');
    setVerMsg(pol.updateMessage || '');
    setVerUrl(pol.storeUrl || '');
    setVerAndroidUrl(pol.androidStoreUrl || (verPlatform === 'android' ? pol.storeUrl : androidPol?.androidStoreUrl || androidPol?.storeUrl) || '');
    setVerIosUrl(pol.iosStoreUrl || (verPlatform === 'ios' ? pol.storeUrl : iosPol?.iosStoreUrl || iosPol?.storeUrl) || '');
  }, [policies, verPlatform]);

  async function toggleRole(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    setActionMsg('');
    try {
      await api.adminSetUserRole(u.uid, nextRole);
      setActionMsg(`Updated ${u.email || u.displayName || u.uid} to ${nextRole.toUpperCase()}`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Role update failed');
    }
  }

  async function toggleStatus(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setActionMsg('');
    try {
      await api.adminSetUserStatus(u.uid, !u.isActive);
      setActionMsg(`${!u.isActive ? 'Activated' : 'Disabled'} ${u.email || u.uid}`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Status update failed');
    }
  }

  async function inspectUser(u) {
    try {
      const res = await api.adminUserRecords(u.uid);
      setInspected(res);
    } catch (err) {
      setError(err.message || 'Failed to inspect records');
    }
  }

  async function toggleSubscription(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const isCurrentlyPro = u.subscriptionPlan && u.subscriptionPlan !== 'FREE';
    const nextPlan = isCurrentlyPro ? 'FREE' : 'PRO_YEARLY';
    setActionMsg('');
    try {
      await api.adminSetUserSubscription(u.uid, { planCode: nextPlan, status: 'ACTIVE', durationDays: 365 });
      setActionMsg(`Set ${u.email || u.uid} plan to ${nextPlan}`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Subscription update failed');
    }
  }

  async function savePlanCatalog() {
    setSavingMeta(true);
    setError('');
    setActionMsg('');
    try {
      const features = planFeaturesText
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const safeDisc = Math.max(0, Math.min(90, Math.round(Number(planDiscountPercent || 0))));
      await api.adminUpsertPlan(selectedPlanCode, {
        name: planName.trim(),
        tagline: planTagline.trim(),
        description: planDesc.trim(),
        billingCycle: planBillingCycle.trim() || 'MONTHLY',
        durationDays: Math.max(0, Number(planDurationDays || 0)),
        priceInr: Number(planPriceInr || 0),
        priceUsd: Number(planPriceUsd || 0),
        discountPercent: safeDisc,
        offerActive: planOfferActive && safeDisc > 0,
        offerLabel: planOfferLabel.trim(),
        offerExpiresAt: planOfferExpiresAt.trim(),
        features,
        recommended: planRecommended,
        active: planActive,
      });
      setActionMsg(`Saved plan "${selectedPlanCode}"`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Could not update plan');
    } finally {
      setSavingMeta(false);
    }
  }

  async function loadGithubReleases() {
    setGhLoading(true);
    try {
      const res = await api.adminFetchGithubReleases();
      setGhReleases(Array.isArray(res?.releases) ? res.releases : []);
    } catch (err) {
      setError(err?.message || 'Could not fetch GitHub releases');
    } finally {
      setGhLoading(false);
    }
  }

  function applyGithubRelease(rel) {
    if (!rel) return;
    setSelectedGhTag(rel.tag || '');
    if (rel.version) setVerLatest(rel.version);
    if (rel.androidUrl) setVerAndroidUrl(rel.androidUrl);
    if (rel.iosUrl) setVerIosUrl(rel.iosUrl);
    if (rel.notes) setVerMsg(rel.notes);
    setActionMsg(
      `Loaded "${rel.tag}"${rel.version ? ` (v${rel.version})` : ''} — Android & iOS links filled. Pick Target Platform and click Publish.`
    );
  }

  useEffect(() => {
    if (adminTab === 'rollout' && ghReleases.length === 0 && !ghLoading) {
      loadGithubReleases();
    }
  }, [adminTab]);

  async function loadRevenueDashboard() {
    setRevenueLoading(true);
    try {
      const res = await api.adminGetRevenue();
      setRevenueData(res || null);
    } catch (err) {
      setError(err?.message || 'Could not load revenue dashboard');
    } finally {
      setRevenueLoading(false);
    }
  }

  useEffect(() => {
    if (adminTab === 'revenue' && !revenueData && !revenueLoading) {
      loadRevenueDashboard();
    }
  }, [adminTab]);

  async function handleSendCouponOffer() {
    if (!couponTarget || !couponCode.trim()) return;
    setSendingOffer(true);
    setError('');
    setActionMsg('');
    try {
      const code = couponCode.trim().toUpperCase();
      const message =
        couponMsg.trim() ||
        `Finish your Finley Pro upgrade with coupon ${code} for a limited-time discount.`;
      const res = await api.adminSendCouponOffer({
        uid: couponTarget.uid,
        couponCode: code,
        title: `Special Finley Offer: ${code}`,
        message,
      });
      setActionMsg(
        res?.pushSent
          ? `Sent push offer (${code}) to ${couponTarget.email || couponTarget.displayName}!`
          : `Offer (${code}) logged for ${couponTarget.email || couponTarget.displayName}. No active push token — use Email Coupon too.`
      );
      setCouponTarget(null);
      setCouponMsg('');
    } catch (err) {
      setError(err?.message || 'Could not send coupon offer');
    } finally {
      setSendingOffer(false);
    }
  }

  function openCouponEmail(lead) {
    const email = String(lead?.email || '').trim();
    if (!email) return;
    const code = couponCode.trim().toUpperCase() || 'COMEBACK20';
    const subject = encodeURIComponent(`Special offer for your Finley Pro upgrade (${code})`);
    const body = encodeURIComponent(
      `Hi ${lead?.displayName || 'there'},\n\nWe noticed you started upgrading to Finley Pro (${lead?.lastPlanCode || lead?.planCode || 'PRO'}). Here is a coupon code to help you complete your upgrade: ${code}\n\nOpen Finley -> Settings -> Membership & Plans to activate it.\n\nBest,\nTeam Finley`
    );
    Linking.openURL(`mailto:${email}?subject=${subject}&body=${body}`).catch(() => {});
  }

  async function saveRolloutPolicy() {
    if (rolloutLinkError) {
      setError(rolloutLinkError);
      return;
    }
    setSavingMeta(true);
    setError('');
    setActionMsg('');
    try {
      const res = await api.adminUpsertAppVersion({
        platform: verPlatform,
        latestVersion: verLatest.trim(),
        minSupportedVersion: verMin.trim(),
        maxSupportedVersion: verMax.trim(),
        updateMode: verMode,
        rolloutPercent: Math.max(0, Math.min(100, Number(verRollout || 0))),
        updateTitle: verTitle.trim(),
        updateMessage: verMsg.trim(),
        storeUrl:
          verPlatform === 'android'
            ? verAndroidUrl.trim()
            : verPlatform === 'ios'
              ? verIosUrl.trim()
              : verPlatform === 'web'
                ? verUrl.trim()
                : '',
        androidStoreUrl: verPlatform === 'android' || verPlatform === 'all' ? verAndroidUrl.trim() : '',
        iosStoreUrl: verPlatform === 'ios' || verPlatform === 'all' ? verIosUrl.trim() : '',
        notifyUsers: verMode !== 'NONE' && verNotifyUsers,
      });
      const pushNote = res?.pushedUsers > 0 ? ` • Sent push alert to ${res.pushedUsers} user(s)` : '';
      setActionMsg(`Updated ${verPlatform} version policy (${verMode} • ${verRollout}% rollout)${pushNote}`);
      setVerNotifyUsers(false);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Could not save app version policy');
    } finally {
      setSavingMeta(false);
    }
  }

  async function saveInquiryUpdate(item, nextStatus) {
    setSavingMeta(true);
    setError('');
    setActionMsg('');
    try {
      const note =
        noteDrafts[item.id] !== undefined ? noteDrafts[item.id] : item.adminNotes || '';
      const updated = await api.adminUpdateInquiry(item.id, {
        status: nextStatus || item.status,
        adminNotes: note,
      });
      setInquiries((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      setActionMsg(`Updated ${item.ticketCode} → ${updated.status}`);
    } catch (err) {
      setError(err.message || 'Could not update inquiry');
    } finally {
      setSavingMeta(false);
    }
  }

  const visibleInquiries = useMemo(() => {
    return inquiries.filter((x) => {
      const isCareer = x.inquiryType === 'CAREER_APPLICATION';
      const typeOk =
        inboxTypeFilter === 'ALL' ||
        (inboxTypeFilter === 'CAREER' && isCareer) ||
        (inboxTypeFilter === 'SUPPORT' && !isCareer);
      const statusOk = inboxFilter === 'ALL' || x.status === inboxFilter;
      return typeOk && statusOk;
    });
  }, [inquiries, inboxTypeFilter, inboxFilter]);

  const stats = overview?.stats || {};
  const users = overview?.users || [];
  const auditLogs = overview?.auditLogs || [];
  const pagination = overview?.pagination || { page: 0, totalPages: 1, totalElements: users.length };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  if (loading && !overview) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ marginTop: 10, color: theme.textMuted, fontWeight: '600' }}>
          Loading Admin Console...
        </Text>
      </View>
    );
  }

  const totalUsers = Number(stats.totalUsers || 0);
  const adminCount = Number(stats.adminCount || 0);
  const standardUsers = Math.max(0, totalUsers - adminCount);
  const totalTx = Number(stats.totalTransactions ?? stats.totalRecords ?? 0);
  const trackedVolume =
    Number(stats.totalExpenseVolume ?? stats.totalSpent ?? 0) +
    Number(stats.totalInvestmentVolume ?? stats.totalInvested ?? 0);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingHorizontal: padX, paddingTop: isWide ? 20 : 12, paddingBottom: 34 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => loadOverview(page)} tintColor={theme.primary} />}
    >
      {!isWide ? (
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Admin Console</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
              Users, Plans Catalog &amp; App Rollouts
            </Text>
          </View>
          <Badge label="ADMIN" tone="primary" icon="shield-checkmark" theme={theme} />
        </View>
      ) : null}

      <SegmentedControl
        options={[
          { key: 'users', label: 'Users & Audit', icon: 'people-outline' },
          { key: 'revenue', label: 'Revenue & Leads', icon: 'trending-up-outline' },
          { key: 'plans', label: 'Plans Catalog', icon: 'diamond-outline' },
          { key: 'rollout', label: 'App Rollout', icon: 'cloud-upload-outline' },
          { key: 'inbox', label: `Support (${inquiries.filter((i) => i.status === 'OPEN').length})`, icon: 'mail-unread-outline' },
        ]}
        value={adminTab}
        onChange={setAdminTab}
        theme={theme}
        style={{ marginBottom: gridGap, maxWidth: isWide ? 820 : undefined }}
      />

      {error ? (
        <AlertBanner
          text={error}
          tone="error"
          onDismiss={() => setError('')}
          theme={theme}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {actionMsg ? (
        <AlertBanner
          text={actionMsg}
          tone="success"
          onDismiss={() => setActionMsg('')}
          theme={theme}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {/* Stats Grid */}
      <View style={[styles.statsGrid, { gap: gridGap, marginBottom: gridGap }]}>
        <StatTile
          label="TOTAL USERS"
          value={String(totalUsers)}
          hint={`${adminCount} Admin / ${standardUsers} User`}
          icon="people-outline"
          toneColor={theme.primary}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
        <StatTile
          label="ACTIVE ACCOUNTS"
          value={String(stats.activeUsers || 0)}
          hint="Enabled accounts"
          icon="checkmark-circle-outline"
          toneColor={theme.emerald}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
        <StatTile
          label="TOTAL RECORDS"
          value={String(totalTx)}
          hint="Across all accounts"
          icon="receipt-outline"
          toneColor={theme.indigo}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
        <StatTile
          label="TRACKED VOLUME"
          value={formatMoney(trackedVolume, settings, false)}
          hint="Expenses + Investments"
          icon="trending-up-outline"
          toneColor={theme.amber}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
      </View>

      {adminTab === 'users' ? (
        <View style={[isDesktop ? styles.bentoRow : undefined, { gap: gridGap, alignItems: 'flex-start' }]}>
          <Card theme={theme} style={isDesktop ? { flex: 1.55 } : { width: '100%' }}>
            <SectionHeader
              title={`User Directory (${pagination.totalElements ?? users.length})`}
              subtitle="Manage account roles, status, Pro grants & records"
              theme={theme}
            />

            <InputField
              placeholder="Search by name, email, or role..."
              icon="search-outline"
              value={search}
              onChangeText={setSearch}
              theme={theme}
              style={{ marginBottom: 12 }}
            />

            {filteredUsers.length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="No matching users"
                subtitle="Adjust your search filter or refresh data."
                theme={theme}
                style={{ borderWidth: 0, paddingVertical: 18 }}
              />
            ) : (
              filteredUsers.map((u, idx) => {
                const isSelf = u.uid === currentUid;
                const isAdm = u.role === 'admin';
                const isProPlan = u.subscriptionPlan && u.subscriptionPlan !== 'FREE';

                return (
                  <View
                    key={u.uid}
                    style={[
                      styles.userRow,
                      { borderColor: theme.border },
                      idx === 0 && { borderTopWidth: 0, marginTop: 0, paddingTop: 4 },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                      {u.photoUrl ? (
                        <Image source={{ uri: u.photoUrl }} style={{ width: 40, height: 40, borderRadius: 20 }} />
                      ) : (
                        <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                          <Text style={{ fontWeight: '900', color: theme.primary }}>
                            {(u.displayName || u.email || 'U')[0].toUpperCase()}
                          </Text>
                        </View>
                      )}

                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                            {u.displayName || 'Unnamed User'}
                            {isSelf ? ' (You)' : ''}
                          </Text>
                          <Badge label={u.role.toUpperCase()} tone={isAdm ? 'primary' : 'neutral'} theme={theme} />
                          <Badge label={u.subscriptionPlan || 'FREE'} tone={isProPlan ? 'success' : 'neutral'} theme={theme} />
                          {!u.isActive ? <Badge label="DISABLED" tone="danger" theme={theme} /> : null}
                        </View>
                        <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 3 }} numberOfLines={1}>
                          {u.email} • {u.provider} • {u.txCount ?? u.recordCount ?? 0} entries
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actionsRow}>
                      <AppButton
                        title={`Make ${isAdm ? 'User' : 'Admin'}`}
                        size="sm"
                        variant="soft"
                        onPress={() =>
                          setConfirmAction({
                            title: `${isAdm ? 'Demote Admin' : 'Promote to Admin'}?`,
                            message: `Change role for ${u.email || u.displayName} to ${isAdm ? 'USER' : 'ADMIN'}?`,
                            destructive: isAdm,
                            run: () => toggleRole(u),
                          })
                        }
                        theme={theme}
                      />
                      <AppButton
                        title={`Records (${u.txCount ?? u.recordCount ?? 0})`}
                        size="sm"
                        variant="secondary"
                        onPress={() => inspectUser(u)}
                        theme={theme}
                      />
                      <AppButton
                        title="360° History"
                        size="sm"
                        variant="secondary"
                        icon="analytics-outline"
                        onPress={() => openUserDetail(u.uid)}
                        theme={theme}
                      />
                      <AppButton
                        title="Manage Plan"
                        size="sm"
                        variant="soft"
                        icon="diamond-outline"
                        onPress={() => openPlanManager(u)}
                        theme={theme}
                      />
                      {!isSelf ? (
                        <>
                          <AppButton
                            title={u.isActive ? 'Disable' : 'Enable'}
                            size="sm"
                            variant={u.isActive ? 'dangerSoft' : 'emerald'}
                            onPress={() =>
                              setConfirmAction({
                                title: u.isActive ? 'Disable user account?' : 'Re-enable user account?',
                                message: u.isActive
                                  ? `${u.email || u.uid} will immediately lose API access.`
                                  : `${u.email || u.uid} will regain full access.`,
                                destructive: u.isActive,
                                run: () => toggleStatus(u),
                              })
                            }
                            theme={theme}
                          />
                          {!isAdm ? (
                            <AppButton
                              title="Delete"
                              size="sm"
                              variant="dangerSoft"
                              icon="trash-outline"
                              onPress={() =>
                                setConfirmAction({
                                  title: 'Permanently delete user?',
                                  message: `This will permanently delete ${u.email || u.uid} and ALL their transactions, orders, subscriptions, categories, and push tokens.`,
                                  destructive: true,
                                  run: () => handleDeleteUser(u),
                                })
                              }
                              theme={theme}
                            />
                          ) : null}
                        </>
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}

            {(pagination.totalPages || 1) > 1 ? (
              <View style={[styles.paginationRow, { borderTopColor: theme.border }]}>
                <AppButton
                  title="Prev"
                  size="sm"
                  variant="secondary"
                  disabled={page <= 0 || loading}
                  onPress={() => setPage((p) => Math.max(0, p - 1))}
                  theme={theme}
                />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                  Page {(pagination.page ?? page) + 1} of {pagination.totalPages}
                </Text>
                <AppButton
                  title="Next"
                  size="sm"
                  variant="secondary"
                  disabled={page + 1 >= (pagination.totalPages || 1) || loading}
                  onPress={() => setPage((p) => p + 1)}
                  theme={theme}
                />
              </View>
            ) : null}
          </Card>

          <Card theme={theme} style={isDesktop ? { flex: 0.95 } : { width: '100%', marginTop: gridGap }}>
            <SectionHeader
              title="Recent Audit Logs"
              subtitle="Authentication & role mutation trail"
              theme={theme}
            />
            {auditLogs.length === 0 ? (
              <Text style={{ fontSize: 12, color: theme.textMuted }}>No audit logs recorded yet.</Text>
            ) : (
              auditLogs.map((log, idx) => (
                <View
                  key={log.id}
                  style={[
                    styles.logRow,
                    idx < auditLogs.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>{log.action}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }} numberOfLines={2}>
                      {log.actorEmail || log.actorUid}
                      {log.summary ? ` • ${log.summary}` : ''}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textSubtle, fontVariant: ['tabular-nums'] }}>
                    {log.createdAt ? log.createdAt.slice(0, 16).replace('T', ' ') : ''}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </View>
      ) : adminTab === 'plans' ? (
        <Card theme={theme}>
          <SectionHeader
            title="Subscription Plan Catalog"
            subtitle="Edit plan pricing, descriptions & features directly from backend DB"
            theme={theme}
          />
          <View style={styles.chipRow}>
            {plans.map((p) => {
              const active = p.code === selectedPlanCode;
              return (
                <Pressable
                  key={p.code}
                  onPress={() => setSelectedPlanCode(p.code)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                    {p.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
              <InputField label="Plan Name" value={planName} onChangeText={setPlanName} theme={theme} style={{ flex: 1 }} />
              <InputField label="Tagline" value={planTagline} onChangeText={setPlanTagline} theme={theme} style={{ flex: 1 }} />
            </View>
            <InputField label="Description" multiline value={planDesc} onChangeText={setPlanDesc} theme={theme} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <InputField label="Price (INR)" keyboardType="numeric" value={planPriceInr} onChangeText={setPlanPriceInr} theme={theme} style={{ flex: 1 }} />
              <InputField label="Price (USD)" keyboardType="numeric" value={planPriceUsd} onChangeText={setPlanPriceUsd} theme={theme} style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <InputField label="Duration (Days)" keyboardType="numeric" value={planDurationDays} onChangeText={setPlanDurationDays} theme={theme} style={{ flex: 1 }} />
              <InputField label="Cycle (MONTHLY/QUARTERLY/HALF_YEARLY/YEARLY)" value={planBillingCycle} onChangeText={setPlanBillingCycle} autoCapitalize="characters" theme={theme} style={{ flex: 1.4 }} />
            </View>
            <InputField label="Features (one per line)" multiline value={planFeaturesText} onChangeText={setPlanFeaturesText} theme={theme} />

            {/* Admin-only Promotional Discount & Offer Controls */}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.surfaceAlt,
                padding: 12,
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                  Promotional Offer &amp; Discount (Admin Controlled Only)
                </Text>
                <Pressable onPress={() => setPlanOfferActive((v) => !v)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, webCursor]}>
                  <Ionicons name={planOfferActive ? 'checkbox' : 'square-outline'} size={18} color={theme.primary} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>Offer Active</Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
                <InputField
                  label="Promo Discount % (0-90)"
                  keyboardType="numeric"
                  value={planDiscountPercent}
                  onChangeText={setPlanDiscountPercent}
                  placeholder="0"
                  theme={theme}
                  style={{ flex: 0.8 }}
                />
                <InputField
                  label="Offer Badge Label"
                  value={planOfferLabel}
                  onChangeText={setPlanOfferLabel}
                  placeholder="e.g. LAUNCH 25% OFF"
                  theme={theme}
                  style={{ flex: 1.4 }}
                />
                <InputField
                  label="Offer Expires (YYYY-MM-DD or blank)"
                  value={planOfferExpiresAt}
                  onChangeText={setPlanOfferExpiresAt}
                  placeholder="2026-12-31"
                  theme={theme}
                  style={{ flex: 1.1 }}
                />
              </View>
              {(() => {
                const baseVal = Number(planPriceInr || 0);
                const dVal = planOfferActive ? Math.max(0, Math.min(90, Math.round(Number(planDiscountPercent || 0)))) : 0;
                const effVal = dVal > 0 && baseVal > 0 ? Math.max(1, Math.round(baseVal * ((100 - dVal) / 100))) : baseVal;
                const monthsEst = Math.max(1, Math.round(Number(planDurationDays || 30) / 30));
                return (
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: dVal > 0 ? theme.emerald : theme.textMuted }}>
                    Live Server Checkout Preview: Base ₹{baseVal.toLocaleString('en-IN')}
                    {dVal > 0 ? ` → Promo ₹${effVal.toLocaleString('en-IN')} (${dVal}% OFF)` : ''}
                    {baseVal > 0 ? ` • ~₹${Math.round(effVal / monthsEst)}/mo` : ''}
                  </Text>
                );
              })()}
            </View>

            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Pressable onPress={() => setPlanRecommended((v) => !v)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, webCursor]}>
                <Ionicons name={planRecommended ? 'checkbox' : 'square-outline'} size={18} color={theme.primary} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>Recommended</Text>
              </Pressable>
              <Pressable onPress={() => setPlanActive((v) => !v)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, webCursor]}>
                <Ionicons name={planActive ? 'checkbox' : 'square-outline'} size={18} color={theme.emerald} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>Active in Store</Text>
              </Pressable>
            </View>
            <AppButton title="Save Plan to Catalog" variant="emerald" loading={savingMeta} onPress={savePlanCatalog} theme={theme} />
          </View>
        </Card>
      ) : adminTab === 'rollout' ? (
        <Card theme={theme}>
          <SectionHeader
            title="Global App Version & Staged Rollout"
            subtitle="Pick a GitHub slot (newest / past / stable) to auto-fill links, then target ALL, ANDROID, IOS, or WEB."
            theme={theme}
          />

          {/* Auto-fetch GitHub Release Slots (newest / past / stable) */}
          <View
            style={{
              padding: 12,
              borderRadius: RADII.md,
              backgroundColor: theme.surfaceAlt,
              borderWidth: 1,
              borderColor: theme.border,
              gap: 10,
              marginBottom: 14,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                  GitHub Release Slots (Auto-Fetch)
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                  Fixed URLs stay the same across uploads — tap a slot to auto-fill version &amp; links.
                </Text>
              </View>
              <AppButton
                title={ghLoading ? 'Fetching...' : 'Refresh'}
                icon="refresh-outline"
                size="sm"
                variant="secondary"
                loading={ghLoading}
                onPress={loadGithubReleases}
                theme={theme}
              />
            </View>

            {ghReleases.length > 0 ? (
              <View style={{ gap: 8 }}>
                {ghReleases.slice(0, 6).map((rel) => {
                  const selected = selectedGhTag === rel.tag;
                  const slotUpper = String(rel.slot || rel.tag || '').toUpperCase();
                  return (
                    <Pressable
                      key={rel.tag}
                      onPress={() => applyGithubRelease(rel)}
                      style={[
                        {
                          padding: 10,
                          borderRadius: RADII.md,
                          backgroundColor: selected ? theme.primarySoft : theme.surface,
                          borderWidth: 1,
                          borderColor: selected ? theme.primary : theme.border,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        },
                        webCursor,
                      ]}
                    >
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                          {rel.tag} {rel.version ? `• v${rel.version}` : ''}
                        </Text>
                        {rel.androidUrl ? (
                          <Text style={{ fontSize: 10.5, color: theme.textMuted }} numberOfLines={1}>
                            Android: {rel.androidUrl}
                          </Text>
                        ) : null}
                        {rel.iosUrl ? (
                          <Text style={{ fontSize: 10.5, color: theme.textMuted }} numberOfLines={1}>
                            iOS: {rel.iosUrl}
                          </Text>
                        ) : null}
                        {!rel.androidUrl && !rel.iosUrl ? (
                          <Text style={{ fontSize: 10.5, color: theme.textMuted }} numberOfLines={1}>
                            {(rel.assets || []).length > 0 ? rel.assets.join(', ') : 'No binary assets attached'}
                          </Text>
                        ) : null}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        {rel.androidUrl ? <Badge label="APK" tone="success" theme={theme} /> : null}
                        {rel.iosUrl ? <Badge label="iOS" tone="info" theme={theme} /> : null}
                        <Badge
                          label={slotUpper === 'ARCHIVE' ? 'TAG' : slotUpper}
                          tone={rel.slot === 'newest' ? 'success' : rel.slot === 'past' ? 'warning' : 'primary'}
                          theme={theme}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                {ghLoading ? 'Loading releases from GitHub...' : 'No GitHub releases loaded yet. Tap Refresh.'}
              </Text>
            )}
          </View>

          <Text style={[styles.label, { color: theme.textMuted }]}>Target Platform</Text>
          <View style={styles.chipRow}>
            {[
              { key: 'all', label: 'ALL (Android + iOS)' },
              { key: 'android', label: 'ANDROID' },
              { key: 'ios', label: 'IOS' },
              { key: 'web', label: 'WEB' },
            ].map((item) => {
              const active = verPlatform === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setVerPlatform(item.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
              <InputField label="Latest Version" value={verLatest} onChangeText={setVerLatest} theme={theme} style={{ flex: 1 }} />
              <InputField label="Min Supported Version (Force below)" value={verMin} onChangeText={setVerMin} theme={theme} style={{ flex: 1 }} />
              <InputField label="Max Supported Version (Optional)" placeholder="e.g. 2.0.0" value={verMax} onChangeText={setVerMax} theme={theme} style={{ flex: 1 }} />
            </View>

            <View>
              <Text style={[styles.label, { color: theme.textMuted }]}>Update Mode</Text>
              <View style={styles.chipRow}>
                {['NONE', 'SOFT', 'FORCE'].map((m) => {
                  const active = verMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setVerMode(m)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.indigo : theme.surfaceAlt,
                          borderColor: active ? theme.indigo : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>{m}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View>
              <InputField
                label="Rollout Percentage (0 - 100%)"
                keyboardType="numeric"
                value={verRollout}
                onChangeText={setVerRollout}
                theme={theme}
              />
              <View style={[styles.chipRow, { marginTop: 8 }]}>
                {[10, 25, 50, 100].map((pct) => (
                  <Pressable
                    key={pct}
                    onPress={() => setVerRollout(String(pct))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: Number(verRollout) === pct ? theme.emeraldSoft : theme.surfaceAlt,
                        borderColor: Number(verRollout) === pct ? theme.emerald : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: Number(verRollout) === pct ? theme.emerald : theme.textMuted }}>
                      {pct}% of users
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <InputField label="Prompt Title" value={verTitle} onChangeText={setVerTitle} theme={theme} />
            <InputField label="Prompt Message" multiline value={verMsg} onChangeText={setVerMsg} theme={theme} />
            <View style={{ gap: 10 }}>
              {(verPlatform === 'android' || verPlatform === 'all') ? (
                <InputField
                  label="Android APK Download URL (.apk)"
                  placeholder="https://github.com/sav98aman/finley-releases/releases/download/newest/finley.apk"
                  value={verAndroidUrl}
                  onChangeText={setVerAndroidUrl}
                  theme={theme}
                />
              ) : null}

              {(verPlatform === 'ios' || verPlatform === 'all') ? (
                <InputField
                  label="iOS Install Link (App Store / TestFlight / IPA)"
                  placeholder="https://testflight.apple.com/join/..."
                  value={verIosUrl}
                  onChangeText={setVerIosUrl}
                  theme={theme}
                />
              ) : null}

              {verPlatform === 'web' ? (
                <InputField
                  label="Web App URL"
                  placeholder="https://livegmp.com"
                  value={verUrl}
                  onChangeText={setVerUrl}
                  theme={theme}
                />
              ) : null}

              {rolloutLinkError ? (
                <AlertBanner tone="error" text={rolloutLinkError} theme={theme} />
              ) : (
                <Text style={{ fontSize: 11, color: theme.textSubtle, lineHeight: 16 }}>
                  {verPlatform === 'all'
                    ? 'Android users receive the .apk link and iOS users receive the iOS link—never mixed. Each platform keeps a 3-slot rolling window (Newest → Past → Stable).'
                    : verPlatform === 'android'
                      ? 'Paste a direct HTTPS URL ending in .apk. Only Android users get this link.'
                      : verPlatform === 'ios'
                        ? 'Paste an HTTPS App Store, TestFlight, or signed iOS install link. Only iOS users get this link.'
                        : 'Web always opens the live Finley website.'}
                </Text>
              )}
            </View>

            {verMode !== 'NONE' ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: RADII.md,
                  borderWidth: 1,
                  borderColor: verNotifyUsers ? `${theme.primary}50` : theme.border,
                  backgroundColor: verNotifyUsers ? theme.primarySoft : theme.surfaceAlt,
                  gap: 12,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                    Notify Users via Push Alert
                  </Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                    Sends a push notification to active devices on older versions.
                  </Text>
                </View>
                <Switch
                  value={verNotifyUsers}
                  onValueChange={setVerNotifyUsers}
                  trackColor={{ false: theme.border, true: theme.primary }}
                  thumbColor="#fff"
                />
              </View>
            ) : null}

            <AppButton
              title="Publish Rollout Policy"
              variant="emerald"
              loading={savingMeta}
              disabled={Boolean(rolloutLinkError)}
              onPress={saveRolloutPolicy}
              theme={theme}
            />

            {/* Branded Public Alias Endpoints */}
            <View
              style={{
                padding: 12,
                borderRadius: RADII.md,
                backgroundColor: theme.surfaceAlt,
                borderWidth: 1,
                borderColor: theme.border,
                gap: 6,
                marginTop: 6,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                Public Branded Download Aliases (Share These — GitHub URL Stays Hidden)
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                Android Latest: {buildApiUrl(ENDPOINTS.APP.DOWNLOAD('android'))}
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                iOS App / Web Fallback: {buildApiUrl(ENDPOINTS.APP.DOWNLOAD('ios'))}
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                iPhone Web App / Web Live: {buildApiUrl(ENDPOINTS.APP.DOWNLOAD('web'))}
              </Text>
            </View>

            {/* Maintained Version History */}
            {releaseHistory.length > 0 ? (
              <View style={{ marginTop: 8 }}>
                <Text style={[styles.label, { color: theme.textMuted, marginBottom: 6 }]}>
                  Maintained Version History ({releaseHistory.length})
                </Text>
                <View style={{ gap: 8 }}>
                  {releaseHistory.slice(0, 12).map((rel) => (
                    <View
                      key={rel.id || `${rel.platform}-${rel.version}`}
                      style={{
                        padding: 10,
                        borderRadius: RADII.md,
                        backgroundColor: theme.surfaceAlt,
                        borderWidth: 1,
                        borderColor: theme.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                          {String(rel.platform || '').toUpperCase()} • {rel.version === 'live' ? 'Live (Always Updated)' : `v${rel.version}`}
                        </Text>
                        {rel.releaseNotes ? (
                          <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }} numberOfLines={2}>
                            {rel.releaseNotes}
                          </Text>
                        ) : null}
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 5 }}>
                        <Badge
                          label={rel.releaseChannel || 'Stable'}
                          tone={
                            rel.releaseChannel === 'Newest'
                              ? 'success'
                              : rel.releaseChannel === 'Past'
                                ? 'warning'
                                : 'primary'
                          }
                          theme={theme}
                        />
                        <Badge
                          label={rel.updateMode || 'NONE'}
                          tone={rel.updateMode === 'FORCE' ? 'rose' : rel.updateMode === 'SOFT' ? 'amber' : 'primary'}
                          theme={theme}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </Card>
      ) : adminTab === 'revenue' ? (
        <View style={{ gap: gridGap }}>
          {revenueData?.kpis && revenueData.kpis.paymentEnvironment !== 'live' ? (
            <AlertBanner
              tone="warning"
              text={
                revenueData.kpis.testPaidOrders > 0
                  ? `Test / Sandbox Payment Mode (${String(revenueData.kpis.paymentEnvironment || 'test').toUpperCase()}) is active — real money is not collected. ${revenueData.kpis.testPaidOrders} test/demo order(s) totaling ${formatMoney(revenueData.kpis.testRevenueInr || 0, settings, false)} are excluded from Real Revenue.`
                  : `Test / Sandbox Payment Mode (${String(revenueData.kpis.paymentEnvironment || 'test').toUpperCase()}) is active — switch to live Razorpay/Stripe keys to collect real payments.`
              }
              theme={theme}
            />
          ) : null}

          {/* Revenue KPI Strip */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gridGap }}>
            {[
              {
                label: 'REAL REVENUE (LIVE)',
                value: formatMoney(revenueData?.kpis?.totalRevenueInr || 0, settings, false),
                sub:
                  (revenueData?.kpis?.testPaidOrders || 0) > 0
                    ? `${revenueData?.kpis?.paidOrders || 0} live • ${revenueData?.kpis?.testPaidOrders} test (${formatMoney(revenueData?.kpis?.testRevenueInr || 0, settings, false)})`
                    : `${revenueData?.kpis?.paidOrders || 0} live paid orders`,
                icon: 'cash-outline',
                tint: theme.emerald,
              },
              {
                label: 'EST. MRR',
                value: formatMoney(revenueData?.kpis?.mrrEstimateInr || 0, settings, false),
                sub: `${revenueData?.kpis?.activePaidSubscribers || 0} paid • ${revenueData?.kpis?.trialingSubscribers || 0} trial`,
                icon: 'trending-up-outline',
                tint: theme.primary,
              },
              {
                label: 'CONVERSION RATE',
                value: `${revenueData?.kpis?.conversionRatePct ?? 0}%`,
                sub: `${revenueData?.kpis?.totalOrders || 0} total checkouts`,
                icon: 'pie-chart-outline',
                tint: theme.indigo,
              },
              {
                label: 'TRYING TO BUY (LEADS)',
                value: `${(revenueData?.leads || []).length}`,
                sub: `${revenueData?.kpis?.abandonedOrders || 0} unpaid / expired / failed`,
                icon: 'person-add-outline',
                tint: theme.amber,
              },
            ].map((kpi) => (
              <StatTile
                key={kpi.label}
                label={kpi.label}
                value={kpi.value}
                subtitle={kpi.sub}
                icon={kpi.icon}
                tint={kpi.tint}
                theme={theme}
                style={{ flex: 1, minWidth: isDesktop ? 210 : 148 }}
              />
            ))}
          </View>

          {/* Revenue Breakdown by Plan */}
          {(revenueData?.planBreakdown || []).length > 0 ? (
            <Card theme={theme}>
              <SectionHeader
                title="Revenue & Attempts by Plan"
                subtitle="Compare paid conversions vs abandoned checkouts across plans"
                right={
                  <AppButton
                    title={revenueLoading ? 'Refreshing...' : 'Refresh'}
                    icon="refresh-outline"
                    size="sm"
                    variant="secondary"
                    loading={revenueLoading}
                    onPress={loadRevenueDashboard}
                    theme={theme}
                  />
                }
                theme={theme}
              />
              <View style={{ gap: 10 }}>
                {(revenueData.planBreakdown || []).map((p) => {
                  const total = Math.max(1, (p.paidCount || 0) + (p.abandonedCount || 0));
                  const pct = Math.round(((p.paidCount || 0) * 100) / total);
                  return (
                    <View
                      key={p.planCode}
                      style={{
                        padding: 10,
                        borderRadius: RADII.md,
                        backgroundColor: theme.surfaceAlt,
                        borderWidth: 1,
                        borderColor: theme.border,
                        gap: 6,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>{p.planCode}</Text>
                        <Text style={{ fontSize: 13, fontWeight: '900', color: theme.emerald }}>
                          {formatMoney(p.revenueInr || 0, settings, false)}
                        </Text>
                      </View>
                      <View style={{ height: 6, borderRadius: 99, backgroundColor: theme.border, overflow: 'hidden' }}>
                        <View style={{ width: `${pct}%`, height: '100%', backgroundColor: theme.emerald }} />
                      </View>
                      <Text style={{ fontSize: 11, color: theme.textMuted }}>
                        {p.paidCount || 0} live paid
                        {(p.testPaidCount || 0) > 0 ? ` • ${p.testPaidCount} test (${formatMoney(p.testRevenueInr || 0, settings, false)})` : ''}
                        {' '}• {p.abandonedCount || 0} unpaid/abandoned • {pct}% conversion
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          ) : null}

          {/* Coupon Outreach Composer */}
          {couponTarget ? (
            <Card theme={theme} style={{ borderColor: theme.primary, backgroundColor: theme.primarySoft }}>
              <SectionHeader
                title={`Send Coupon Offer to ${couponTarget.displayName || couponTarget.email}`}
                subtitle={`Email: ${couponTarget.email} • Plan attempted: ${couponTarget.lastPlanCode || couponTarget.planCode}`}
                theme={theme}
              />
              <View style={{ gap: 10 }}>
                <InputField
                  label="Coupon / Offer Code"
                  value={couponCode}
                  onChangeText={setCouponCode}
                  placeholder="COMEBACK20"
                  theme={theme}
                />
                <InputField
                  label="Custom Message (Optional)"
                  multiline
                  value={couponMsg}
                  onChangeText={setCouponMsg}
                  placeholder="Finish your Finley Pro upgrade with a special discount!"
                  theme={theme}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <AppButton
                    title="Send Push Offer"
                    icon="send-outline"
                    variant="primary"
                    loading={sendingOffer}
                    onPress={handleSendCouponOffer}
                    theme={theme}
                  />
                  <AppButton
                    title="Open Email Draft"
                    icon="mail-outline"
                    variant="secondary"
                    onPress={() => openCouponEmail(couponTarget)}
                    theme={theme}
                  />
                  <AppButton
                    title="Cancel"
                    variant="secondary"
                    onPress={() => setCouponTarget(null)}
                    theme={theme}
                  />
                </View>
              </View>
            </Card>
          ) : null}

          {/* High-Intent Leads & Orders Table */}
          <Card theme={theme}>
            <SectionHeader
              title="Subscription Activity & High-Intent Leads"
              subtitle="Follow up with users who started checkout and convert them with a coupon"
              right={
                <AppButton
                  title="Refresh"
                  icon="refresh-outline"
                  size="sm"
                  variant="secondary"
                  loading={revenueLoading}
                  onPress={loadRevenueDashboard}
                  theme={theme}
                />
              }
              theme={theme}
            />

            <View style={[styles.chipRow, { marginBottom: 12 }]}>
              {[
                { key: 'customers', label: `Customer History (${(revenueData?.customerPurchaseHistory || []).length})` },
                { key: 'leads', label: `High-Intent Leads (${(revenueData?.leads || []).length})` },
                { key: 'paid', label: `Paid (${(revenueData?.kpis?.paidOrders || 0) + (revenueData?.kpis?.testPaidOrders || 0)})` },
                { key: 'abandoned', label: `Unpaid / Failed (${revenueData?.kpis?.abandonedOrders || 0})` },
                { key: 'all', label: `All Orders (${(revenueData?.recentOrders || []).length})` },
              ].map((chip) => {
                const active = revenueFilter === chip.key;
                return (
                  <Pressable
                    key={chip.key}
                    onPress={() => setRevenueFilter(chip.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {revenueLoading && !revenueData ? (
              <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 20 }} />
            ) : revenueFilter === 'customers' ? (
              (revenueData?.customerPurchaseHistory || []).length === 0 ? (
                <Text style={{ fontSize: 12.5, color: theme.textMuted, paddingVertical: 14 }}>
                  No customer purchase records yet.
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {(revenueData.customerPurchaseHistory || []).map((c) => {
                    const isOpen = expandedCustomerUid === c.uid;
                    const paidHistory = c.successfulOrders || [];
                    const fullHistory = c.allOrders || [];
                    const listToShow = showUnpaidHistory ? fullHistory : paidHistory;
                    return (
                      <View
                        key={c.uid}
                        style={{
                          padding: 12,
                          borderRadius: RADII.md,
                          backgroundColor: theme.surfaceAlt,
                          borderWidth: 1,
                          borderColor: isOpen ? theme.primary : theme.border,
                          gap: 8,
                        }}
                      >
                        <Pressable
                          onPress={() => setExpandedCustomerUid((prev) => (prev === c.uid ? '' : c.uid))}
                          style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, webCursor]}
                        >
                          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                                {c.displayName || 'Finley Member'}
                              </Text>
                              <Badge
                                label={c.currentPlan || 'FREE'}
                                tone={c.currentPlan && c.currentPlan !== 'FREE' ? 'success' : 'neutral'}
                                theme={theme}
                              />
                              {c.trialUsed ? (
                                <Badge label="TRIAL USED" tone="warning" theme={theme} />
                              ) : null}
                            </View>
                            <Text style={{ fontSize: 11.5, color: theme.textMuted }} numberOfLines={1}>
                              {c.email || '—'} • ID: {c.uid}
                            </Text>
                          </View>

                          <View style={{ alignItems: 'flex-end', gap: 2 }}>
                            <Text style={{ fontSize: 13.5, fontWeight: '900', color: c.livePaidCount > 0 ? theme.emerald : theme.text }}>
                              {formatMoney(c.totalLiveSpentInr || 0, settings, false)}
                            </Text>
                            <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                              {c.successfulPayments || 0} paid
                              {(c.testPaidCount || 0) > 0 ? ` (${c.testPaidCount} test)` : ''}
                            </Text>
                          </View>
                        </Pressable>

                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                          <Pressable
                            onPress={() => openUserDetail(c.uid)}
                            style={[
                              {
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: RADII.pill,
                                backgroundColor: theme.primarySoft,
                              },
                              webCursor,
                            ]}
                          >
                            <Ionicons name="person-circle-outline" size={14} color={theme.primary} />
                            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>
                              Open Full User Dashboard
                            </Text>
                          </Pressable>
                        </View>

                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }}>
                          <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                            <Text style={{ fontWeight: '800', color: theme.text }}>{c.successfulPayments || 0}</Text> successful payments
                          </Text>
                          <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                            <Text style={{ fontWeight: '800', color: theme.text }}>{c.totalOrdersPlaced || 0}</Text> orders placed
                          </Text>
                          <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                            <Text style={{ fontWeight: '800', color: theme.text }}>{c.failedOrAbandonedCount || 0}</Text> unpaid/failed
                          </Text>
                          {c.totalTestSpentInr > 0 ? (
                            <Text style={{ fontSize: 11.5, color: theme.amber }}>
                              Test value: {formatMoney(c.totalTestSpentInr, settings, false)}
                            </Text>
                          ) : null}
                          {c.lastPaidAt ? (
                            <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                              Last paid: {String(c.lastPaidAt).slice(0, 10)} ({c.lastPaidPlan})
                            </Text>
                          ) : null}
                        </View>

                        {isOpen ? (
                          <View style={{ gap: 6, marginTop: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.border }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.4 }}>
                                {showUnpaidHistory ? `ALL ORDERS (${fullHistory.length})` : `SUCCESSFUL PAYMENTS ONLY (${paidHistory.length})`}
                              </Text>
                              <Pressable
                                onPress={() => setShowUnpaidHistory((v) => !v)}
                                style={webCursor}
                              >
                                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary }}>
                                  {showUnpaidHistory ? 'Show paid only' : 'Include unpaid / created'}
                                </Text>
                              </Pressable>
                            </View>

                            {listToShow.length === 0 ? (
                              <Text style={{ fontSize: 11.5, color: theme.textMuted, paddingVertical: 6 }}>
                                No successful payments yet for this user.
                              </Text>
                            ) : (
                              listToShow.map((ord) => (
                                <View
                                  key={ord.orderId}
                                  style={{
                                    padding: 9,
                                    borderRadius: RADII.sm,
                                    backgroundColor: theme.surface,
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: 8,
                                  }}
                                >
                                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                                      {ord.planCode} • {ord.provider}
                                    </Text>
                                    <Text style={{ fontSize: 10.5, color: theme.textMuted }} numberOfLines={1}>
                                      Order: {ord.providerOrderId || ord.orderId}
                                      {ord.providerPaymentId ? ` • PayID: ${ord.providerPaymentId}` : ''}
                                    </Text>
                                    <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                                      {ord.completedAt ? `Paid ${String(ord.completedAt).slice(0, 16).replace('T', ' ')}` : `Created ${String(ord.createdAt || '').slice(0, 16).replace('T', ' ')}`}
                                    </Text>
                                  </View>
                                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: theme.text }}>
                                      {formatMoney(ord.amount || 0, settings, false)}
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: 4 }}>
                                      <Badge
                                        label={String(ord.mode || 'demo').toUpperCase()}
                                        tone={ord.isRealMoney ? 'success' : 'warning'}
                                        theme={theme}
                                      />
                                      <Badge
                                        label={ord.status}
                                        tone={ord.status === 'PAID' ? 'success' : ord.status === 'FAILED' ? 'danger' : 'warning'}
                                        theme={theme}
                                      />
                                    </View>
                                  </View>
                                </View>
                              ))
                            )}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )
            ) : revenueFilter === 'leads' ? (
              (revenueData?.leads || []).length === 0 ? (
                <Text style={{ fontSize: 12.5, color: theme.textMuted, paddingVertical: 14 }}>
                  No abandoned checkout leads right now.
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {(revenueData.leads || []).map((lead) => (
                    <View
                      key={lead.uid}
                      style={{
                        padding: 12,
                        borderRadius: RADII.md,
                        backgroundColor: theme.surfaceAlt,
                        borderWidth: 1,
                        borderColor: theme.border,
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                            {lead.displayName || 'Finley Member'}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: theme.textMuted }} numberOfLines={1}>
                            {lead.email || lead.uid} • {lead.attemptCount} attempt(s)
                          </Text>
                        </View>
                        <Badge
                          label={lead.lastStatus || 'CREATED'}
                          tone={lead.lastStatus === 'FAILED' ? 'danger' : 'warning'}
                          theme={theme}
                        />
                      </View>
                      <Text style={{ fontSize: 12, color: theme.textMuted }}>
                        Tried <Text style={{ fontWeight: '800', color: theme.text }}>{lead.lastPlanCode}</Text> ({formatMoney(lead.lastAmount || 0, settings, false)})
                        {lead.lastAttemptAt ? ` • ${String(lead.lastAttemptAt).slice(0, 16).replace('T', ' ')}` : ''}
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        <AppButton
                          title="Send Coupon Push"
                          icon="gift-outline"
                          size="sm"
                          variant="emerald"
                          onPress={() => setCouponTarget(lead)}
                          theme={theme}
                        />
                        <AppButton
                          title="Email Coupon"
                          icon="mail-outline"
                          size="sm"
                          variant="secondary"
                          onPress={() => openCouponEmail(lead)}
                          theme={theme}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )
            ) : (
              (() => {
                const list = (revenueData?.recentOrders || []).filter((o) => {
                  if (revenueFilter === 'paid') return o.status === 'PAID';
                  if (revenueFilter === 'abandoned') return o.status !== 'PAID';
                  return true;
                });
                if (list.length === 0) {
                  return (
                    <Text style={{ fontSize: 12.5, color: theme.textMuted, paddingVertical: 14 }}>
                      No matching payment orders found.
                    </Text>
                  );
                }
                return (
                  <View style={{ gap: 8 }}>
                    {list.map((o) => (
                      <Pressable
                        key={o.orderId}
                        onPress={() => openUserDetail(o.uid)}
                        style={({ pressed, hovered }) => [
                          {
                            padding: 11,
                            borderRadius: RADII.md,
                            backgroundColor: hovered ? theme.surface : theme.surfaceAlt,
                            borderWidth: 1,
                            borderColor: hovered ? theme.primary : theme.border,
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            opacity: pressed ? 0.85 : 1,
                          },
                          webCursor,
                        ]}
                      >
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                            {o.displayName || 'Finley Member'} • {o.planCode}
                          </Text>
                          <Text style={{ fontSize: 11, color: theme.primary, fontWeight: '700' }} numberOfLines={1}>
                            {o.email || 'No email'} • UID: {o.uid}
                          </Text>
                          <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
                            {o.orderId} • {o.provider} ({o.mode})
                            {o.providerPaymentId ? ` • PayID: ${o.providerPaymentId}` : ''}
                            {o.createdAt ? ` • ${String(o.createdAt).slice(0, 16).replace('T', ' ')}` : ''}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                          <Text style={{ fontSize: 13, fontWeight: '900', color: theme.text }}>
                            {formatMoney(o.amount || 0, settings, false)}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            {o.mode ? (
                              <Badge
                                label={String(o.mode).toUpperCase()}
                                tone={o.isRealMoney ? 'success' : 'warning'}
                                theme={theme}
                              />
                            ) : null}
                            <Badge
                              label={o.status}
                              tone={o.status === 'PAID' ? 'success' : o.status === 'FAILED' ? 'danger' : 'warning'}
                              theme={theme}
                            />
                            <Ionicons name="chevron-forward" size={14} color={theme.textMuted} />
                          </View>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                );
              })()
            )}
          </Card>
        </View>
      ) : (
        <Card theme={theme}>
          <SectionHeader
            title="Customer Issues, Enquiries & Career Inbox"
            subtitle="Filter support tickets or candidate applications, update hiring stages, and post replies"
            theme={theme}
          />
          <View style={[styles.chipRow, { marginBottom: 8 }]}>
            {[
              { key: 'ALL', label: `All (${inquiries.length})` },
              { key: 'SUPPORT', label: `Customer Issues (${inquiries.filter((i) => i.inquiryType !== 'CAREER_APPLICATION').length})` },
              { key: 'CAREER', label: `Career Applications (${inquiries.filter((i) => i.inquiryType === 'CAREER_APPLICATION').length})` },
            ].map((t) => {
              const active = inboxTypeFilter === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setInboxTypeFilter(t.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.indigo : theme.surfaceAlt,
                      borderColor: active ? theme.indigo : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.chipRow}>
            {(inboxTypeFilter === 'CAREER'
              ? ['ALL', 'OPEN', 'IN_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED']
              : ['ALL', 'OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED']
            ).map((st) => {
              const active = inboxFilter === st;
              return (
                <Pressable
                  key={st}
                  onPress={() => setInboxFilter(st)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                    {st}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {visibleInquiries.length === 0 ? (
            <EmptyState
              icon="mail-open-outline"
              title="No inquiries in this view"
              subtitle="Customer tickets, bug reports, and career applications submitted on the Web Contact & Careers pages appear here automatically."
              theme={theme}
            />
          ) : (
            <View style={{ gap: 12, marginTop: 12 }}>
              {visibleInquiries.map((inq) => {
                const draft =
                  noteDrafts[inq.id] !== undefined ? noteDrafts[inq.id] : inq.adminNotes || '';
                const stTone =
                  ['RESOLVED', 'CLOSED', 'OFFERED', 'SHORTLISTED'].includes(inq.status)
                    ? 'success'
                    : inq.status === 'REJECTED'
                      ? 'danger'
                      : ['IN_REVIEW', 'INTERVIEW'].includes(inq.status)
                        ? 'indigo'
                        : 'warning';
                const isCareer = inq.inquiryType === 'CAREER_APPLICATION';
                return (
                  <View
                    key={inq.id}
                    style={{
                      padding: 14,
                      borderRadius: RADII.lg,
                      backgroundColor: theme.surfaceAlt,
                      borderWidth: 1,
                      borderColor: theme.border,
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '900', color: theme.text }}>
                          {inq.ticketCode}
                        </Text>
                        <Badge label={inq.inquiryType} tone="primary" theme={theme} />
                        {inq.customerStatus === 'EXISTING_USER' ? (
                          <Badge label="EXISTING CUSTOMER" tone="indigo" theme={theme} />
                        ) : null}
                      </View>
                      <Badge label={inq.status} tone={stTone} theme={theme} />
                    </View>

                    <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                      {inq.subject || inq.roleTitle || 'Customer Message'}
                    </Text>

                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      From: {inq.name} ({inq.email}{inq.phone ? ` • ${inq.phone}` : ''})
                    </Text>

                    <Text style={{ fontSize: 11.5, color: theme.textSubtle }}>
                      Platform: {String(inq.platform || 'web').toUpperCase()}
                      {inq.appVersion ? ` • v${inq.appVersion}` : ''}
                      {inq.issueDate ? ` • Issue Date: ${inq.issueDate}` : ''}
                      {inq.portfolioUrl ? ` • Link: ${inq.portfolioUrl}` : ''}
                    </Text>

                    <Text style={{ fontSize: 12.5, color: theme.text, lineHeight: 18 }}>
                      {inq.message}
                    </Text>

                    <InputField
                      label={isCareer ? 'Hiring Team Feedback (visible on /careers status lookup)' : 'Team Reply / Resolution Note (visible via Ticket Lookup)'}
                      placeholder={isCareer ? 'Write interview schedule or candidate feedback...' : 'Write resolution note or next step...'}
                      value={draft}
                      onChangeText={(txt) => setNoteDrafts((p) => ({ ...p, [inq.id]: txt }))}
                      theme={theme}
                    />

                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {isCareer ? (
                        <>
                          <AppButton
                            title="Shortlist"
                            size="sm"
                            variant="outline"
                            loading={savingMeta}
                            onPress={() => saveInquiryUpdate(inq, 'SHORTLISTED')}
                            theme={theme}
                          />
                          <AppButton
                            title="Interview"
                            size="sm"
                            variant="secondary"
                            loading={savingMeta}
                            onPress={() => saveInquiryUpdate(inq, 'INTERVIEW')}
                            theme={theme}
                          />
                          <AppButton
                            title="Send Offer"
                            size="sm"
                            variant="emerald"
                            loading={savingMeta}
                            onPress={() => saveInquiryUpdate(inq, 'OFFERED')}
                            theme={theme}
                          />
                          <AppButton
                            title="Decline"
                            size="sm"
                            variant="dangerSoft"
                            loading={savingMeta}
                            onPress={() => saveInquiryUpdate(inq, 'REJECTED')}
                            theme={theme}
                          />
                        </>
                      ) : (
                        <>
                          <AppButton
                            title="In Review"
                            size="sm"
                            variant="outline"
                            loading={savingMeta}
                            onPress={() => saveInquiryUpdate(inq, 'IN_REVIEW')}
                            theme={theme}
                          />
                          <AppButton
                            title="Mark Resolved"
                            size="sm"
                            variant="emerald"
                            loading={savingMeta}
                            onPress={() => saveInquiryUpdate(inq, 'RESOLVED')}
                            theme={theme}
                          />
                        </>
                      )}
                      <AppButton
                        title="Save Note"
                        size="sm"
                        variant="secondary"
                        loading={savingMeta}
                        onPress={() => saveInquiryUpdate(inq, inq.status)}
                        theme={theme}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </Card>
      )}

      {/* User Records BottomSheet */}
      <BottomSheet
        isOpen={Boolean(inspected)}
        onClose={() => setInspected(null)}
        title={`${inspected?.user?.displayName || inspected?.user?.email || 'User'} Records`}
        subtitle={`${inspected?.transactions?.length || 0} recent entries`}
        theme={theme}
        maxWidth={580}
      >
        {inspected?.transactions?.length ? (
          inspected.transactions.map((t, idx) => (
            <View
              key={t.id}
              style={[
                styles.logRow,
                idx < inspected.transactions.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{t.category}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {t.date} • {t.merchant || t.description || t.paymentMode}
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '800',
                  color: t.type === 'Investment' ? theme.emerald : theme.text,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatMoney(t.myShareAmount, settings, false)}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: theme.textMuted, paddingVertical: 16 }}>No transactions logged yet.</Text>
        )}
      </BottomSheet>

      {/* Admin User 360° Detail Dashboard */}
      <BottomSheet
        isOpen={userDetailOpen}
        onClose={() => setUserDetailOpen(false)}
        title={userDetail?.user?.displayName || 'User 360° Dashboard'}
        subtitle={
          userDetail?.user
            ? `${userDetail.user.email || '—'} • UID: ${userDetail.user.uid}`
            : 'Loading complete user profile, plans & monthly history...'
        }
        theme={theme}
        maxWidth={680}
        footer={
          userDetail?.user ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <AppButton
                title="Manage Plan"
                icon="diamond-outline"
                variant="soft"
                size="sm"
                onPress={() => {
                  const target = userDetail.user;
                  const sub = userDetail.subscription;
                  setUserDetailOpen(false);
                  openPlanManager({
                    uid: target.uid,
                    email: target.email,
                    displayName: target.displayName,
                    subscriptionPlan: sub?.planCode || 'FREE',
                    subscriptionStatus: sub?.status || 'ACTIVE',
                  });
                }}
                theme={theme}
              />
              <AppButton
                title="Send Coupon Push"
                icon="gift-outline"
                variant="emerald"
                size="sm"
                onPress={() => {
                  setUserDetailOpen(false);
                  setCouponTarget({
                    uid: userDetail.user.uid,
                    displayName: userDetail.user.displayName,
                    email: userDetail.user.email,
                    lastPlanCode: userDetail.subscription?.planCode || 'PRO_MONTHLY',
                  });
                }}
                theme={theme}
              />
              <AppButton
                title="Email Coupon"
                icon="mail-outline"
                variant="secondary"
                size="sm"
                onPress={() =>
                  openCouponEmail({
                    uid: userDetail.user.uid,
                    displayName: userDetail.user.displayName,
                    email: userDetail.user.email,
                    lastPlanCode: userDetail.subscription?.planCode || 'PRO_MONTHLY',
                  })
                }
                theme={theme}
              />
              <AppButton
                title="Close"
                variant="secondary"
                size="sm"
                onPress={() => setUserDetailOpen(false)}
                theme={theme}
              />
            </View>
          ) : null
        }
      >
        {userDetailLoading || !userDetail ? (
          <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 28 }} />
        ) : (
          <View style={{ gap: 14 }}>
            {/* Identity & Subscription Metadata */}
            <View
              style={{
                padding: 12,
                borderRadius: RADII.md,
                backgroundColor: theme.surfaceAlt,
                borderWidth: 1,
                borderColor: theme.border,
                gap: 6,
              }}
            >
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                <Badge label={`PLAN: ${userDetail.subscription?.planCode || 'FREE'}`} tone={userDetail.subscription?.planCode !== 'FREE' ? 'success' : 'neutral'} theme={theme} />
                <Badge label={`STATUS: ${userDetail.subscription?.status || 'ACTIVE'}`} tone="primary" theme={theme} />
                <Badge
                  label={userDetail.subscription?.trialUsed ? '3D TRIAL USED' : '3D TRIAL AVAILABLE'}
                  tone={userDetail.subscription?.trialUsed ? 'warning' : 'success'}
                  theme={theme}
                />
                <Badge label={`LANG: ${String(userDetail.user?.preferredLanguage || 'en').toUpperCase()}`} tone="neutral" theme={theme} />
              </View>
              <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                Provider: {userDetail.user?.provider} • Logins: {userDetail.user?.loginCount || 0}
                {userDetail.user?.lastPlatform ? ` • Last: ${userDetail.user.lastPlatform}` : ''}
                {userDetail.user?.lastLoginAt ? ` (${String(userDetail.user.lastLoginAt).slice(0, 10)})` : ''}
              </Text>
              {userDetail.subscription?.currentPeriodEnd ? (
                <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                  Plan valid until: {String(userDetail.subscription.currentPeriodEnd).slice(0, 10)}
                </Text>
              ) : null}
            </View>

            {/* 4 Key Analytics Tiles */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[
                { label: 'SUCCESSFUL PAID', val: `${userDetail.orderStats?.successfulPayments || 0}`, sub: `Live: ${userDetail.orderStats?.livePaidCount || 0} • Test: ${userDetail.orderStats?.testPaidCount || 0}`, color: theme.emerald },
                { label: 'TOTAL ORDERS', val: `${userDetail.orderStats?.totalOrdersPlaced || 0}`, sub: `${userDetail.orderStats?.unpaidOrFailedCount || 0} unpaid/failed`, color: theme.amber },
                { label: 'TRANSACTIONS', val: `${userDetail.transactionStats?.totalTransactions || 0}`, sub: 'All-time entries', color: theme.primary },
                { label: 'VOLUME TRACKED', val: formatMoney(userDetail.transactionStats?.totalVolume || 0, settings, false), sub: `Exp + Inv`, color: theme.indigo },
              ].map((t) => (
                <View
                  key={t.label}
                  style={{
                    flex: 1,
                    minWidth: 132,
                    padding: 10,
                    borderRadius: RADII.md,
                    backgroundColor: theme.surface,
                    borderWidth: 1,
                    borderColor: theme.border,
                    gap: 2,
                  }}
                >
                  <Text style={{ fontSize: 9.5, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 }}>{t.label}</Text>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: t.color }}>{t.val}</Text>
                  <Text style={{ fontSize: 10.5, color: theme.textSubtle }}>{t.sub}</Text>
                </View>
              ))}
            </View>

            {/* Plans Bought vs Not Bought */}
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 }}>
                PLAN ANALYSIS
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(userDetail.planAnalysis?.plansBought || []).length > 0 ? (
                  userDetail.planAnalysis.plansBought.map((p) => (
                    <Badge key={`b-${p.planCode}`} label={`BOUGHT: ${p.planCode} (×${p.count})`} tone="success" theme={theme} />
                  ))
                ) : (
                  <Badge label="NO PLANS BOUGHT YET" tone="neutral" theme={theme} />
                )}
                {(userDetail.planAnalysis?.plansNotBought || []).map((code) => (
                  <Badge key={`n-${code}`} label={`NOT BOUGHT: ${code}`} tone="danger" theme={theme} />
                ))}
              </View>
            </View>

            {/* Monthly Transaction Records Breakdown */}
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 }}>
                MONTHLY RECORDS ({(userDetail.monthlyRecords || []).length} MONTHS)
              </Text>
              {(userDetail.monthlyRecords || []).length === 0 ? (
                <Text style={{ fontSize: 12, color: theme.textMuted }}>No transactions recorded yet.</Text>
              ) : (
                (userDetail.monthlyRecords || []).map((m) => (
                  <View
                    key={m.monthKey}
                    style={{
                      padding: 10,
                      borderRadius: RADII.sm,
                      backgroundColor: theme.surfaceAlt,
                      borderWidth: 1,
                      borderColor: theme.border,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <View>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>{m.monthKey}</Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted }}>{m.txCount} transactions</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: theme.text }}>
                        {formatMoney(m.totalVolume || 0, settings, false)}
                      </Text>
                      <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                        Exp {formatMoney(m.expenseTotal || 0, settings, false)} • Inv {formatMoney(m.investmentTotal || 0, settings, false)}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Complete Payment History */}
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 }}>
                  PAYMENT HISTORY
                </Text>
                <Pressable onPress={() => setDetailShowAllOrders((v) => !v)} style={webCursor}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary }}>
                    {detailShowAllOrders ? 'Show paid only' : `Show all orders (${(userDetail.paymentHistory || []).length})`}
                  </Text>
                </Pressable>
              </View>
              {(() => {
                const items = (userDetail.paymentHistory || []).filter((o) =>
                  detailShowAllOrders ? true : o.status === 'PAID'
                );
                if (items.length === 0) {
                  return (
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      {detailShowAllOrders ? 'No orders placed yet.' : 'No successful payments yet.'}
                    </Text>
                  );
                }
                return items.map((ord) => (
                  <View
                    key={ord.orderId}
                    style={{
                      padding: 10,
                      borderRadius: RADII.sm,
                      backgroundColor: theme.surface,
                      borderWidth: 1,
                      borderColor: theme.border,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                        {ord.planCode} • {ord.provider}
                      </Text>
                      <Text style={{ fontSize: 10.5, color: theme.textMuted }} numberOfLines={1}>
                        Order: {ord.providerOrderId || ord.orderId}
                        {ord.providerPaymentId ? ` • PayID: ${ord.providerPaymentId}` : ''}
                      </Text>
                      <Text style={{ fontSize: 10.5, color: theme.textSubtle }}>
                        {ord.completedAt ? `Paid ${String(ord.completedAt).slice(0, 16).replace('T', ' ')}` : `Created ${String(ord.createdAt || '').slice(0, 16).replace('T', ' ')}`}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 3 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: theme.text }}>
                        {formatMoney(ord.amount || 0, settings, false)}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 4 }}>
                        <Badge label={String(ord.mode || 'demo').toUpperCase()} tone={ord.isRealMoney ? 'success' : 'warning'} theme={theme} />
                        <Badge label={ord.status} tone={ord.status === 'PAID' ? 'success' : ord.status === 'FAILED' ? 'danger' : 'warning'} theme={theme} />
                      </View>
                    </View>
                  </View>
                ));
              })()}
            </View>
          </View>
        )}
      </BottomSheet>

      {/* Admin Manage User Subscription Modal */}
      <BottomSheet
        isOpen={Boolean(planModalUser)}
        onClose={() => setPlanModalUser(null)}
        title="Manage User Subscription"
        subtitle={planModalUser ? `${planModalUser.displayName || ''} • ${planModalUser.email || planModalUser.uid}` : ''}
        theme={theme}
        maxWidth={500}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              title="Cancel"
              variant="secondary"
              onPress={() => setPlanModalUser(null)}
              theme={theme}
              style={{ flex: 1 }}
            />
            <AppButton
              title={savingUserPlan ? 'Saving...' : 'Save Subscription'}
              variant="emerald"
              loading={savingUserPlan}
              onPress={handleSaveUserPlan}
              theme={theme}
              style={{ flex: 1.6 }}
            />
          </View>
        }
      >
        <View style={{ gap: 14 }}>
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 }}>
              SELECT PLAN
            </Text>
            <View style={styles.chipRow}>
              {[
                { code: 'FREE', label: 'Free', days: '0' },
                { code: 'PRO_MONTHLY', label: '1 Month', days: '30' },
                { code: 'PRO_QUARTERLY', label: '3 Months', days: '90' },
                { code: 'PRO_HALF_YEARLY', label: '6 Months', days: '180' },
                { code: 'PRO_YEARLY', label: '12 Months', days: '365' },
              ].map((p) => {
                const active = planDraftCode === p.code;
                return (
                  <Pressable
                    key={p.code}
                    onPress={() => {
                      setPlanDraftCode(p.code);
                      if (p.code !== 'FREE') setPlanDraftDays(p.days);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.5 }}>
              STATUS
            </Text>
            <View style={styles.chipRow}>
              {['ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELED', 'EXPIRED'].map((st) => {
                const active = planDraftStatus === st;
                return (
                  <Pressable
                    key={st}
                    onPress={() => setPlanDraftStatus(st)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.emerald : theme.surfaceAlt,
                        borderColor: active ? theme.emerald : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                      {st}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {planDraftCode !== 'FREE' ? (
            <InputField
              label="Duration (days)"
              keyboardType="numeric"
              value={planDraftDays}
              onChangeText={setPlanDraftDays}
              placeholder="e.g. 30, 90, 180, 365"
              theme={theme}
            />
          ) : (
            <Text style={{ fontSize: 12, color: theme.textMuted }}>
              Setting plan to FREE immediately removes Pro access and clears expiry.
            </Text>
          )}
        </View>
      </BottomSheet>

      {/* Admin Action Confirmation Modal */}
      <ConfirmModal
        visible={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        destructive={confirmAction?.destructive}
        confirmLabel="Proceed"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const fn = confirmAction?.run;
          setConfirmAction(null);
          fn?.();
        }}
        theme={theme}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  bentoRow: { flexDirection: 'row' },
  userRow: { borderTopWidth: 1, paddingTop: 14, marginTop: 12, gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
  },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  modalBackdrop: { flex: 1 },
  modalCard: { borderRadius: RADII.xl, borderWidth: 1, padding: 20 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
});
