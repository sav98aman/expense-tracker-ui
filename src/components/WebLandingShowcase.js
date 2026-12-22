import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ENV_CONFIG } from '../config/env';
import { buildApiUrl, ENDPOINTS } from '../config/endpoints';
import { api } from '../services/api';
import { RADII, useResponsive, webCursor } from '../theme';
import { AreaTrendChart, DonutChart, SemiGauge } from './Charts';
import { AppButton, Badge, Card } from './ui/AppPrimitives';
import { FinleyLogo } from './ui/FinleyLogo';
import { QrCodeSvg } from './ui/QrCodeSvg';

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const CAROUSEL_AUTO_MS = 6500;

const CAROUSEL_SLIDES = [
  { id: 'hero', num: '01', label: 'Hero & Health', icon: 'pulse-outline' },
  { id: 'sms', num: '02', label: 'Auto SMS Lab', icon: 'chatbubble-ellipses-outline' },
  { id: 'pace', num: '03', label: 'Spend Pace', icon: 'trending-up-outline' },
  { id: 'envelopes', num: '04', label: 'Envelopes & Mood', icon: 'wallet-outline' },
  { id: 'reports', num: '05', label: 'Insights & PDF', icon: 'pie-chart-outline' },
];

const SMS_TEST_SAMPLES = [
  {
    id: 'swiggy',
    chip: 'HDFC UPI Debit',
    sender: 'AD-HDFCBK',
    sms: 'Rs.348.00 debited from A/c XX4821 on 16-12-26 to VPA swiggy@icici (SWIGGY) via UPI. UPI Ref No 634918273645.',
    merchant: 'Swiggy',
    amount: '-₹348',
    type: 'Expense',
    category: 'Food & Dining • Swiggy',
    account: 'A/c XX4821 • UPI',
    status: 'Auto-Categorized & Saved',
    safeImpact: 'Daily Safe-to-Spend -₹23/day',
    tone: 'success',
  },
  {
    id: 'salary',
    chip: 'ICICI Credit',
    sender: 'VM-ICICIB',
    sms: 'Dear Customer, Your A/c XX9012 is credited with INR 75,000.00 on 01-12-26 by NEFT Ref 634900112233 from ACME TECH. Avl Bal: INR 94,200.',
    merchant: 'ACME TECH',
    amount: '+₹75,000',
    type: 'Income / Credit',
    category: 'Monthly Salary',
    account: 'A/c XX9012 • NEFT',
    status: 'Income Added to Safe-to-Spend',
    safeImpact: 'Daily Safe-to-Spend +₹5,000/day',
    tone: 'primary',
  },
  {
    id: 'amazon',
    chip: 'Axis Credit Card',
    sender: 'AX-AXISBK',
    sms: 'Alert: INR 2,199.00 spent on your Axis Bank Credit Card XX7744 at AMAZON PAY INDIA on 15-12-26 at 19:42. Avl Limit: INR 1,18,400.',
    merchant: 'Amazon Pay India',
    amount: '-₹2,199',
    type: 'Expense',
    category: 'Shopping • Card',
    account: 'Card XX7744',
    status: 'Logged Under Card Channel',
    safeImpact: 'Daily Safe-to-Spend -₹146/day',
    tone: 'indigo',
  },
  {
    id: 'failed',
    chip: 'Failed UPI Guard',
    sender: 'AD-HDFCBK',
    sms: 'Your UPI txn of Rs.1,200.00 to zomato@okaxis (Ref 634988776655) has failed. Any amount debited will be reversed within 48 hrs.',
    merchant: 'Zomato (Failed)',
    amount: '₹0 Counted',
    type: 'Ignored Safely',
    category: 'Failed / Reversed',
    account: 'Protected by Dedup Guard',
    status: 'Ignored — Prevents Double Count',
    safeImpact: 'Safe-to-Spend unchanged (₹0)',
    tone: 'warning',
  },
];

const SAMPLE_PACE_DATA = [
  { label: '1 Dec', tickLabel: '1 Dec', spent: 920, daily: 920, pace: 1161, dailyPace: 1161 },
  { label: '4 Dec', tickLabel: '', spent: 4250, daily: 1450, pace: 4645, dailyPace: 1161 },
  { label: '7 Dec', tickLabel: '7', spent: 7600, daily: 1180, pace: 8129, dailyPace: 1161 },
  { label: '10 Dec', tickLabel: '', spent: 10980, daily: 1640, pace: 11613, dailyPace: 1161 },
  { label: '13 Dec', tickLabel: '13', spent: 14120, daily: 890, pace: 15097, dailyPace: 1161 },
  { label: '16 Dec', tickLabel: 'Today', spent: 16950, daily: 1040, pace: 18580, dailyPace: 1161 },
  { label: '21 Dec', tickLabel: '21', spent: null, daily: null, pace: 24387, dailyPace: 1161 },
  { label: '26 Dec', tickLabel: '26', spent: null, daily: null, pace: 30194, dailyPace: 1161 },
  { label: '31 Dec', tickLabel: '31 Dec', spent: null, daily: null, pace: 36000, dailyPace: 1161 },
];

const SAMPLE_DONUT_ITEMS = [
  { label: 'SIP & Mutual Funds', value: 18500, color: '#103A30' },
  { label: 'Rent & Housing', value: 18000, color: '#1D68B8' },
  { label: 'Food & Swiggy', value: 6800, color: '#A15C07' },
  { label: 'Bills & Utilities', value: 3400, color: '#0F766E' },
  { label: 'Travel & Fuel', value: 3000, color: '#456552' },
];

const SAMPLE_ENVELOPES = [
  {
    name: 'SIP - Mutual Fund',
    type: 'INVESTMENT',
    spent: 18500,
    budget: 15000,
    badge: 'EXTRA INVESTED ₹3,500',
    tone: 'success',
    sub: 'Target met — surplus automatically boosts wealth',
  },
  {
    name: 'Food & Dining',
    type: 'EXPENSE',
    spent: 4200,
    budget: 6000,
    badge: 'On Track • 70% used',
    tone: 'primary',
    sub: '₹1,800 remaining (₹120/day safe limit)',
  },
  {
    name: 'Shopping & Impulse',
    type: 'EXPENSE',
    spent: 3800,
    budget: 3000,
    badge: 'Over Budget • ₹800 over',
    tone: 'danger',
    sub: '1 Regret-tagged entry spotted this week',
  },
];

const PRODUCT_FEATURES = [
  {
    icon: 'flash-outline',
    tone: 'success',
    title: 'Android Auto-SMS & Dedup Guard',
    desc: 'Reads bank/UPI SMS alerts on Android, normalizes merchants, ignores failed/reversed txns, and prevents duplicate entries within minutes.',
  },
  {
    icon: 'speedometer-outline',
    tone: 'primary',
    title: 'Daily Safe-to-Spend & Health 0–100',
    desc: 'Replaces static spreadsheets with one daily guilt-free spending allowance and a live Financial Health Score based on pace & savings.',
  },
  {
    icon: 'pricetags-outline',
    tone: 'indigo',
    title: 'Smart Envelopes & Sub-Categories',
    desc: 'Manage custom Expense & Investment budgets, auto-mapped merchant rules, payment channels (UPI, Card, Cash, NetBanking), and split costs.',
  },
  {
    icon: 'repeat-outline',
    tone: 'warning',
    title: 'Recurring Bills, EMIs & SIP Rules',
    desc: 'Automate monthly rent, Netflix/Spotify, and Mutual Fund SIPs with Auto-Log schedules, one-tap Log Now, Pause, and renewal alerts.',
  },
  {
    icon: 'document-text-outline',
    tone: 'primary',
    title: 'Live Analytics, PDF & Clean Excel',
    desc: 'Preview full analytics inside the app before exporting clean single-sheet Excel (.xlsx) and multi-chart PDF financial reports.',
  },
  {
    icon: 'cloud-done-outline',
    tone: 'success',
    title: 'Real-Time Sync Across Every Screen',
    desc: 'Responsive across Phone, Tablet, and Desktop Web—sign in with Google or Email and pick up seamlessly on any device.',
  },
];

const FALLBACK_PLANS = [
  {
    code: 'FREE',
    name: 'Finley Starter',
    tagline: 'Essential budgeting & manual tracking',
    priceInr: 0,
    billingCycle: 'FREE',
    recommended: false,
    features: [
      'Live Safe-to-Spend & Health Score dashboard',
      'Up to 15 categories & 5 recurring bill/SIP trackers',
      'Current-month Analytics + PDF & Excel report export',
      'Real-time cloud sync across Android & Web',
    ],
  },
  {
    code: 'PRO_MONTHLY',
    name: 'Finley Pro — 1 Month',
    tagline: 'Flexible monthly automation & exports',
    priceInr: 149,
    billingCycle: 'MONTHLY',
    durationDays: 30,
    recommended: false,
    features: [
      'Unlimited custom categories & sub-categories',
      'Unlimited recurring bills & auto-log reminders',
      'Automated bank SMS capture & deduplication',
      'Full MoM, merchant & projected spend insights',
    ],
  },
  {
    code: 'PRO_QUARTERLY',
    name: 'Finley Pro — 3 Months',
    tagline: 'Save 11% with quarterly billing',
    priceInr: 399,
    billingCycle: 'QUARTERLY',
    durationDays: 90,
    recommended: false,
    features: [
      'Everything in Pro Monthly for 3 months',
      'Save ₹48 vs 3 monthly renewals',
      'Multi-quarter PDF & Excel export analytics',
      'Priority SMS parsing rules & insights',
    ],
  },
  {
    code: 'PRO_HALF_YEARLY',
    name: 'Finley Pro — 6 Months',
    tagline: 'Save 22% with 6-month plan',
    priceInr: 699,
    billingCycle: 'HALF_YEARLY',
    durationDays: 180,
    recommended: false,
    features: [
      'Everything in Pro for 6 full months',
      'Save ₹195 vs monthly billing',
      'Full PDF & Excel comparison exports',
      'Unlimited categories, tags & SIP tracking',
    ],
  },
  {
    code: 'PRO_YEARLY',
    name: 'Finley Pro — 12 Months',
    tagline: 'Best value — save 33% every year',
    priceInr: 1199,
    billingCycle: 'YEARLY',
    durationDays: 365,
    recommended: true,
    features: [
      'Everything in Pro for a full year',
      'Save ₹589 (33% OFF) vs monthly billing',
      '12 months priority bank SMS rules',
      'Multi-year YoY wealth & tax exports',
    ],
  },
];

const ONBOARDING_STEPS = [
  {
    step: '01',
    icon: 'person-add-outline',
    title: 'Sign In Once Everywhere',
    desc: 'Continue with Google or Email to sync your budgets, categories, and entries live across Android, Tablet, and Web.',
  },
  {
    step: '02',
    icon: 'speedometer-outline',
    title: '10-Second Salary & Envelope Setup',
    desc: 'Set your monthly income and spending limits once. Finley instantly computes your daily Safe-to-Spend and Health Score.',
  },
  {
    step: '03',
    icon: 'flash-outline',
    title: 'Capture, Track & Export Reports',
    desc: 'Capture bank SMS automatically on Android, log cash/UPI in 2 taps on Web, and download clean PDF or Excel reports.',
  },
];

const APPLE_DOCK_ITEMS = [
  { id: 'hero', label: 'Safe-to-Spend', icon: 'speedometer-outline', tint: '#103A30', bg: '#DCFCE7', action: 'slide', slideIdx: 0 },
  { id: 'sms', label: 'Auto SMS', icon: 'chatbubble-ellipses-outline', tint: '#0369A1', bg: '#E0F2FE', action: 'slide', slideIdx: 1 },
  { id: 'pace', label: 'Spend Pace', icon: 'trending-up-outline', tint: '#7C3AED', bg: '#EDE9FE', action: 'slide', slideIdx: 2 },
  { id: 'envelopes', label: 'Envelopes', icon: 'wallet-outline', tint: '#B45309', bg: '#FEF3C7', action: 'slide', slideIdx: 3 },
  { id: 'reports', label: 'PDF & Excel', icon: 'document-text-outline', tint: '#BE185D', bg: '#FCE7F3', action: 'slide', slideIdx: 4 },
  { id: 'sandbox', label: 'Live Engine', icon: 'calculator-outline', tint: '#047857', bg: '#D1FAE5', action: 'sandbox' },
  { id: 'qr', label: 'Scan & Use', icon: 'qr-code-outline', tint: '#1D4ED8', bg: '#DBEAFE', action: 'downloads' },
  { id: 'pro', label: 'Finley Pro', icon: 'diamond-outline', tint: '#6D28D9', bg: '#F3E8FF', action: 'plans' },
];

const LATEST_SHELF_CARDS = [
  {
    id: 'sms-card',
    eyebrow: 'NEW • ANDROID + WEB',
    title: 'Auto SMS Dedup Guard',
    subtitle: 'HDFC, ICICI, SBI & Axis UPI parsed automatically.',
    priceLine: 'Included on Android • Zero double count',
    bg: '#FCE7F3',
    accent: '#9D174D',
    icon: 'chatbubble-ellipses',
    metricTag: '₹348 • Swiggy (Food)',
    subMetric: 'Auto-Categorized & Deduplicated',
    slideIdx: 1,
    action: 'slide',
  },
  {
    id: 'safe-card',
    eyebrow: 'LIVE • DAILY CLARITY',
    title: 'Safe-to-Spend Engine',
    subtitle: 'Your guilt-free daily allowance updated every spend.',
    priceLine: 'Free Starter • Real-time across devices',
    bg: '#E0F2FE',
    accent: '#075985',
    icon: 'speedometer',
    metricTag: '₹1,420 / day',
    subMetric: 'Health Score 84 • Thriving',
    slideIdx: 0,
    action: 'sandbox',
  },
  {
    id: 'reports-card',
    eyebrow: 'PRO ANALYTICS',
    title: 'Charts, PDF & Clean Excel',
    subtitle: 'Interactive pie charts & single-sheet .xlsx reports.',
    priceLine: 'Finley Pro • ₹1,199.00/year',
    bg: '#EDE9FE',
    accent: '#5B21B6',
    icon: 'pie-chart',
    metricTag: 'YoY & Monthly Exports',
    subMetric: 'Preview in-app before downloading',
    slideIdx: 4,
    action: 'slide',
  },
  {
    id: 'qr-card',
    eyebrow: 'SCAN • DOWNLOAD • USE',
    title: 'Scan QR & Start Using',
    subtitle: 'Point any phone camera to download & launch Finley.',
    priceLine: 'Android APK v1.0.5 • iOS Web • Desktop',
    bg: '#DCFCE7',
    accent: '#065F46',
    icon: 'qr-code',
    metricTag: 'Scan Once, Any Device',
    subMetric: 'Auto-installs Android APK or opens Web',
    slideIdx: 0,
    action: 'downloads',
  },
  {
    id: 'sip-card',
    eyebrow: 'WEALTH • AUTOMATION',
    title: 'SIPs & Recurring Bills',
    subtitle: 'Track EMIs, Mutual Funds & Netflix with one tap.',
    priceLine: 'Unlimited rules in Pro • Auto-Log',
    bg: '#FEF3C7',
    accent: '#92400E',
    icon: 'repeat',
    metricTag: 'Equity SIP • +₹18,500',
    subMetric: 'Extra Invested badge in green',
    slideIdx: 3,
    action: 'slide',
  },
];

function AppleHoverTile({ onPress, style, children }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const animateScale = (toValue) => {
    Animated.spring(scaleAnim, {
      toValue,
      useNativeDriver: false,
      friction: 8,
      tension: 120,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => animateScale(1.03)}
      onHoverOut={() => animateScale(1)}
      onPressIn={() => animateScale(0.98)}
      onPressOut={() => animateScale(1)}
      style={webCursor}
    >
      <Animated.View style={[style, { transform: [{ scale: scaleAnim }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

const FAQS = [
  {
    q: 'How does automatic bank SMS capture work if I install the APK outside Play Store?',
    a: 'On Android 13+, Android restricts READ_SMS for sideloaded APKs until allowed once: tap App Info → ⋮ (top right) → "Allow restricted settings" → Permissions → SMS → Allow. Or use Finley with ZERO SMS permissions via "Read Copied SMS" or Share-to-Finley!',
  },
  {
    q: 'Do I lose data if I switch between Android, Tablet, and Web?',
    a: 'Never. Everything syncs continuously to your encrypted cloud workspace using your Google or Email sign-in, including your timezone-aware transaction timestamps and recurring schedules.',
  },
  {
    q: 'How is Safe-to-Spend Today different from a normal expense list?',
    a: 'Instead of only showing past receipts, Finley subtracts your planned bills, targets, and current spending pace from monthly income and divides by the remaining days in the month so you know today’s exact safe daily limit.',
  },
  {
    q: 'Why does /download/android always give me the newest APK without updating links?',
    a: 'Finley maintains version history on the backend and streams the newest active APK directly through its branded /download/android endpoint, keeping QR codes and download buttons always up to date.',
  },
];

function resolveFallbackAlias(platform) {
  return buildApiUrl(ENDPOINTS.APP.DOWNLOAD(platform));
}

function getCurrentWebOrigin() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return resolveFallbackAlias('web');
}

function formatTimeShort(dateObj) {
  if (!dateObj) return 'just now';
  try {
    return dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'just now';
  }
}

function formatInrCompact(val) {
  const num = Math.round(Number(val) || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

export function WebDownloadHubCard({
  theme,
  onScrollToAuth,
  showVersionHistory = false,
}) {
  const [releaseCatalog, setReleaseCatalog] = useState(null);
  const [refreshingReleases, setRefreshingReleases] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const { isDesktop, isWide, width } = useResponsive();
  const isTwoCol = width >= 900;

  const fetchReleases = useCallback(async (silent = false) => {
    if (!silent) setRefreshingReleases(true);
    try {
      const data = await api.getAppReleases();
      if (data?.platforms) {
        setReleaseCatalog(data);
        setLastSyncedAt(new Date());
      }
    } catch {
      setLastSyncedAt((prev) => prev || new Date());
    } finally {
      setRefreshingReleases(false);
    }
  }, []);

  useEffect(() => {
    fetchReleases(false);
    const timer = setInterval(() => {
      fetchReleases(true);
    }, FIVE_MINUTES_MS);
    return () => clearInterval(timer);
  }, [fetchReleases]);

  const platforms = useMemo(() => {
    const p = releaseCatalog?.platforms || {};
    const webCurrentOrigin = getCurrentWebOrigin();
    const androidEntry = p.android || {};
    const iosEntry = p.ios || {};
    const webEntry = p.web || {};

    return {
      android: {
        latestVersion: androidEntry.latestVersion || ENV_CONFIG.appVersion || '1.0.7',
        available: androidEntry.available !== false,
        downloadUrl:
          androidEntry.available === false
            ? ''
            : androidEntry.downloadUrl || resolveFallbackAlias('android'),
        aliasPath: androidEntry.downloadAliasPath || '/download/android',
        releaseNotes:
          androidEntry.releaseNotes ||
          'Automatic bank & UPI SMS expense capture, Safe-to-Spend hero card, and in-app updates.',
        versions: Array.isArray(androidEntry.versions) ? androidEntry.versions : [],
      },
      ios: {
        latestVersion: iosEntry.latestVersion || ENV_CONFIG.appVersion || '1.0.7',
        available: Boolean(iosEntry.available),
        downloadUrl: iosEntry.available
          ? iosEntry.downloadUrl || resolveFallbackAlias('ios')
          : webCurrentOrigin,
        aliasPath: iosEntry.downloadAliasPath || '/download/ios',
        releaseNotes: iosEntry.available
          ? iosEntry.releaseNotes || 'Available for iPhone and iPad.'
          : 'App Store build coming soon. Scan on iPhone to open Safari Web App & Add to Home Screen.',
        versions: Array.isArray(iosEntry.versions) ? iosEntry.versions : [],
      },
      web: {
        latestVersion: 'Live',
        alwaysLatest: true,
        downloadUrl: webCurrentOrigin || webEntry.downloadUrl || resolveFallbackAlias('web'),
        aliasPath: '/download/web',
        releaseNotes:
          webEntry.releaseNotes ||
          'Always runs the latest release automatically across Desktop, Tablet, and Mobile browsers.',
      },
    };
  }, [releaseCatalog]);

  function openDownloadUrl(url) {
    const target = String(url || '').trim();
    if (!target) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    Linking.openURL(target).catch(() => {});
  }

  const universalQrUrl =
    releaseCatalog?.universalUrl || resolveFallbackAlias('auto');

  return (
    <View
      style={[
        {
          width: '100%',
          backgroundColor: '#FFFFFF',
          borderRadius: 26,
          padding: isWide ? 32 : 20,
          gap: 20,
          alignItems: 'center',
        },
        theme.shadow,
      ]}
    >
      <View style={{ width: '100%', flexDirection: isTwoCol ? 'row' : 'column', alignItems: isTwoCol ? 'center' : 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#D8F5E6', marginBottom: 8 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#103A30', letterSpacing: 0.5 }}>
              SCAN, DOWNLOAD &amp; USE
            </Text>
          </View>
          <Text style={{ fontSize: isWide ? 26 : 21, fontWeight: '700', color: '#1D1D1F', letterSpacing: -0.4 }}>
            <Text style={{ color: '#1D1D1F' }}>One QR code. </Text>
            <Text style={{ color: '#6E6E73' }}>Every device ready in seconds.</Text>
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 99,
              backgroundColor: '#F5F5F7',
            }}
          >
            <Ionicons name="sync-outline" size={13} color="#103A30" />
            <Text style={{ fontSize: 11, fontWeight: '600', color: '#6E6E73' }}>
              Synced • {formatTimeShort(lastSyncedAt)}
            </Text>
          </View>
          <Pressable
            onPress={() => fetchReleases(false)}
            style={[
              {
                width: 32,
                height: 32,
                borderRadius: 99,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#F5F5F7',
                opacity: refreshingReleases ? 0.55 : 1,
              },
              webCursor,
            ]}
            accessibilityLabel="Refresh release status"
          >
            <Ionicons name="refresh" size={15} color="#103A30" />
          </Pressable>
        </View>
      </View>

      {/* Clean Single Focused QR Block */}
      <View
        style={{
          width: '100%',
          maxWidth: 660,
          backgroundColor: '#F5F5F7',
          borderRadius: 24,
          padding: isWide ? 30 : 20,
          alignItems: 'center',
          gap: 14,
        }}
      >
        <View style={[styles.qrFrame, { padding: 16, borderRadius: 20, borderColor: '#E5E5EA' }]}>
          <QrCodeSvg value={universalQrUrl} size={172} />
        </View>
        <Text style={{ fontSize: 16.5, fontWeight: '700', color: '#1D1D1F', textAlign: 'center' }}>
          Point your phone camera to download &amp; launch
        </Text>
        <Text
          style={{
            fontSize: 12.5,
            color: '#6E6E73',
            textAlign: 'center',
            lineHeight: 19,
            maxWidth: 560,
          }}
        >
          Android v{platforms.android.latestVersion} APK • iPhone Safari App • Live Web Workspace
        </Text>

        {/* 3 Single-Row Direct Action Pills */}
        <View
          style={{
            flexDirection: isWide ? 'row' : 'column',
            flexWrap: 'nowrap',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 10,
            marginTop: 4,
            width: isWide ? 'auto' : '100%',
          }}
        >
          <Pressable
            onPress={() => openDownloadUrl(platforms.android.downloadUrl)}
            disabled={!platforms.android.available}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: '#103A30',
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 99,
                opacity: platforms.android.available ? 1 : 0.55,
              },
              webCursor,
            ]}
          >
            <Ionicons name="logo-android" size={15} color="#FFFFFF" />
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' }}>
              {platforms.android.available
                ? `Android APK (v${platforms.android.latestVersion})`
                : 'Android APK not available'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => openDownloadUrl(platforms.ios.downloadUrl)}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#D2D2D7',
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 99,
              },
              webCursor,
            ]}
          >
            <Ionicons name="logo-apple" size={15} color="#1D1D1F" />
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#1D1D1F' }}>iPhone Web App</Text>
          </Pressable>

          <Pressable
            onPress={() => openDownloadUrl('https://github.com/sav98aman/finley-releases/releases/download/newest/Finley.zip')}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#D2D2D7',
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 99,
              },
              webCursor,
            ]}
          >
            <Ionicons name="download-outline" size={15} color="#1D1D1F" />
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#1D1D1F' }}>
              {`iOS Simulator (.zip)`}
            </Text>
          </Pressable>

          <Pressable
            onPress={onScrollToAuth}
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#D2D2D7',
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 99,
              },
              webCursor,
            ]}
          >
            <Ionicons name="globe-outline" size={15} color="#1D1D1F" />
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#1D1D1F' }}>Open Web App</Text>
          </Pressable>
        </View>
        <Text style={{ fontSize: 11, color: '#86868B', textAlign: 'center', marginTop: 2 }}>
          iOS Simulator (.zip) is for Mac Xcode Simulator only. Real iPhones use iPhone Web App (Safari → Add to Home Screen) until App Store / TestFlight launches.
        </Text>
      </View>

      {showVersionHistory && platforms.android.versions.length > 0 ? (
        <View style={{ width: '100%', marginTop: 4, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#E5E5EA', gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D1D1F' }}>
            Android Release History
          </Text>
          {platforms.android.versions.map((ver) => (
            <View
              key={ver.version}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: 12,
                borderRadius: 14,
                backgroundColor: '#F5F5F7',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#1D1D1F' }}>
                  Finley Android v{ver.version}
                </Text>
                {ver.releaseNotes ? (
                  <Text style={{ fontSize: 11.5, color: '#6E6E73', marginTop: 2 }}>{ver.releaseNotes}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => openDownloadUrl(ver.downloadUrl)}
                style={[
                  { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D2D2D7' },
                  webCursor,
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#103A30' }}>Download v{ver.version}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function WebPlansSection({ theme, onGetStarted, onOpenLegal }) {
  const [livePlans, setLivePlans] = useState([]);
  const [billingFocus, setBillingFocus] = useState('ALL'); // 'ALL' | 'DISCOUNTED' | 'MONTHLY'
  const [selectedProCode, setSelectedProCode] = useState('PRO_YEARLY');
  const { isDesktop, isWide } = useResponsive();

  useEffect(() => {
    let active = true;
    api
      .getPlans()
      .then((res) => {
        if (active && Array.isArray(res?.plans) && res.plans.length) {
          setLivePlans(res.plans);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const allSourcePlans = useMemo(() => {
    const cleanLive = livePlans.filter((p) => p && p.code && p.code !== 'FAMILY_YEARLY' && p.active !== false);
    if (cleanLive.length > 0) {
      return cleanLive;
    }
    return FALLBACK_PLANS.filter((p) => p.code !== 'FAMILY_YEARLY');
  }, [livePlans]);

  const displayedPlans = useMemo(() => {
    if (billingFocus === 'DISCOUNTED') {
      return allSourcePlans.filter((p) => p.code !== 'FREE' && Number(p.durationDays || 0) > 45);
    }
    if (billingFocus === 'MONTHLY') {
      return allSourcePlans.filter((p) => p.code === 'FREE' || Number(p.durationDays || 0) <= 45);
    }
    return allSourcePlans;
  }, [allSourcePlans, billingFocus]);

  const monthlyPlanPrice = useMemo(() => {
    const m = allSourcePlans.find((p) => p.code === 'PRO_MONTHLY' || (p.billingCycle === 'MONTHLY' && Number(p.durationDays || 30) <= 35));
    return Number(m?.priceInr || 149);
  }, [allSourcePlans]);

  const yearlyPlanPrice = useMemo(() => {
    const y = allSourcePlans.find((p) => p.code === 'PRO_YEARLY' || p.billingCycle === 'YEARLY');
    return Number(y?.priceInr || 1199);
  }, [allSourcePlans]);

  const yearlyFullCost = monthlyPlanPrice * 12;
  const yearlySavings = Math.max(0, yearlyFullCost - yearlyPlanPrice);
  const yearlySavingsPct = yearlyFullCost > 0 ? Math.round((yearlySavings / yearlyFullCost) * 100) : 33;

  const getCycleMeta = (plan) => {
    const days = Number(plan.durationDays || 0);
    const months =
      Number(plan.monthsCount) > 0
        ? Number(plan.monthsCount)
        : plan.billingCycle === 'YEARLY' || days >= 360
          ? 12
          : plan.billingCycle === 'HALF_YEARLY' || (days >= 175 && days <= 190)
            ? 6
            : plan.billingCycle === 'QUARTERLY' || (days >= 85 && days <= 95)
              ? 3
              : days > 0
                ? Math.max(1, Math.round(days / 30))
                : 0;
    const label = months === 0 ? 'Forever Free' : months === 1 ? '1 Month' : `${months} Months`;
    const price = Number(plan.priceInr || 0);
    const baseCatalogPrice = Number(plan.basePriceInr ?? price);
    const promoValid = Boolean(plan.offerValid && Number(plan.discountPercent || 0) > 0);
    const monthlyRefTotal =
      Number(plan.monthlyReferenceTotalInr) > 0
        ? Number(plan.monthlyReferenceTotalInr)
        : months > 1
          ? monthlyPlanPrice * months
          : 0;
    const compareAnchor = Math.max(monthlyRefTotal, promoValid ? baseCatalogPrice : 0);
    const saved =
      months > 1 && Number(plan.savingsVsMonthlyInr) > 0
        ? Number(plan.savingsVsMonthlyInr)
        : compareAnchor > price
          ? compareAnchor - price
          : 0;
    const savePct =
      months > 1 && Number(plan.savingsVsMonthlyPct) > 0
        ? Number(plan.savingsVsMonthlyPct)
        : compareAnchor > 0 && saved > 0
          ? Math.round((saved / compareAnchor) * 100)
          : promoValid
            ? Number(plan.discountPercent || 0)
            : 0;
    const perMonth =
      Number(plan.effectiveMonthlyInr) > 0
        ? Math.round(Number(plan.effectiveMonthlyInr))
        : months > 0 && price > 0
          ? Math.round(price / months)
          : 0;
    return { months, label, baseTotal: compareAnchor, baseCatalogPrice, promoValid, saved, savePct, perMonth };
  };

    return (
    <View
      style={[
        {
          width: '100%',
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
          borderRadius: 26,
          padding: isWide ? 32 : 18,
          gap: 20,
        },
        theme.shadow,
      ]}
    >
      <View
        style={{
          flexDirection: isDesktop ? 'row' : 'column',
          justifyContent: 'space-between',
          alignItems: isDesktop ? 'flex-end' : 'flex-start',
          gap: 14,
        }}
      >
        <View style={{ flex: 1 }}>
          <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#D8F5E6', marginBottom: 8 }}>
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#103A30', letterSpacing: 0.5 }}>
              FLEXIBLE PRO PLANS • 1M • 3M • 6M • 12M
            </Text>
          </View>
          <Text style={{ fontSize: isWide ? 28 : 22, fontWeight: '700', color: '#1D1D1F', letterSpacing: -0.5 }}>
            <Text style={{ color: '#1D1D1F' }}>Choose your plan. </Text>
            <Text style={{ color: '#6E6E73' }}>Save up to {yearlySavingsPct}% on 12 Months.</Text>
          </Text>
        </View>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: isDesktop ? 'flex-start' : 'space-between',
            backgroundColor: '#F5F5F7',
            borderRadius: isWide ? 99 : 16,
            padding: 4,
            alignSelf: isDesktop ? 'auto' : 'stretch',
            gap: 4,
          }}
        >
          {[
            { key: 'ALL', label: 'All Durations' },
            { key: 'DISCOUNTED', label: '3M • 6M • 12M Deals' },
            { key: 'MONTHLY', label: 'Free & 1 Month' },
          ].map((opt) => {
            const active = billingFocus === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setBillingFocus(opt.key)}
                style={[
                  {
                    paddingHorizontal: isWide ? 13 : 10,
                    paddingVertical: 7,
                    borderRadius: 99,
                    backgroundColor: active ? '#1D1D1F' : 'transparent',
                    alignItems: 'center',
                  },
                  webCursor,
                ]}
              >
                <Text style={{ fontSize: isWide ? 12 : 11, fontWeight: '600', color: active ? '#FFFFFF' : '#6E6E73' }}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Interactive Plan Layout (Zero Overflow on All Screens) */}
      {(() => {
        const starterPlan = allSourcePlans.find((p) => p.code === 'FREE' || Number(p.priceInr || 0) <= 0);
        const proPlans = allSourcePlans.filter((p) => p.code !== 'FREE' && Number(p.priceInr || 0) > 0);
        const activeProPlan =
          proPlans.find((p) => p.code === selectedProCode) ||
          proPlans.find((p) => p.recommended) ||
          proPlans[proPlans.length - 1];

        if (billingFocus === 'ALL' && starterPlan && activeProPlan) {
          const activeMeta = getCycleMeta(activeProPlan);
          const activePrice = Number(activeProPlan.priceInr || 0);
          return (
            <View style={{ flexDirection: isDesktop ? 'row' : 'column', alignItems: 'stretch', gap: 16, width: '100%' }}>
              {/* Left Baseline Card: Finley Starter */}
              <View
                style={{
                  flex: isDesktop ? 0.88 : undefined,
                  width: isDesktop ? undefined : '100%',
                  backgroundColor: '#F5F5F7',
                  borderRadius: 22,
                  borderWidth: 1,
                  borderColor: '#E5E5EA',
                  padding: isWide ? 24 : 18,
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#6E6E73', letterSpacing: 0.5 }}>
                    FOREVER FREE
                  </Text>
                  <Text style={{ fontSize: 21, fontWeight: '700', color: '#1D1D1F' }}>{starterPlan.name}</Text>
                  <Text style={{ fontSize: 12.5, color: '#6E6E73', lineHeight: 18 }}>{starterPlan.tagline}</Text>

                  <View style={{ marginTop: 10 }}>
                    <Text style={{ fontSize: 32, fontWeight: '700', color: '#1D1D1F' }}>Free</Text>
                    <Text style={{ fontSize: 11.5, color: '#86868B', marginTop: 2 }}>
                      ₹0 forever • No card or UPI mandate required
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 9 }}>
                  {(starterPlan.features || []).slice(0, 4).map((f) => (
                    <View key={f} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                      <Ionicons name="checkmark-circle" size={16} color="#047857" style={{ marginTop: 1 }} />
                      <Text style={{ fontSize: 12.5, color: '#1D1D1F', flex: 1, lineHeight: 18 }}>{f}</Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  onPress={onGetStarted}
                  style={[
                    {
                      backgroundColor: '#1D1D1F',
                      paddingVertical: 12,
                      paddingHorizontal: 18,
                      borderRadius: 99,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>Start Free Account</Text>
                </Pressable>
              </View>

              {/* Right Interactive Configurator Card: Finley Pro (Switch 1M / 3M / 6M / 12M live) */}
              <View
                style={{
                  flex: isDesktop ? 1.35 : undefined,
                  width: isDesktop ? undefined : '100%',
                  overflow: 'hidden',
                  backgroundColor: '#F2F9F6',
                  borderRadius: 22,
                  borderWidth: 1.5,
                  borderColor: '#103A30',
                  padding: isWide ? 24 : 16,
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                {/* Interactive 4-Duration Selector Pills */}
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#103A30', letterSpacing: 0.5 }}>
                      CONFIGURE PRO DURATION • {activeMeta.label.toUpperCase()}
                    </Text>
                    {activeMeta.promoValid ? (
                      <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#047857' }}>
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' }}>
                          {activeProPlan.offerLabel ? `${activeProPlan.offerLabel} • ` : ''}
                          {activeProPlan.discountPercent}% OFFER ACTIVE
                        </Text>
                      </View>
                    ) : activeMeta.savePct > 0 ? (
                      <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#103A30' }}>
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' }}>
                          SAVE {activeMeta.savePct}% VS MONTHLY{activeProPlan.recommended ? ' • CHEAPEST /MO' : ''}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: '#E5E7EB' }}>
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#374151' }}>STANDARD MONTHLY RATE</Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    {proPlans.map((p) => {
                      const pm = getCycleMeta(p);
                      const isSel = p.code === activeProPlan.code;
                      return (
                        <Pressable
                          key={p.code}
                          onPress={() => setSelectedProCode(p.code)}
                          style={[
                            {
                              flex: isWide ? 1 : undefined,
                              width: isWide ? undefined : '48%',
                              minWidth: isWide ? 105 : 0,
                              backgroundColor: isSel ? '#103A30' : '#FFFFFF',
                              borderWidth: 1,
                              borderColor: isSel ? '#103A30' : '#D2D2D7',
                              borderRadius: 14,
                              paddingVertical: 10,
                              paddingHorizontal: 8,
                              alignItems: 'center',
                              gap: 2,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: isSel ? '#FFFFFF' : '#1D1D1F' }}>
                            {pm.label}
                          </Text>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: isSel ? '#FFFFFF' : '#1D1D1F' }}>
                            ₹{Number(p.priceInr || 0).toLocaleString('en-IN')}
                          </Text>
                          <Text style={{ fontSize: 10, fontWeight: '600', color: isSel ? '#A1F0C8' : pm.savePct > 0 ? '#047857' : '#6E6E73' }}>
                            {pm.perMonth > 0 ? `~₹${pm.perMonth}/mo` : ''}
                            {pm.savePct > 0 ? ` (-${pm.savePct}%)` : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Live Price + Perks Details */}
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: isWide ? 'row' : 'column', justifyContent: 'space-between', alignItems: isWide ? 'flex-end' : 'flex-start', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 21, fontWeight: '700', color: '#1D1D1F' }}>{activeProPlan.name}</Text>
                      <Text style={{ fontSize: 12.5, color: '#6E6E73', marginTop: 2 }}>
                        {activeProPlan.description || activeProPlan.tagline}
                      </Text>
                    </View>
                    <View style={{ alignItems: isWide ? 'flex-end' : 'flex-start' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                        {activeMeta.baseTotal > activePrice ? (
                          <Text style={{ fontSize: 15, fontWeight: '500', color: '#86868B', textDecorationLine: 'line-through' }}>
                            ₹{activeMeta.baseTotal.toLocaleString('en-IN')}
                          </Text>
                        ) : null}
                        <Text style={{ fontSize: 32, fontWeight: '700', color: '#1D1D1F' }}>
                          ₹{activePrice.toLocaleString('en-IN')}
                          <Text style={{ fontSize: 13, fontWeight: '500', color: '#6E6E73' }}>
                            {' '}
                            / {activeMeta.months === 1 ? 'mo' : `${activeMeta.months} mos`}
                          </Text>
                        </Text>
                      </View>
                      {activeMeta.saved > 0 ? (
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#047857' }}>
                          Only ~₹{activeMeta.perMonth}/mo • {activeMeta.savePct}% cheaper (Save ₹{activeMeta.saved.toLocaleString('en-IN')})
                        </Text>
                      ) : (
                        <Text style={{ fontSize: 12, fontWeight: '500', color: '#6E6E73' }}>
                          ₹{activeMeta.perMonth || activePrice}/mo • Upgrade to 12M for ~₹{Math.round(yearlyPlanPrice / 12)}/mo (-{yearlySavingsPct}%)
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {(activeProPlan.features || []).slice(0, 4).map((f) => (
                      <View key={f} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7, width: isWide ? '48%' : '100%' }}>
                        <Ionicons name="checkmark-circle" size={16} color="#103A30" style={{ marginTop: 1 }} />
                        <Text style={{ fontSize: 12.5, color: '#1D1D1F', flex: 1, lineHeight: 18 }}>{f}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Interactive Monthly Rate & Daily Cost Comparison Bars (tap any row to switch plan live) */}
                  <View
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: '#DCE5DD',
                      padding: 12,
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#103A30', letterSpacing: 0.4 }}>
                        INTERACTIVE COST COMPARISON (TAP TO COMPARE)
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#047857' }}>
                        Only ~₹{(activePrice / Math.max(1, activeMeta.months * 30)).toFixed(1)}/day
                      </Text>
                    </View>
                    {proPlans.map((p) => {
                      const pm = getCycleMeta(p);
                      const isSel = p.code === activeProPlan.code;
                      const maxMonthly = Math.max(1, monthlyPlanPrice);
                      const ratioPct = Math.max(28, Math.min(100, Math.round((pm.perMonth / maxMonthly) * 100)));
                      return (
                        <Pressable
                          key={`bar-${p.code}`}
                          onPress={() => setSelectedProCode(p.code)}
                          style={[
                            {
                              gap: 4,
                              paddingVertical: 5,
                              paddingHorizontal: 8,
                              borderRadius: 10,
                              backgroundColor: isSel ? '#F2F9F6' : 'transparent',
                            },
                            webCursor,
                          ]}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text style={{ fontSize: 11.5, fontWeight: isSel ? '800' : '600', color: '#1D1D1F' }}>
                              {pm.label}
                              {pm.savePct > 0 ? ` (-${pm.savePct}%)` : ''}
                            </Text>
                            <Text style={{ fontSize: 11.5, fontWeight: isSel ? '800' : '600', color: isSel ? '#103A30' : '#455950' }}>
                              ~₹{pm.perMonth}/mo
                            </Text>
                          </View>
                          <View style={{ height: 6, borderRadius: 99, backgroundColor: '#EDF3F0', overflow: 'hidden' }}>
                            <View
                              style={{
                                width: `${ratioPct}%`,
                                height: '100%',
                                borderRadius: 99,
                                backgroundColor: isSel ? '#103A30' : pm.savePct > 0 ? '#185244' : '#9CA3AF',
                              }}
                            />
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  onPress={onGetStarted}
                  style={[
                    {
                      backgroundColor: '#103A30',
                      paddingVertical: 12,
                      paddingHorizontal: 18,
                      borderRadius: 99,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>
                    Choose {activeMeta.label} — ₹{activePrice.toLocaleString('en-IN')}
                  </Text>
                </Pressable>
              </View>
            </View>
          );
        }

        const isSymRowDesktop = isDesktop && displayedPlans.length <= 3;
        return (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: isSymRowDesktop ? 'nowrap' : 'wrap',
              justifyContent: 'center',
              alignItems: 'stretch',
              gap: 14,
              width: '100%',
            }}
          >
            {displayedPlans.map((plan) => {
              const isRec = Boolean(plan.recommended);
              const priceNum = Number(plan.priceInr || 0);
              const priceLabel = priceNum <= 0 ? 'Free' : `₹${priceNum.toLocaleString('en-IN')}`;
              const meta = getCycleMeta(plan);
              const cardFlexStyle = isSymRowDesktop
                ? {
                    flex: 1,
                    minWidth: 0,
                    maxWidth: displayedPlans.length === 2 ? 440 : 380,
                    padding: 20,
                  }
                : {
                    width: isWide ? '48.5%' : '100%',
                    minWidth: isWide ? 240 : '100%',
                    maxWidth: isWide ? 420 : undefined,
                    flexGrow: 1,
                    padding: 20,
                  };
              return (
                <AppleHoverTile
                  key={plan.code}
                  onPress={onGetStarted}
                  style={[
                    {
                      borderRadius: 22,
                      borderWidth: isRec ? 1.5 : 1,
                      borderColor: isRec ? '#103A30' : '#E5E5EA',
                      backgroundColor: isRec ? '#F2F9F6' : '#F5F5F7',
                      justifyContent: 'space-between',
                      gap: 14,
                    },
                    cardFlexStyle,
                  ]}
                >
                  <View style={{ gap: 6 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        minHeight: 24,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: isRec ? '#103A30' : '#6E6E73',
                          letterSpacing: 0.4,
                        }}
                        numberOfLines={1}
                      >
                        {meta.label.toUpperCase()}
                      </Text>
                      {meta.promoValid ? (
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 99,
                            backgroundColor: '#047857',
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#FFFFFF' }} numberOfLines={1}>
                            {plan.offerLabel ? `${plan.offerLabel} • -${plan.discountPercent}%` : `${plan.discountPercent}% OFF`}
                          </Text>
                        </View>
                      ) : meta.savePct > 0 ? (
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 99,
                            backgroundColor: isRec ? '#103A30' : '#DCFCE7',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: '700',
                              color: isRec ? '#FFFFFF' : '#047857',
                            }}
                            numberOfLines={1}
                          >
                            {isRec ? `SAVE ${meta.savePct}% • BEST VALUE` : `SAVE ${meta.savePct}%`}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={{ minHeight: 46, justifyContent: 'flex-start', gap: 3 }}>
                      <Text style={{ fontSize: 17, fontWeight: '700', color: '#1D1D1F' }} numberOfLines={1}>
                        {plan.name}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#6E6E73', lineHeight: 16 }} numberOfLines={2}>
                        {plan.description || plan.tagline}
                      </Text>
                    </View>

                    <View style={{ minHeight: 54, justifyContent: 'flex-start' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                        {meta.baseTotal > priceNum ? (
                          <Text
                            style={{
                              fontSize: 14.5,
                              fontWeight: '500',
                              color: '#86868B',
                              textDecorationLine: 'line-through',
                            }}
                          >
                            ₹{meta.baseTotal.toLocaleString('en-IN')}
                          </Text>
                        ) : null}
                        <Text style={{ fontSize: 27, fontWeight: '700', color: '#1D1D1F' }}>
                          {priceLabel}
                          {priceNum > 0 ? (
                            <Text style={{ fontSize: 12, fontWeight: '500', color: '#6E6E73' }}>
                              {' '}
                              / {meta.months === 1 ? 'mo' : `${meta.months} mos`}
                            </Text>
                          ) : null}
                        </Text>
                      </View>
                      {meta.saved > 0 ? (
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#047857', marginTop: 2 }} numberOfLines={1}>
                          ~₹{Math.round(priceNum / Math.max(1, meta.months))}/mo • Save ₹{meta.saved.toLocaleString('en-IN')}
                        </Text>
                      ) : (
                        <Text style={{ fontSize: 11.5, fontWeight: '500', color: '#86868B', marginTop: 2 }} numberOfLines={1}>
                          {priceNum <= 0 ? '₹0 forever • No card needed' : 'Flexible monthly billing'}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={{ gap: 7, flex: 1 }}>
                    {(plan.features || []).slice(0, 4).map((f) => (
                      <View key={f} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                        <Ionicons
                          name="checkmark-circle"
                          size={15}
                          color={isRec ? '#103A30' : '#047857'}
                          style={{ marginTop: 1 }}
                        />
                        <Text style={{ fontSize: 12, color: '#1D1D1F', flex: 1, lineHeight: 17 }}>{f}</Text>
                      </View>
                    ))}
                  </View>

                  <Pressable
                    onPress={onGetStarted}
                    style={[
                      {
                        backgroundColor: isRec ? '#103A30' : '#1D1D1F',
                        paddingVertical: 11,
                        paddingHorizontal: 14,
                        borderRadius: 99,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' }} numberOfLines={1}>
                      {priceNum <= 0 ? 'Start Free Account' : `Choose ${meta.label}`}
                    </Text>
                  </Pressable>
                </AppleHoverTile>
              );
            })}
          </View>
        );
      })()}

      <View
        style={{
          marginTop: 4,
          padding: 13,
          borderRadius: 14,
          backgroundColor: '#F5F5F7',
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text style={{ fontSize: 11.5, color: '#6E6E73', lineHeight: 17, flex: 1, minWidth: 240 }}>
          Plan prices and durations (1M, 3M, 6M, 12M) are managed live from the backend. Paid Pro subscriptions are non-refundable once activated (verified duplicate debits excepted).
        </Text>
        {onOpenLegal ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            <Pressable onPress={() => onOpenLegal('terms', 'billing')} style={webCursor}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#103A30' }}>
                Billing &amp; Terms ›
              </Text>
            </Pressable>
            <Pressable onPress={() => onOpenLegal('privacy')} style={webCursor}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#103A30' }}>
                Privacy Policy ›
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function WebLandingShowcase({
  theme,
  onScrollToAuth,
  onScrollToDownloads,
  onScrollToSandbox,
  onOpenLegal,
  onNavigate,
  downloadsLayoutRef,
  sandboxLayoutRef,
  plansLayoutRef,
}) {
  // Interactive Carousel state
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [tourHovered, setTourHovered] = useState(false);
  const [smsSampleId, setSmsSampleId] = useState('swiggy');
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const shelfScrollRef = useRef(null);
  const shelfXRef = useRef(0);
  const [activeDockId, setActiveDockId] = useState('hero');

  // Interactive Live Calculator state
  const [simIncome, setSimIncome] = useState(75000);
  const [simSpent, setSimSpent] = useState(28000);
  const [simInvested, setSimInvested] = useState(18000);
  const [simDaysLeft, setSimDaysLeft] = useState(15);
  const [displaySafeDaily, setDisplaySafeDaily] = useState(1933);
  const [displayHealthScore, setDisplayHealthScore] = useState(98);
  const tweenValuesRef = useRef({ safeDaily: 1933, healthScore: 98 });

  // Release & FAQ state
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const { isDesktop, isWide, width } = useResponsive();
  const isTwoCol = width >= 900;

  const animateToSlide = useCallback(
    (nextIdx, pauseAuto = false) => {
      const normalized = ((nextIdx % CAROUSEL_SLIDES.length) + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length;
      if (pauseAuto) setAutoPlay(false);
      fadeAnim.setValue(0.35);
      setSlideIdx(normalized);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: false,
      }).start();
    },
    [fadeAnim]
  );

  // Auto-advance carousel every 6.5 seconds while autoPlay is active and cursor is not inside tour
  useEffect(() => {
    if (!autoPlay || tourHovered) return undefined;
    const t = setInterval(() => {
      animateToSlide(slideIdx + 1, false);
    }, CAROUSEL_AUTO_MS);
    return () => clearInterval(t);
  }, [autoPlay, tourHovered, slideIdx, animateToSlide]);

  // Live Sandbox calculations
  const simMetrics = useMemo(() => {
    const surplus = simIncome - simSpent - simInvested;
    const safeDaily = Math.max(0, Math.round(surplus / Math.max(1, simDaysLeft)));
    const savingsRate = simIncome > 0 ? Math.round(((simIncome - simSpent) / simIncome) * 100) : 0;
    const investRate = simIncome > 0 ? Math.round((simInvested / simIncome) * 100) : 0;
    const spendPct = simIncome > 0 ? Math.round((simSpent / simIncome) * 100) : 0;
    const rawScore = 52 + savingsRate * 0.65 + (surplus >= 0 ? 14 : -22) - Math.max(0, spendPct - 65) * 0.6;
    const healthScore = Math.max(12, Math.min(98, Math.round(rawScore)));
    const healthLabel = healthScore >= 75 ? 'Thriving' : healthScore >= 50 ? 'Steady' : 'Needs care';
    const healthColor =
      healthScore >= 75 ? theme.heroPositive : healthScore >= 50 ? '#FBBF24' : theme.heroNegative;
    const eomForecast = Math.round((simSpent / Math.max(1, 30 - simDaysLeft)) * 30);
    return {
      surplus,
      safeDaily,
      savingsRate,
      investRate,
      spendPct,
      healthScore,
      healthLabel,
      healthColor,
      eomForecast,
    };
  }, [simIncome, simSpent, simInvested, simDaysLeft, theme]);

  // Smooth cubic-out counter & gauge ring tween whenever Sandbox targets change
  useEffect(() => {
    const targetSafe = simMetrics.safeDaily;
    const targetScore = simMetrics.healthScore;
    const startSafe = tweenValuesRef.current.safeDaily;
    const startScore = tweenValuesRef.current.healthScore;
    if (startSafe === targetSafe && startScore === targetScore) return undefined;

    if (typeof requestAnimationFrame !== 'function') {
      tweenValuesRef.current = { safeDaily: targetSafe, healthScore: targetScore };
      setDisplaySafeDaily(targetSafe);
      setDisplayHealthScore(targetScore);
      return undefined;
    }

    let rafId = null;
    const duration = 420;
    const startAt = Date.now();
    const tick = () => {
      const elapsed = Math.min(1, (Date.now() - startAt) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const curSafe = Math.round(startSafe + (targetSafe - startSafe) * eased);
      const curScore = Math.round(startScore + (targetScore - startScore) * eased);
      tweenValuesRef.current = { safeDaily: curSafe, healthScore: curScore };
      setDisplaySafeDaily(curSafe);
      setDisplayHealthScore(curScore);
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId != null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
    };
  }, [simMetrics.safeDaily, simMetrics.healthScore]);

  const activeSms = useMemo(
    () => SMS_TEST_SAMPLES.find((s) => s.id === smsSampleId) || SMS_TEST_SAMPLES[0],
    [smsSampleId]
  );

  const currentSlide = CAROUSEL_SLIDES[slideIdx];

  const handleDockOrShelfAction = (item) => {
    setActiveDockId(item.id);
    if (item.action === 'downloads') {
      onScrollToDownloads?.();
      return;
    }
    if (item.action === 'plans') {
      if (onNavigate) onNavigate('plans');
      else onScrollToAuth?.();
      return;
    }
    if (item.action === 'sandbox') {
      animateToSlide(0, true);
      onScrollToSandbox?.();
      return;
    }
    if (typeof item.slideIdx === 'number') {
      animateToSlide(item.slideIdx, true);
    }
  };

  const scrollShelfBy = (delta) => {
    const nextX = Math.max(0, shelfXRef.current + delta);
    shelfXRef.current = nextX;
    shelfScrollRef.current?.scrollTo?.({ x: nextX, animated: true });
  };

  return (
    <View style={{ width: '100%', gap: 22, marginTop: 10 }}>
      {/* 0A. APPLE-STYLE INTERACTIVE MODULE DOCK */}
      <ScrollView
        horizontal={!isWide}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          flexDirection: 'row',
          flexWrap: isWide ? 'wrap' : 'nowrap',
          gap: isWide ? 10 : 10,
          paddingVertical: 6,
          paddingHorizontal: 2,
          flexGrow: isWide ? 1 : 0,
          justifyContent: isWide ? 'center' : 'flex-start',
        }}
      >
        {APPLE_DOCK_ITEMS.map((item) => {
          const isSelected = activeDockId === item.id;
          return (
            <AppleHoverTile
              key={item.id}
              onPress={() => handleDockOrShelfAction(item)}
              style={[
                styles.dockItemCard,
                {
                  backgroundColor: isSelected ? '#FFFFFF' : '#F5F5F7',
                  borderColor: isSelected ? '#103A30' : '#E5E5EA',
                },
                isSelected && theme.shadow,
              ]}
            >
              <View style={[styles.dockIconWrap, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={24} color={item.tint} />
              </View>
              <Text style={{ fontSize: 12, fontWeight: '700', color: isSelected ? '#103A30' : '#1D1D1F' }} numberOfLines={1}>
                {item.label}
              </Text>
            </AppleHoverTile>
          );
        })}
      </ScrollView>

      {/* 0B. APPLE-STYLE "THE LATEST." COLORFUL INTERACTIVE SHELF */}
      <View style={{ width: '100%', gap: 12 }}>
        <View
          style={{
            flexDirection: isTwoCol ? 'row' : 'column',
            alignItems: isTwoCol ? 'flex-end' : 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <Text style={{ fontSize: isWide ? 28 : 22, fontWeight: '900', letterSpacing: -0.6 }}>
            <Text style={{ color: '#103A30' }}>The latest. </Text>
            <Text style={{ color: '#6E6E73' }}>
              Thoughtful tools and colourful clarity.
            </Text>
          </Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={() => scrollShelfBy(-320)}
              accessibilityLabel="Scroll showcase left"
              style={[
                styles.carouselArrowBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
                webCursor,
              ]}
            >
              <Ionicons name="chevron-back" size={16} color={theme.text} />
            </Pressable>
            <Pressable
              onPress={() => scrollShelfBy(320)}
              accessibilityLabel="Scroll showcase right"
              style={[
                styles.carouselArrowBtn,
                { backgroundColor: theme.surface, borderColor: theme.border },
                webCursor,
              ]}
            >
              <Ionicons name="chevron-forward" size={16} color={theme.text} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          ref={shelfScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onScroll={(e) => {
            shelfXRef.current = e.nativeEvent?.contentOffset?.x || 0;
          }}
          scrollEventThrottle={32}
          contentContainerStyle={{ gap: 16, paddingVertical: 8, paddingHorizontal: 2 }}
        >
          {LATEST_SHELF_CARDS.map((card) => (
            <AppleHoverTile
              key={card.id}
              onPress={() => handleDockOrShelfAction(card)}
              style={[
                styles.pastelShelfCard,
                { backgroundColor: card.bg },
                theme.shadow,
              ]}
            >
              <View style={{ gap: 6, minHeight: 112 }}>
                <Text style={{ fontSize: 10.5, fontWeight: '900', letterSpacing: 0.7, color: card.accent }}>
                  {card.eyebrow}
                </Text>
                <Text style={{ fontSize: 21, fontWeight: '900', color: '#111827', letterSpacing: -0.4 }} numberOfLines={1}>
                  {card.title}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#334155', lineHeight: 18 }}>
                  {card.subtitle}
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.82)',
                  borderRadius: 16,
                  padding: 13,
                  borderWidth: 1,
                  borderColor: 'rgba(15,23,42,0.08)',
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        backgroundColor: card.accent,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={card.icon} size={16} color="#FFFFFF" />
                    </View>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#0F172A', flex: 1 }} numberOfLines={1}>
                      {card.metricTag}
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={18} color={card.accent} />
                </View>
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#475569' }}>
                  {card.subMetric}
                </Text>
              </View>

              <Text style={{ fontSize: 11.5, fontWeight: '700', color: card.accent }}>
                {card.priceLine}
              </Text>
            </AppleHoverTile>
          ))}
        </ScrollView>
      </View>

      {/* 1. ADVANCED INTERACTIVE PRODUCT CAROUSEL */}
      <View
        onMouseEnter={Platform.OS === 'web' ? () => setTourHovered(true) : undefined}
        onMouseLeave={Platform.OS === 'web' ? () => setTourHovered(false) : undefined}
        onTouchStart={() => setAutoPlay(false)}
        style={{ width: '100%' }}
      >
      <Card
        theme={theme}
        padding={isWide ? 24 : 16}
        style={{ borderRadius: RADII.xl, borderColor: '#E5E5EA' }}
      >
        {/* Carousel Top Header & Controls */}
        <View
          style={{
            flexDirection: isTwoCol ? 'row' : 'column',
            alignItems: isTwoCol ? 'center' : 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            marginBottom: 16,
          }}
        >
          <View style={{ flex: 1 }}>
            <Badge
              label={`INTERACTIVE PRODUCT TOUR • SLIDE ${currentSlide.num} OF 0${CAROUSEL_SLIDES.length}`}
              tone="info"
              icon="sparkles-outline"
              theme={theme}
            />
            <Text style={{ fontSize: 23, fontWeight: '900', color: theme.text, marginTop: 10, letterSpacing: -0.4 }}>
              <Text style={{ color: '#103A30' }}>Inside Finley. </Text>
              <Text style={{ color: '#6E6E73' }}>
                Explore every workflow live.
              </Text>
            </Text>
            <Text style={{ fontSize: 13, color: theme.textMuted, marginTop: 4, lineHeight: 19 }}>
              Switch slides, test the live SMS parser, inspect interactive charts, or pause auto-tour anytime.
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={() => setAutoPlay((p) => !p)}
              style={[
                styles.carouselCtrlBtn,
                {
                  backgroundColor: autoPlay && !tourHovered ? '#D8F5E6' : '#F5F5F7',
                  borderColor: autoPlay && !tourHovered ? '#103A30' : '#E5E5EA',
                },
                webCursor,
              ]}
            >
              <Ionicons
                name={autoPlay && !tourHovered ? 'pause' : 'play'}
                size={13}
                color={autoPlay && !tourHovered ? '#103A30' : '#6E6E73'}
              />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: autoPlay && !tourHovered ? '#103A30' : '#6E6E73' }}>
                {tourHovered ? 'Paused (Hover)' : autoPlay ? 'Auto' : 'Paused'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => animateToSlide(slideIdx - 1, true)}
              style={[
                styles.carouselArrowBtn,
                { backgroundColor: '#F5F5F7', borderColor: '#E5E5EA' },
                webCursor,
              ]}
              accessibilityLabel="Previous slide"
            >
              <Ionicons name="chevron-back" size={16} color="#1D1D1F" />
            </Pressable>

            <Pressable
              onPress={() => animateToSlide(slideIdx + 1, true)}
              style={[
                styles.carouselArrowBtn,
                { backgroundColor: '#103A30', borderColor: '#103A30' },
                webCursor,
              ]}
              accessibilityLabel="Next slide"
            >
              <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* Interactive Slide Selector Strip */}
        <View style={styles.carouselTabRow}>
          {CAROUSEL_SLIDES.map((s, idx) => {
            const active = idx === slideIdx;
            return (
              <Pressable
                key={s.id}
                onPress={() => animateToSlide(idx, true)}
                style={[
                  styles.carouselTabPill,
                  {
                    backgroundColor: active ? '#103A30' : '#F5F5F7',
                    borderColor: active ? '#103A30' : '#E5E5EA',
                  },
                  webCursor,
                ]}
              >
                <Ionicons name={s.icon} size={14} color={active ? '#FFFFFF' : '#6E6E73'} />
                <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : '#1D1D1F' }}>
                  {s.num} {s.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Active Animated Slide Stage */}
        <Animated.View style={{ opacity: fadeAnim, marginTop: 16 }}>
          {currentSlide.id === 'hero' ? (
            <View style={{ flexDirection: isTwoCol ? 'row' : 'column', alignItems: 'stretch', gap: 16 }}>
              <View
                style={[
                  styles.sampleHeroCard,
                  { flex: 1.05, overflow: 'hidden', padding: isWide ? 20 : 16, backgroundColor: theme.heroSurface, borderColor: theme.heroBorder },
                  theme.shadowStrong,
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={[styles.safePill, { backgroundColor: theme.primarySoft }]}>
                      <Ionicons name="pulse" size={12} color={theme.primary} />
                      <Text style={{ fontSize: isWide ? 10 : 9.5, fontWeight: '800', color: theme.primary, letterSpacing: 0.4 }} numberOfLines={1}>
                        SAFE TO SPEND TODAY
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: isWide ? 36 : 27,
                        fontWeight: '900',
                        color: '#FFFFFF',
                        marginTop: 10,
                        fontVariant: ['tabular-nums'],
                      }}
                      numberOfLines={1}
                    >
                      ₹1,420
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.heroMuted, marginTop: 4 }}>
                      15 days left • Surplus{' '}
                      <Text style={{ fontWeight: '800', color: theme.heroPositive }}>+₹25,300</Text>
                    </Text>
                  </View>

                  <View style={{ alignItems: 'center' }}>
                    <SemiGauge
                      value={84}
                      max={100}
                      size={isWide ? 122 : 102}
                      strokeWidth={isWide ? 11 : 10}
                      color={theme.heroPositive}
                      trackColor={theme.heroBorder}
                      label="84"
                      subLabel="HEALTH"
                      textColor="#FFFFFF"
                      mutedColor={theme.heroMuted}
                    />
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.heroPositive, marginTop: 2 }}>
                      Thriving
                    </Text>
                  </View>
                </View>

                <View style={styles.heroInnerGrid}>
                  <View style={styles.heroCell}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>MONTHLY INCOME</Text>
                    <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFFFFF', marginTop: 3 }}>₹75,000</Text>
                  </View>
                  <View style={styles.heroCell}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>TOTAL EXPENSES</Text>
                    <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFFFFF', marginTop: 3 }}>₹31,200 (42%)</Text>
                  </View>
                  <View style={styles.heroCell}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>INVESTED (SIP)</Text>
                    <Text style={{ fontSize: 15, fontWeight: '900', color: theme.heroPositive, marginTop: 3 }}>
                      +₹18,500 (25%)
                    </Text>
                  </View>
                  <View style={styles.heroCell}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>EOM FORECAST</Text>
                    <Text style={{ fontSize: 15, fontWeight: '900', color: theme.heroPositive, marginTop: 3 }}>
                      ₹34,100
                    </Text>
                  </View>
                </View>
              </View>

              <View
                style={{
                  flex: 0.95,
                  backgroundColor: theme.surfaceAlt,
                  borderRadius: RADII.xl,
                  borderWidth: 1,
                  borderColor: theme.border,
                  padding: 18,
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <View>
                  <Badge label="HOW HEALTH SCORE WORKS" tone="success" theme={theme} />
                  <Text style={{ fontSize: 17, fontWeight: '900', color: theme.text, marginTop: 10 }}>
                    One Score That Guides Every Purchase
                  </Text>
                  <Text style={{ fontSize: 12.5, color: theme.textMuted, marginTop: 5, lineHeight: 19 }}>
                    Your Home card combines income, category limits, investment targets, and days left into a real-time 0–100 score.
                  </Text>
                </View>
                <View style={{ gap: 8 }}>
                  {[
                    ['Daily Pace Margin', 'Tells you if today’s spending stays below your budget pace line.'],
                    ['Savings & SIP Ratio', 'Rewards investing (+25% SIPs) instead of penalizing wealth transfers.'],
                    ['EOM Runway Alert', 'Projects end-of-month total early before surprise overspends.'],
                  ].map(([t, d]) => (
                    <View
                      key={t}
                      style={{
                        backgroundColor: theme.surface,
                        borderRadius: RADII.md,
                        borderWidth: 1,
                        borderColor: theme.border,
                        padding: 11,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>{t}</Text>
                      <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }}>{d}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          ) : null}

          {currentSlide.id === 'sms' ? (
            <View style={{ flexDirection: isTwoCol ? 'row' : 'column', gap: 16 }}>
              <View
                style={{
                  flex: 1,
                  backgroundColor: theme.surfaceAlt,
                  borderRadius: RADII.xl,
                  borderWidth: 1,
                  borderColor: theme.border,
                  padding: 18,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Badge label="INTERACTIVE SMS SIMULATOR" tone="success" icon="flash-outline" theme={theme} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSubtle }}>
                    Tap a bank SMS below to test parser
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {SMS_TEST_SAMPLES.map((s) => {
                    const selected = s.id === activeSms.id;
                    return (
                      <Pressable
                        key={s.id}
                        onPress={() => {
                          setAutoPlay(false);
                          setSmsSampleId(s.id);
                        }}
                        style={[
                          styles.smsPresetChip,
                          {
                            backgroundColor: selected ? '#103A30' : '#FFFFFF',
                            borderColor: selected ? '#103A30' : '#D2D2D7',
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: selected ? '#FFFFFF' : theme.text }}>
                          {s.chip}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View
                  style={{
                    backgroundColor: theme.surface,
                    borderRadius: RADII.md,
                    borderWidth: 1,
                    borderColor: theme.border,
                    padding: 14,
                  }}
                >
                  <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textSubtle }}>
                    INCOMING BANK SMS • {activeSms.sender}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: theme.text, marginTop: 6, lineHeight: 19, fontWeight: '600' }}>
                    &quot;{activeSms.sms}&quot;
                  </Text>
                </View>
              </View>

              <View
                style={[
                  {
                    flex: 1,
                    backgroundColor: theme.surface,
                    borderRadius: RADII.xl,
                    borderWidth: 1,
                    borderColor: theme.border,
                    padding: 18,
                    justifyContent: 'space-between',
                    gap: 12,
                  },
                  theme.shadow,
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>
                    Parsed Entry Output
                  </Text>
                  <Badge label={activeSms.status} tone={activeSms.tone} theme={theme} />
                </View>

                <View
                  style={{
                    padding: 14,
                    borderRadius: RADII.lg,
                    backgroundColor: theme.surfaceAlt,
                    borderWidth: 1,
                    borderColor: theme.border,
                    gap: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text }}>{activeSms.merchant}</Text>
                      <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{activeSms.category}</Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 20,
                        fontWeight: '900',
                        color: activeSms.amount.startsWith('+') ? theme.emerald : theme.text,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {activeSms.amount}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Badge label={activeSms.type} tone="neutral" theme={theme} />
                    <Badge label={activeSms.account} tone="info" theme={theme} />
                    {activeSms.safeImpact ? (
                      <Badge label={activeSms.safeImpact} tone={activeSms.tone} theme={theme} />
                    ) : null}
                  </View>
                </View>

                <Text style={{ fontSize: 11.5, color: theme.textMuted, lineHeight: 17 }}>
                  Supports HDFC, ICICI, SBI, Axis UPI, Credit/Debit Cards, ATM withdrawals, AutoPay EMIs, and automatic duplicate protection.
                </Text>
              </View>
            </View>
          ) : null}

          {currentSlide.id === 'pace' ? (
            <View
              style={[
                {
                  width: '100%',
                  overflow: 'hidden',
                  backgroundColor: theme.surface,
                  borderRadius: RADII.xl,
                  borderWidth: 1,
                  borderColor: theme.border,
                  padding: isWide ? 18 : 14,
                },
                theme.shadow,
              ]}
            >
              <View
                style={{
                  flexDirection: isWide ? 'row' : 'column',
                  justifyContent: 'space-between',
                  alignItems: isWide ? 'center' : 'flex-start',
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <View style={{ flex: isWide ? 1 : undefined, width: isWide ? undefined : '100%', minWidth: 0 }}>
                  <Text style={{ fontSize: isWide ? 16 : 15, fontWeight: '900', color: theme.text }}>
                    Spend Pace vs Budget Velocity
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2, lineHeight: 17 }}>
                    Turns emerald when total spending stays below your ideal daily pace line, and coral if spending runs hot.
                  </Text>
                </View>
                <Badge label="Under pace by ₹1,630" tone="success" theme={theme} />
              </View>

              <AreaTrendChart
                data={SAMPLE_PACE_DATA}
                primaryKey="spent"
                secondaryKey="pace"
                dailyKey="daily"
                primaryColor={theme.primary}
                secondaryColor={theme.indigo}
                dailyColor={theme.sky}
                breachColor={theme.rose}
                primaryLabel="Total Spent"
                secondaryLabel="Target Pace"
                dailyLabel="Daily Spend"
                straightSecondary
                showYAxis
                showChartModeToggle
                defaultSelectedIdx={5}
                theme={theme}
                settings={{ Currency: 'INR' }}
                stealth={false}
              />
            </View>
          ) : null}

          {currentSlide.id === 'envelopes' ? (
            <View style={{ flexDirection: isTwoCol ? 'row' : 'column', gap: 16 }}>
              <View style={{ flex: 1.2, gap: 10 }}>
                {SAMPLE_ENVELOPES.map((env) => {
                  const pct = Math.min(100, Math.round((env.spent / env.budget) * 100));
                  const barColor =
                    env.tone === 'success'
                      ? theme.emerald
                      : env.tone === 'danger'
                        ? theme.rose
                        : theme.primary;
                  return (
                    <View
                      key={env.name}
                      style={{
                        backgroundColor: theme.surfaceAlt,
                        borderRadius: RADII.lg,
                        borderWidth: 1,
                        borderColor: theme.border,
                        padding: 14,
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>{env.name}</Text>
                        <Badge label={env.badge} tone={env.tone} theme={theme} />
                      </View>
                      <View style={{ height: 8, borderRadius: 99, backgroundColor: theme.surfaceContainerHigh, overflow: 'hidden' }}>
                        <View style={{ width: `${pct}%`, height: '100%', backgroundColor: barColor, borderRadius: 99 }} />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <Text style={{ fontSize: 11.5, color: theme.textMuted }}>{env.sub}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                          {formatInrCompact(env.spent)} / {formatInrCompact(env.budget)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View
                style={{
                  flex: 0.85,
                  backgroundColor: '#F5F5F7',
                  borderRadius: RADII.xl,
                  borderWidth: 1,
                  borderColor: '#E5E5EA',
                  padding: 18,
                  justifyContent: 'space-between',
                  gap: 14,
                }}
              >
                <View>
                  <Badge label="SPEND MOODS & SPLITS" tone="indigo" theme={theme} />
                  <Text style={{ fontSize: 16.5, fontWeight: '800', color: '#1D1D1F', marginTop: 10 }}>
                    Track Not Just What — Track Why
                  </Text>
                  <Text style={{ fontSize: 12.5, color: '#6E6E73', marginTop: 4, lineHeight: 18 }}>
                    Tag entries as Essential, Joy, or Regret, split group bills so only your real share counts, and create custom sub-categories anywhere.
                  </Text>
                </View>

                {/* Live Mood Trend Sparkline & Bill Split Preview */}
                <View
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: '#E5E5EA',
                    padding: 12,
                    gap: 8,
                  }}
                >
                  <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#6E6E73', letterSpacing: 0.4 }}>
                    MONTHLY MOOD BREAKDOWN
                  </Text>
                  {[
                    { label: 'Essential', pct: 68, color: '#103A30' },
                    { label: 'Joy', pct: 21, color: '#10B981' },
                    { label: 'Regret Alert', pct: 11, color: '#EF4444' },
                  ].map((m) => (
                    <View key={m.label} style={{ gap: 3 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#1D1D1F' }}>{m.label}</Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#6E6E73' }}>{m.pct}%</Text>
                      </View>
                      <View style={{ height: 6, borderRadius: 99, backgroundColor: '#F5F5F7', overflow: 'hidden' }}>
                        <View style={{ width: `${m.pct}%`, height: '100%', backgroundColor: m.color, borderRadius: 99 }} />
                      </View>
                    </View>
                  ))}
                  <View
                    style={{
                      marginTop: 4,
                      paddingTop: 8,
                      borderTopWidth: 1,
                      borderTopColor: '#F0F0F5',
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: '#6E6E73' }}>Group Split Example</Text>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#103A30' }}>₹1,800 bill → ₹600 share</Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Badge label="Essential" tone="info" theme={theme} />
                  <Badge label="Joy" tone="success" theme={theme} />
                  <Badge label="Regret Alert" tone="danger" theme={theme} />
                  <Badge label="My Split Share" tone="indigo" theme={theme} />
                </View>
              </View>
            </View>
          ) : null}

          {currentSlide.id === 'reports' ? (
            <View style={{ flexDirection: isTwoCol ? 'row' : 'column', gap: 16 }}>
              <View
                style={[
                  {
                    flex: 1.1,
                    backgroundColor: theme.surface,
                    borderRadius: RADII.xl,
                    borderWidth: 1,
                    borderColor: theme.border,
                    padding: 18,
                  },
                  theme.shadow,
                ]}
              >
                <Text style={{ fontSize: 15, fontWeight: '900', color: theme.text, marginBottom: 4 }}>
                  Interactive Category &amp; SIP Donut
                </Text>
                <Text style={{ fontSize: 11.5, color: theme.textMuted, marginBottom: 12 }}>
                  Click any slice or legend item to highlight share
                </Text>
                <DonutChart
                  items={SAMPLE_DONUT_ITEMS}
                  settings={{ Currency: 'INR' }}
                  stealth={false}
                  theme={theme}
                />
              </View>

              <View
                style={{
                  flex: 0.9,
                  backgroundColor: theme.surfaceAlt,
                  borderRadius: RADII.xl,
                  borderWidth: 1,
                  borderColor: theme.border,
                  padding: 18,
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <View>
                  <Badge label="PDF & CLEAN EXCEL REPORTS" tone="indigo" icon="document-text-outline" theme={theme} />
                  <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, marginTop: 10 }}>
                    Visual Reports Built for Tax &amp; Audits
                  </Text>
                  <Text style={{ fontSize: 12.5, color: theme.textMuted, marginTop: 4, lineHeight: 18 }}>
                    Preview charts live inside Insights before exporting single-sheet Excel (.xlsx) or styled PDF packets.
                  </Text>
                </View>
                <View style={{ gap: 8 }}>
                  {[
                    'Free: Full current-month analytics & instant PDF/Excel export',
                    'Pro: Multi-year & quarterly YoY comparisons with full details',
                    'Pre-computed clean totals with zero exposed spreadsheet formulas',
                  ].map((line) => (
                    <View key={line} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                      <Ionicons name="checkmark-circle" size={16} color={theme.primary} style={{ marginTop: 1 }} />
                      <Text style={{ fontSize: 12, color: theme.text, flex: 1, lineHeight: 17 }}>{line}</Text>
                    </View>
                  ))}
                </View>
                <Pressable
                  onPress={onScrollToAuth}
                  style={[
                    {
                      backgroundColor: '#103A30',
                      borderRadius: 99,
                      paddingVertical: 12,
                      paddingHorizontal: 18,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                    },
                    webCursor,
                  ]}
                >
                  <Ionicons name="arrow-up-outline" size={16} color="#FFFFFF" />
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>
                    Start Free Workspace
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </Animated.View>

        {/* Carousel Progress Dots */}
        <View style={styles.carouselDotsRow}>
          {CAROUSEL_SLIDES.map((s, idx) => {
            const active = idx === slideIdx;
            return (
              <Pressable
                key={s.id}
                onPress={() => animateToSlide(idx, true)}
                style={[
                  {
                    height: 8,
                    width: active ? 28 : 8,
                    borderRadius: 99,
                    backgroundColor: active ? '#103A30' : '#D2D2D7',
                  },
                  webCursor,
                ]}
                accessibilityLabel={`Go to slide ${idx + 1}`}
              />
            );
          })}
        </View>
      </Card>
      </View>

      {/* 2. INTERACTIVE LIVE SAFE-TO-SPEND & 50/30/20 SANDBOX */}
      <View
        onLayout={(e) => {
          if (sandboxLayoutRef) sandboxLayoutRef.current = e.nativeEvent.layout.y;
        }}
      >
        <Card
          theme={theme}
          padding={isWide ? 24 : 16}
          style={{ borderRadius: RADII.xl, borderColor: theme.border }}
        >
          <View style={{ marginBottom: 16 }}>
            <Badge label="INTERACTIVE LIVE SANDBOX" tone="success" icon="calculator-outline" theme={theme} />
            <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text, marginTop: 10, letterSpacing: -0.4 }}>
              Try Finley’s Safe-to-Spend Engine Live
            </Text>
            <Text style={{ fontSize: 13, color: theme.textMuted, marginTop: 4 }}>
              Adjust sample salary, expenses, and SIPs to see your daily safe limit and Health Score update immediately.
            </Text>
          </View>

          <View style={{ flexDirection: isTwoCol ? 'row' : 'column', gap: 18, alignItems: 'stretch' }}>
            {/* Controls Column */}
            <View
              style={{
                flex: 1,
                backgroundColor: theme.surfaceAlt,
                borderRadius: RADII.xl,
                borderWidth: 1,
                borderColor: theme.border,
                padding: 18,
                gap: 14,
              }}
            >
              {/* Salary Stepper */}
              <View style={styles.simControlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textSubtle }}>MONTHLY INCOME</Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: theme.text }}>{formatInrCompact(simIncome)}</Text>
                </View>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => setSimIncome((v) => Math.max(20000, v - 10000))}
                    style={[styles.stepBtn, { backgroundColor: theme.surface, borderColor: theme.border }, webCursor]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>-10k</Text>
                  </Pressable>
                    <Pressable
                    onPress={() => setSimIncome((v) => Math.min(500000, v + 10000))}
                    style={[styles.stepBtn, { backgroundColor: '#103A30', borderColor: '#103A30' }, webCursor]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#FFFFFF' }}>+10k</Text>
                  </Pressable>
                </View>
              </View>

              {/* Expenses Stepper */}
              <View style={styles.simControlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textSubtle }}>EXPENSES SPENT</Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: theme.text }}>{formatInrCompact(simSpent)}</Text>
                </View>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => setSimSpent((v) => Math.max(0, v - 5000))}
                    style={[styles.stepBtn, { backgroundColor: theme.surface, borderColor: theme.border }, webCursor]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>-5k</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSimSpent((v) => Math.min(400000, v + 5000))}
                    style={[styles.stepBtn, { backgroundColor: '#103A30', borderColor: '#103A30' }, webCursor]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#FFFFFF' }}>+5k</Text>
                  </Pressable>
                </View>
              </View>

              {/* SIP Stepper */}
              <View style={styles.simControlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textSubtle }}>SIP / INVESTED</Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: theme.emerald }}>{formatInrCompact(simInvested)}</Text>
                </View>
                <View style={styles.stepperGroup}>
                  <Pressable
                    onPress={() => setSimInvested((v) => Math.max(0, v - 3000))}
                    style={[styles.stepBtn, { backgroundColor: theme.surface, borderColor: theme.border }, webCursor]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text }}>-3k</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSimInvested((v) => Math.min(250000, v + 3000))}
                    style={[styles.stepBtn, { backgroundColor: '#103A30', borderColor: '#103A30' }, webCursor]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#FFFFFF' }}>+3k</Text>
                  </Pressable>
                </View>
              </View>

              {/* Quick Persona Presets */}
              <View style={{ paddingTop: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textSubtle, marginBottom: 8 }}>
                  QUICK PRESETS
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { label: 'Student (₹25k)', inc: 25000, exp: 14000, inv: 4000, days: 12 },
                    { label: 'Pro (₹75k)', inc: 75000, exp: 28000, inv: 18000, days: 15 },
                    { label: 'Family (₹1.5L)', inc: 150000, exp: 78000, inv: 36000, days: 15 },
                  ].map((p) => {
                    const isPresetActive =
                      simIncome === p.inc &&
                      simSpent === p.exp &&
                      simInvested === p.inv &&
                      simDaysLeft === p.days;
                    return (
                      <Pressable
                        key={p.label}
                        onPress={() => {
                          setSimIncome(p.inc);
                          setSimSpent(p.exp);
                          setSimInvested(p.inv);
                          setSimDaysLeft(p.days);
                        }}
                        style={[
                          styles.smsPresetChip,
                          {
                            backgroundColor: isPresetActive ? '#103A30' : '#FFFFFF',
                            borderColor: isPresetActive ? '#103A30' : '#D2D2D7',
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: isPresetActive ? '#FFFFFF' : '#1D1D1F' }}>
                          {p.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Live Computed Output Card */}
            <View
              style={[
                styles.sampleHeroCard,
                { flex: 1, overflow: 'hidden', padding: isWide ? 20 : 16, backgroundColor: theme.heroSurface, borderColor: theme.heroBorder },
                theme.shadowStrong,
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={[styles.safePill, { backgroundColor: theme.primarySoft }]}>
                    <Ionicons name="pulse" size={12} color={theme.primary} />
                    <Text style={{ fontSize: isWide ? 10 : 9.5, fontWeight: '800', color: theme.primary, letterSpacing: 0.3 }} numberOfLines={1}>
                      LIVE SAFE-TO-SPEND
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: isWide ? 34 : 26,
                      fontWeight: '900',
                      color: '#FFFFFF',
                      marginTop: 10,
                      fontVariant: ['tabular-nums'],
                    }}
                    numberOfLines={1}
                  >
                    {formatInrCompact(displaySafeDaily)}
                    <Text style={{ fontSize: isWide ? 14 : 12, fontWeight: '700', color: theme.heroMuted }}>/day</Text>
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.heroMuted, marginTop: 4 }}>
                    {simDaysLeft} days left • Surplus{' '}
                    <Text
                      style={{
                        fontWeight: '800',
                        color: simMetrics.surplus >= 0 ? theme.heroPositive : theme.heroNegative,
                      }}
                    >
                      {formatInrCompact(simMetrics.surplus)}
                    </Text>
                  </Text>
                </View>

                <View style={{ alignItems: 'center' }}>
                  <SemiGauge
                    value={displayHealthScore}
                    max={100}
                    size={isWide ? 122 : 100}
                    strokeWidth={isWide ? 11 : 10}
                    color={simMetrics.healthColor}
                    trackColor={theme.heroBorder}
                    label={String(displayHealthScore)}
                    subLabel="SCORE"
                    textColor="#FFFFFF"
                    mutedColor={theme.heroMuted}
                  />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: simMetrics.healthColor, marginTop: 2 }}>
                    {simMetrics.healthLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.heroInnerGrid}>
                <View style={styles.heroCell}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>SPEND RATIO</Text>
                  <Text style={{ fontSize: isWide ? 15 : 13.5, fontWeight: '900', color: '#FFFFFF', marginTop: 3 }}>
                    {simMetrics.spendPct}% of income
                  </Text>
                </View>
                <View style={styles.heroCell}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>INVESTED</Text>
                  <Text style={{ fontSize: isWide ? 15 : 13.5, fontWeight: '900', color: theme.heroPositive, marginTop: 3 }}>
                    {simMetrics.investRate}% wealth rate
                  </Text>
                </View>
                <View style={styles.heroCell}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>SAVINGS RATE</Text>
                  <Text style={{ fontSize: isWide ? 15 : 13.5, fontWeight: '900', color: theme.heroPositive, marginTop: 3 }}>
                    {simMetrics.savingsRate}% retained
                  </Text>
                </View>
                <View style={styles.heroCell}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.heroMuted }}>EOM FORECAST</Text>
                  <Text style={{ fontSize: isWide ? 15 : 13.5, fontWeight: '900', color: '#FFFFFF', marginTop: 3 }}>
                    {formatInrCompact(simMetrics.eomForecast)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </Card>
      </View>

      {/* 3. COMPLETE PRODUCT CAPABILITIES */}
      <Card
        theme={theme}
        padding={isWide ? 24 : 16}
        style={{ borderRadius: RADII.xl, borderColor: theme.border }}
      >
        <View style={{ marginBottom: 18 }}>
          <Badge label="BUILT FOR REAL LIFE" tone="primary" icon="layers-outline" theme={theme} />
          <Text style={{ fontSize: 22, fontWeight: '900', color: theme.text, marginTop: 10, letterSpacing: -0.4 }}>
            Everything Included Inside Finley
          </Text>
          <Text style={{ fontSize: 13, color: theme.textMuted, marginTop: 4 }}>
            Designed cleanly for Indian bank SMS formats, UPI channels, SIPs, and global expense currencies.
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {PRODUCT_FEATURES.map((feat) => (
            <View
              key={feat.title}
              style={{
                width: isDesktop ? '32%' : isTwoCol ? '48.5%' : '100%',
                backgroundColor: theme.surfaceAlt,
                borderRadius: RADII.lg,
                borderWidth: 1,
                borderColor: theme.border,
                padding: 16,
                gap: 8,
              }}
            >
              <View style={[styles.platformIconBox, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name={feat.icon} size={18} color={theme.primary} />
              </View>
              <Text style={{ fontSize: 14.5, fontWeight: '900', color: theme.text }}>{feat.title}</Text>
              <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 18 }}>{feat.desc}</Text>
            </View>
          ))}
        </View>
      </Card>

      {/* 4. TRANSPARENT FREE VS PRO PLANS */}
      <View
        onLayout={(e) => {
          if (plansLayoutRef) plansLayoutRef.current = e.nativeEvent.layout.y;
        }}
      >
        <WebPlansSection theme={theme} onGetStarted={onScrollToAuth} onOpenLegal={onOpenLegal} />
      </View>

      {/* 5. DOWNLOAD HUB WITH QR CODES & BRANDED ALIASES (Refreshes every 5 minutes) */}
      <View
        onLayout={(e) => {
          if (downloadsLayoutRef) downloadsLayoutRef.current = e.nativeEvent.layout.y;
        }}
      >
        <WebDownloadHubCard theme={theme} onScrollToAuth={onScrollToAuth} />
      </View>

      {/* 6. 3-STEP ONBOARDING + EXPANDABLE FAQ */}
      <Card
        theme={theme}
        padding={isWide ? 24 : 16}
        style={{ borderRadius: RADII.xl, borderColor: theme.border, marginBottom: 22 }}
      >
        <View style={{ marginBottom: 16 }}>
          <Badge label="QUICK ONBOARDING & FAQ" tone="primary" icon="rocket-outline" theme={theme} />
          <Text style={{ fontSize: 21, fontWeight: '900', color: theme.text, marginTop: 10, letterSpacing: -0.3 }}>
            Go from Zero to Full Budget Clarity in 60 Seconds
          </Text>
        </View>

        <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 14 }}>
          {ONBOARDING_STEPS.map((item) => (
            <View
              key={item.step}
              style={{
                flex: 1,
                padding: 16,
                borderRadius: RADII.lg,
                backgroundColor: theme.surfaceAlt,
                borderWidth: 1,
                borderColor: theme.border,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={[styles.platformIconBox, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={item.icon} size={18} color={theme.primary} />
                </View>
                <Text style={{ fontSize: 12, fontWeight: '900', color: theme.textSubtle }}>
                  STEP {item.step}
                </Text>
              </View>
              <Text style={{ fontSize: 15, fontWeight: '900', color: theme.text }}>{item.title}</Text>
              <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 18 }}>{item.desc}</Text>
            </View>
          ))}
        </View>

        {/* Interactive FAQ Accordion */}
        <View style={{ marginTop: 22, gap: 10 }}>
          <Text style={{ fontSize: 15, fontWeight: '900', color: theme.text }}>
            Frequently Asked Questions
          </Text>
          {FAQS.map((item, idx) => {
            const expanded = openFaqIdx === idx;
            return (
              <Pressable
                key={item.q}
                onPress={() => setOpenFaqIdx(expanded ? -1 : idx)}
                style={[
                  {
                    padding: 14,
                    borderRadius: RADII.lg,
                    backgroundColor: expanded ? theme.surface : theme.surfaceAlt,
                    borderWidth: 1,
                    borderColor: expanded ? theme.primary : theme.border,
                  },
                  webCursor,
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text, flex: 1 }}>
                    {item.q}
                  </Text>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={expanded ? theme.primary : theme.textMuted}
                  />
                </View>
                {expanded ? (
                  <Text style={{ fontSize: 12.5, color: theme.textMuted, marginTop: 8, lineHeight: 19 }}>
                    {item.a}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTopWidth: 1,
            borderTopColor: theme.border,
            flexDirection: isTwoCol ? 'row' : 'column',
            alignItems: isTwoCol ? 'center' : 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <FinleyLogo size={28} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textMuted }}>
              {ENV_CONFIG.appName} • Synced across Android, iOS, Tablet &amp; Web
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <AppButton
              title="Download Mobile App"
              icon="qr-code-outline"
              variant="outline"
              onPress={onScrollToDownloads}
              theme={theme}
            />
            <AppButton
              title="Get Started Free"
              icon="arrow-forward"
              variant="primary"
              onPress={onScrollToAuth}
              theme={theme}
            />
          </View>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  carouselCtrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  carouselArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carouselTabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  carouselTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  carouselDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 18,
  },
  smsPresetChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  simControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 35, 29, 0.08)',
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 52,
    alignItems: 'center',
  },
  sampleHeroCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 20,
    justifyContent: 'space-between',
    gap: 16,
  },
  safePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  heroInnerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: RADII.lg,
    padding: 13,
    gap: 12,
  },
  heroCell: {
    minWidth: '45%',
    flex: 1,
  },
  downloadCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  downloadHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  platformBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  platformIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrFrame: {
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6E2DB',
  },
  dockItemCard: {
    minWidth: 126,
    width: 'auto',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dockIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastelShelfCard: {
    width: 300,
    minHeight: 280,
    borderRadius: 24,
    padding: 22,
    justifyContent: 'space-between',
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
  },
});
