import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ENV_CONFIG } from '../config/env';
import { api } from '../services/api';
import { RADII, useResponsive, webCursor } from '../theme';
import { WebDownloadHubCard, WebPlansSection } from './WebLandingShowcase';
import { AlertBanner, AppButton, Badge, Card, InputField } from './ui/AppPrimitives';
import { FinleyLogo } from './ui/FinleyLogo';

const ABOUT_PILLARS = [
  {
    id: 'trust',
    icon: 'shield-checkmark-outline',
    title: 'Zero Loan Spam or Dark Patterns',
    desc: 'Many free expense apps monetize by pushing instant credit or loan ads. Finley focuses strictly on clarity, budgeting, and wealth tracking.',
  },
  {
    id: 'math',
    icon: 'time-outline',
    title: 'Timezone-Accurate Daily Math',
    desc: 'Every transaction preserves occurred-at timestamps and client timezone context so Safe-to-Spend stays accurate locally or while traveling.',
  },
  {
    id: 'devices',
    icon: 'layers-outline',
    title: 'Android, Tablet, iOS & Web Unified',
    desc: 'Start on Android with automatic bank SMS capture, review trends on desktop Web, or carry your numbers cleanly across tablets.',
  },
  {
    id: 'reports',
    icon: 'document-text-outline',
    title: 'Clean Audit-Ready Reports',
    desc: 'Export pre-computed single-sheet Excel workbooks and styled PDF reports ready for personal reviews, CAs, or annual budgeting.',
  },
];

const MILESTONES = [
  {
    phase: 'LIVE NOW',
    title: 'Core Expense OS & Smart Parsing',
    items: [
      'Safe-to-Spend Today + 0–100 Health Score gauge',
      'HDFC / ICICI / SBI / Axis UPI & Card SMS parser + dedup guard',
      'Live PDF chart reports & formula-clean Excel exports',
    ],
  },
  {
    phase: 'LIVE NOW',
    title: 'Cross-Device Web & Scan-to-Use Releases',
    items: [
      'Responsive Web workspace + Interactive Product Tour',
      'Scan once from any device to download & start using Finley',
      'In-app Android APK updater with soft & mandatory rollouts',
    ],
  },
  {
    phase: 'UPCOMING',
    title: 'Account Aggregator & iOS Native',
    items: [
      'One-click multi-bank RBI Account Aggregator sync exploration',
      'App Store / TestFlight iOS release rollout',
      'Multi-member family shared budgets & smart insights',
    ],
  },
];

const FALLBACK_ROLES = [
  {
    id: 'android-rn',
    dept: 'Engineering',
    title: 'Mobile Engineer (React Native & Android)',
    location: 'Bengaluru / Remote',
    type: 'Full-time',
    experience: '2–5 years',
    compensation: '₹14L – ₹26L / yr + Equity',
    summary:
      'Own Android APK releases, bank SMS reader reliability, local notifications, and responsive tablet/phone layouts.',
    skills: ['React Native', 'Android Native Modules', 'Expo', 'SMS Parsers'],
    requirements: [
      'React Native / Expo build experience',
      'Android native modules & Kotlin familiarity',
      'Strong offline-first mobile UX judgment',
    ],
  },
  {
    id: 'spring-backend',
    dept: 'Engineering',
    title: 'Backend Engineer (Java & PostgreSQL)',
    location: 'Bengaluru / Remote',
    type: 'Full-time',
    experience: '2–5 years',
    compensation: '₹15L – ₹28L / yr + Equity',
    summary:
      'Scale Spring Boot APIs, PostgreSQL financial ledgers, PDF/Excel report exports, and payment integrations.',
    skills: ['Java 21+', 'Spring Boot', 'PostgreSQL', 'Flyway'],
    requirements: [
      'Java 21+, Spring Boot 3, JPA & Flyway migrations',
      'PostgreSQL performance & timezone-safe data modeling',
      'Payment webhook security & idempotency',
    ],
  },
  {
    id: 'product-design',
    dept: 'Product & Growth',
    title: 'Product Designer (Fintech UI/UX)',
    location: 'Remote',
    type: 'Full-time / Contract',
    experience: '2–4 years',
    compensation: '₹12L – ₹22L / yr',
    summary:
      'Craft calm, trustworthy financial dashboards, interactive charts, and clear mobile/web flows.',
    skills: ['Figma', 'Design Systems', 'Fintech UX', 'Motion'],
    requirements: [
      'Strong portfolio across consumer web & mobile fintech apps',
      'Obsession with typography, data visualization, and accessibility',
      'Ability to collaborate closely with mobile & backend engineers',
    ],
  },
];

const INQUIRY_CARDS = [
  { key: 'EXISTING_CUSTOMER_ISSUE', label: 'Existing User Issue', icon: 'person-circle-outline', tint: '#1D4ED8', bg: '#EFF6FF' },
  { key: 'BUG_REPORT', label: 'Bug / App Crash', icon: 'bug-outline', tint: '#BE123C', bg: '#FFF1F2' },
  { key: 'SMS_PARSING_ISSUE', label: 'Bank SMS Missing', icon: 'chatbubble-ellipses-outline', tint: '#6D28D9', bg: '#F5F3FF' },
  { key: 'BILLING_PRO', label: 'Pro Billing & Pay', icon: 'card-outline', tint: '#0F766E', bg: '#F0FDFA' },
  { key: 'FEATURE_REQUEST', label: 'Feature Idea', icon: 'bulb-outline', tint: '#B45309', bg: '#FFFBEB' },
  { key: 'PRIVACY_DATA_REQUEST', label: 'Privacy & Data', icon: 'shield-checkmark-outline', tint: '#047857', bg: '#ECFDF5' },
  { key: 'GENERAL_ENQUIRY', label: 'General Question', icon: 'help-circle-outline', tint: '#4338CA', bg: '#EEF2FF' },
  { key: 'OTHER', label: 'Other Topic', icon: 'ellipsis-horizontal-circle-outline', tint: '#475569', bg: '#F1F5F9' },
];

const QUICK_ISSUE_TEMPLATES = [
  {
    label: 'Bank SMS not auto-logged',
    type: 'SMS_PARSING_ISSUE',
    status: 'EXISTING_USER',
    platform: 'android',
    subject: 'Bank / UPI SMS did not auto-capture',
    message: 'Bank Name (HDFC/ICICI/SBI/Axis): \nAmount & Date: \nSample masked SMS (without personal PIN/OTP): ',
  },
  {
    label: 'Verify Pro payment / billing',
    type: 'BILLING_PRO',
    status: 'EXISTING_USER',
    platform: 'android',
    subject: 'Verify Finley Pro payment activation',
    message: 'Razorpay Payment / Order ID: \nPaid Amount: ₹1,199\nAccount Email: ',
  },
  {
    label: 'Export / Chart question',
    type: 'BUG_REPORT',
    status: 'EXISTING_USER',
    platform: 'web',
    subject: 'Issue viewing PDF / Excel report or chart',
    message: 'Screen / Export type (PDF or Excel): \nMonth selected: \nWhat happened vs expected: ',
  },
];

function getIsoDateOffset(daysDelta = 0) {
  const d = new Date(Date.now() + daysDelta * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Clean Apple-inspired Editorial Page Header (light crisp surface, two-tone headline, subtle border).
 */
function PageHeroBanner({ badge, accentTitle, mutedTitle, subtitle, theme, actions }) {
  const { isWide } = useResponsive();
  return (
    <View
      style={[
        {
          width: '100%',
          borderRadius: 24,
          backgroundColor: '#FFFFFF',
          padding: isWide ? 32 : 20,
          gap: 10,
        },
        theme.shadow,
      ]}
    >
      <View
        style={{
          alignSelf: 'flex-start',
          paddingHorizontal: 11,
          paddingVertical: 4,
          borderRadius: 99,
          backgroundColor: '#D8F5E6',
        }}
      >
        <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#103A30', letterSpacing: 0.6 }}>
          {badge}
        </Text>
      </View>
      <Text
        style={{
          fontSize: isWide ? 36 : 26,
          lineHeight: isWide ? 42 : 32,
          fontWeight: '700',
          color: '#1D1D1F',
          letterSpacing: -0.7,
          maxWidth: 920,
        }}
      >
        <Text style={{ color: '#1D1D1F' }}>{accentTitle} </Text>
        <Text style={{ color: '#6E6E73' }}>{mutedTitle}</Text>
      </Text>
      <Text
        style={{
          fontSize: isWide ? 15.5 : 13.5,
          lineHeight: 22,
          color: '#6E6E73',
          maxWidth: 800,
        }}
      >
        {subtitle}
      </Text>
      {actions ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>{actions}</View>
      ) : null}
    </View>
  );
}

export function WebAboutPage({ theme, onNavigate, onSignIn }) {
  const { isDesktop, isWide, width } = useResponsive();
  const isTwoCol = width >= 860;
  const [activePillar, setActivePillar] = useState(ABOUT_PILLARS[0].id);

  return (
    <View style={{ width: '100%', gap: 20 }}>
      <PageHeroBanner
        badge="ABOUT FINLEY"
        accentTitle="Built for calm money clarity."
        mutedTitle="Not messy spreadsheets or loan ads."
        subtitle="Finley unifies automatic Android bank SMS capture, daily Safe-to-Spend budgeting, SIP tracking, and clean PDF & Excel reports across Android, iPhone, Tablet, and Web."
        theme={theme}
        actions={
          <>
            <AppButton
              title="Open Web App / Sign In"
              icon="arrow-forward"
              variant="primary"
              onPress={onSignIn}
              theme={theme}
            />
            <AppButton
              title="Scan, Download & Use"
              icon="qr-code-outline"
              variant="outline"
              onPress={() => onNavigate('download')}
              theme={theme}
            />
          </>
        }
      />

      {/* Interactive Core Pillars */}
      <Card theme={theme} padding={isWide ? 24 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border }}>
        <Badge label="WHAT DRIVES OUR PRODUCT" tone="primary" icon="compass-outline" theme={theme} />
        <Text style={{ fontSize: 22, fontWeight: '800', color: theme.text, marginTop: 10 }}>
          Built Around Trust, Speed, and Real Clarity
        </Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 16 }}>
          {ABOUT_PILLARS.map((item) => {
            const selected = activePillar === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setActivePillar(item.id)}
                style={[
                  {
                    width: isTwoCol ? '49%' : '100%',
                    backgroundColor: selected ? theme.surface : theme.surfaceAlt,
                    borderRadius: RADII.lg,
                    borderWidth: selected ? 1.5 : 1,
                    borderColor: selected ? theme.primary : theme.border,
                    padding: 18,
                    gap: 8,
                  },
                  selected && theme.shadow,
                  webCursor,
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
                  <Ionicons name={item.icon} size={19} color={theme.primary} />
                </View>
                <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{item.title}</Text>
                <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 19 }}>{item.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Milestones & Roadmap */}
      <Card theme={theme} padding={isWide ? 24 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border }}>
        <Badge label="PRODUCT ROADMAP" tone="indigo" icon="git-branch-outline" theme={theme} />
        <Text style={{ fontSize: 22, fontWeight: '800', color: theme.text, marginTop: 10, marginBottom: 16 }}>
          Where Finley Is Today &amp; What’s Next
        </Text>

        <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 14 }}>
          {MILESTONES.map((m) => (
            <View
              key={m.title}
              style={{
                flex: 1,
                backgroundColor: theme.surfaceAlt,
                borderRadius: RADII.lg,
                borderWidth: 1,
                borderColor: theme.border,
                padding: 16,
                gap: 10,
              }}
            >
              <Badge
                label={m.phase}
                tone={m.phase === 'LIVE NOW' ? 'success' : 'warning'}
                theme={theme}
              />
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{m.title}</Text>
              <View style={{ gap: 6 }}>
                {m.items.map((line) => (
                  <View key={line} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
                    <Ionicons name="checkmark-circle" size={14} color={theme.primary} style={{ marginTop: 2 }} />
                    <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1, lineHeight: 17 }}>{line}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

export function WebDownloadPage({ theme, onSignIn }) {
  const { isWide } = useResponsive();
  const [setupDevice, setSetupDevice] = useState('android'); // 'android' | 'ios' | 'desktop'

  const setupGuides = {
    android: {
      title: 'Android Phone & Tablet Setup (Direct APK)',
      steps: [
        '1. Scan the QR code above or tap Download APK to save the latest Finley build.',
        '2. Allow "Install from this source" when Android prompts for permission.',
        '3. Optional Auto-SMS on Android 13+: Open App Info → tap ⋮ (top right) → "Allow restricted settings" → Permissions → SMS → Allow.',
        '4. Prefer zero SMS permissions? Copy any bank SMS & tap "Read Copied SMS" inside Finley anytime.',
      ],
    },
    ios: {
      title: 'iPhone & iPad Setup (Safari Web App)',
      steps: [
        '1. Scan the QR code with your iPhone Camera to launch Finley instantly in Safari.',
        '2. Tap the Safari Share icon at the bottom of the screen.',
        '3. Tap "Add to Home Screen" so Finley runs full-screen with its app icon.',
        '4. Sign in with Google or Email to sync every transaction live with Web & Android.',
      ],
    },
    desktop: {
      title: 'Desktop & Laptop Workspace',
      steps: [
        '1. Click Open Web App to sign in with Email or Google — no installer needed.',
        '2. Enjoy wide analytics, Spend Pace lines, Category caps, and one-click PDF/Excel exports.',
        '3. Your entries stay synced in real time with your mobile devices.',
      ],
    },
  };

  const activeGuide = setupGuides[setupDevice];

  return (
    <View style={{ width: '100%', gap: 20 }}>
      <PageHeroBanner
        badge="SCAN, DOWNLOAD & USE"
        accentTitle="Scan once. Install & use anywhere."
        mutedTitle="Android APK, iPhone Web App, and Desktop synced in real time."
        subtitle="Point your phone camera at the QR code below or choose your device directly. Your release stays automatically up to date."
        theme={theme}
      />

      <WebDownloadHubCard theme={theme} onScrollToAuth={onSignIn} showVersionHistory />

      {/* Interactive Device Setup Guide */}
      <Card theme={theme} padding={isWide ? 24 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border, gap: 14 }}>
        <View style={{ flexDirection: isWide ? 'row' : 'column', justifyContent: 'space-between', alignItems: isWide ? 'center' : 'flex-start', gap: 12 }}>
          <View>
            <Badge label="QUICK SETUP GUIDE" tone="primary" icon="phone-portrait-outline" theme={theme} />
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text, marginTop: 8 }}>
              {activeGuide.title}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[
              { key: 'android', label: 'Android APK', icon: 'logo-android' },
              { key: 'ios', label: 'iPhone / iPad', icon: 'logo-apple' },
              { key: 'desktop', label: 'Desktop Web', icon: 'laptop-outline' },
            ].map((d) => {
              const active = setupDevice === d.key;
              return (
                <Pressable
                  key={d.key}
                  onPress={() => setSetupDevice(d.key)}
                  style={[
                    styles.filterPill,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Ionicons name={d.icon} size={14} color={active ? '#FFFFFF' : theme.textMuted} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          {activeGuide.steps.map((step) => (
            <View
              key={step}
              style={{
                padding: 12,
                borderRadius: RADII.md,
                backgroundColor: theme.surfaceAlt,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text style={{ fontSize: 13, color: theme.text, lineHeight: 19 }}>{step}</Text>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

const PLAN_COMPARE_ROWS = [
  { group: 'Limits & Sync', feat: 'Safe-to-Spend & Health Score Gauge', freeVal: 'Included Free', proVal: 'Included Pro' },
  { group: 'Limits & Sync', feat: 'Categories & Recurring Rules', freeVal: 'Up to 15 categories / 5 bills', proVal: 'Unlimited' },
  { group: 'Exports & Charts', feat: 'PDF & Excel Reports', freeVal: 'Current month preview & export', proVal: 'Any year + multi-period YoY comparison' },
  { group: 'Automation', feat: 'SMS Deduplication & Custom Mapping Rules', freeVal: 'Basic manual assist', proVal: 'Full automation & smart rules' },
  { group: 'Automation', feat: 'Overspend & Regret-Tag Early Warnings', freeVal: 'Basic alerts', proVal: 'Real-time smart insights' },
];

export function WebPlansPage({ theme, onSignIn, onOpenLegal }) {
  const { isWide } = useResponsive();
  const [featureGroup, setFeatureGroup] = useState('All');
  const groups = ['All', 'Automation', 'Exports & Charts', 'Limits & Sync'];

  const visibleRows = useMemo(
    () => (featureGroup === 'All' ? PLAN_COMPARE_ROWS : PLAN_COMPARE_ROWS.filter((r) => r.group === featureGroup)),
    [featureGroup]
  );

  return (
    <View style={{ width: '100%', gap: 20 }}>
      <PageHeroBanner
        badge="PLANS & ANNUAL DISCOUNT (33% OFF)"
        accentTitle="Simple pricing with real savings."
        mutedTitle="Start free forever, or save 33% on Annual Pro."
        subtitle="Track budgets, Safe-to-Spend, and monthly exports free forever. Upgrade to Finley Pro Annual (₹1,199/year instead of ₹1,788) to save ₹589 and unlock full automation."
        theme={theme}
      />

      <WebPlansSection theme={theme} onGetStarted={onSignIn} onOpenLegal={onOpenLegal} />

      <Card theme={theme} padding={isWide ? 24 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border }}>
        <View style={{ flexDirection: isWide ? 'row' : 'column', justifyContent: 'space-between', alignItems: isWide ? 'center' : 'flex-start', gap: 10, marginBottom: 14 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text }}>
            Compare Free vs Finley Pro
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {groups.map((g) => {
              const active = featureGroup === g;
              return (
                <Pressable
                  key={g}
                  onPress={() => setFeatureGroup(g)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? theme.primary : theme.textMuted }}>
                    {g}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          {visibleRows.map((row) => (
            <View
              key={row.feat}
              style={{
                flexDirection: isWide ? 'row' : 'column',
                justifyContent: 'space-between',
                gap: 8,
                padding: 13,
                borderRadius: RADII.md,
                backgroundColor: theme.surfaceAlt,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text style={{ flex: 1.3, fontSize: 13, fontWeight: '700', color: theme.text }}>{row.feat}</Text>
              <Text style={{ flex: 1, fontSize: 12.5, color: theme.textMuted }}>Free: {row.freeVal}</Text>
              <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.primary }}>Pro: {row.proVal}</Text>
            </View>
          ))}
        </View>
      </Card>
    </View>
  );
}

const CAREER_PIPELINE = ['OPEN', 'IN_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED'];

export function WebCareersPage({ theme }) {
  const [roles, setRoles] = useState(FALLBACK_ROLES);
  const [deptFilter, setDeptFilter] = useState('All');
  const [roleSearch, setRoleSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState(FALLBACK_ROLES[0]);
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [candidatePhone, setCandidatePhone] = useState('');
  const [candidateLink, setCandidateLink] = useState('');
  const [candidateNote, setCandidateNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);
  const [formErr, setFormErr] = useState('');

  // Candidate application status tracker
  const [trackCode, setTrackCode] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackErr, setTrackErr] = useState('');
  const [trackResult, setTrackResult] = useState(null);

  const { isDesktop, isWide } = useResponsive();

  useEffect(() => {
    let active = true;
    api
      .getCareerRoles()
      .then((res) => {
        if (active && Array.isArray(res?.roles) && res.roles.length > 0) {
          setRoles(res.roles);
          setSelectedRole((prev) => res.roles.find((r) => r.id === prev?.id) || res.roles[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const depts = useMemo(
    () => ['All', ...Array.from(new Set(roles.map((r) => r.dept).filter(Boolean)))],
    [roles]
  );

  const visibleRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return roles.filter((r) => {
      const deptMatch = deptFilter === 'All' || r.dept === deptFilter;
      const textMatch =
        !q ||
        String(r.title || '').toLowerCase().includes(q) ||
        String(r.summary || '').toLowerCase().includes(q) ||
        (r.skills || []).some((s) => String(s).toLowerCase().includes(q));
      return deptMatch && textMatch;
    });
  }, [roles, deptFilter, roleSearch]);

  async function submitApplication() {
    setFormErr('');
    if (!candidateName.trim()) {
      setFormErr('Please enter your full name.');
      return;
    }
    if (!candidateEmail.trim() || !candidateEmail.includes('@')) {
      setFormErr('Please enter a valid email address.');
      return;
    }
    if (!candidateNote.trim() || candidateNote.trim().length < 5) {
      setFormErr('Please share a short note about what you built (5+ chars).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.applyCareer({
        name: candidateName.trim(),
        email: candidateEmail.trim(),
        phone: candidatePhone.trim(),
        platform: 'web',
        subject: `Career Application: ${selectedRole.title}`,
        roleTitle: selectedRole.title,
        portfolioUrl: candidateLink.trim(),
        message: candidateNote.trim(),
      });
      setSubmittedApp({ code: res.ticketCode, role: selectedRole.title });
      setTrackCode(res.ticketCode || '');
      setTrackEmail(candidateEmail.trim());
      setCandidateName('');
      setCandidateEmail('');
      setCandidatePhone('');
      setCandidateLink('');
      setCandidateNote('');
    } catch (e) {
      setFormErr(e?.message || 'Could not submit application right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrackApplication() {
    setTrackErr('');
    setTrackResult(null);
    if (!trackCode.trim() || !trackEmail.trim()) {
      setTrackErr('Enter both your Application ID (e.g. JOB-123456) and Email.');
      return;
    }
    setTrackLoading(true);
    try {
      const res = await api.lookupCareerStatus(trackCode.trim(), trackEmail.trim());
      setTrackResult(res);
    } catch (e) {
      setTrackErr(e?.message || 'No matching application found for that ID and email.');
    } finally {
      setTrackLoading(false);
    }
  }

  return (
    <View style={{ width: '100%', gap: 20 }}>
      <PageHeroBanner
        badge="CAREERS AT FINLEY"
        accentTitle="Build calmer money software."
        mutedTitle="Small team, high ownership, and live tracking."
        subtitle="Explore open positions below, apply directly without external portals, and track your live interview pipeline status anytime with your Application ID."
        theme={theme}
      />

      <Card theme={theme} padding={isWide ? 24 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border, gap: 16 }}>
        <View style={{ flexDirection: isDesktop ? 'row' : 'column', justifyContent: 'space-between', alignItems: isDesktop ? 'center' : 'flex-start', gap: 12 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {depts.map((dept) => {
              const active = deptFilter === dept;
              return (
                <Pressable
                  key={dept}
                  onPress={() => setDeptFilter(dept)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                    {dept}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ width: isDesktop ? 280 : '100%' }}>
            <InputField
              placeholder="Filter by role or skill (e.g. React Native)..."
              value={roleSearch}
              onChangeText={setRoleSearch}
              theme={theme}
            />
          </View>
        </View>

        <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 18, alignItems: 'flex-start' }}>
          {/* Left: Interactive Role Cards */}
          <View style={{ flex: 1.05, width: '100%', gap: 12 }}>
            {visibleRoles.map((role) => {
              const isSelected = selectedRole?.id === role.id;
              return (
                <Pressable
                  key={role.id}
                  onPress={() => {
                    setSelectedRole(role);
                    setSubmittedApp(null);
                    setFormErr('');
                  }}
                  style={[
                    {
                      padding: 18,
                      borderRadius: RADII.lg,
                      backgroundColor: isSelected ? theme.surface : theme.surfaceAlt,
                      borderWidth: isSelected ? 1.5 : 1,
                      borderColor: isSelected ? theme.primary : theme.border,
                      gap: 9,
                    },
                    isSelected && theme.shadow,
                    webCursor,
                  ]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Badge label={role.dept} tone="indigo" theme={theme} />
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textSubtle }}>
                      {role.location} • {role.type}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>{role.title}</Text>
                  <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 18 }}>{role.summary}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    {role.compensation ? (
                      <Badge label={role.compensation} tone="success" theme={theme} />
                    ) : null}
                    {role.experience ? (
                      <Badge label={`Exp: ${role.experience}`} tone="neutral" theme={theme} />
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                    {(role.skills || []).map((sk) => (
                      <View
                        key={sk}
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 3,
                          borderRadius: 99,
                          backgroundColor: theme.surfaceAlt,
                          borderWidth: 1,
                          borderColor: theme.border,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted }}>{sk}</Text>
                      </View>
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* Right: Apply Form + Live Application Pipeline Tracker */}
          <View style={{ flex: 0.95, width: '100%', gap: 16 }}>
            <View
              style={{
                backgroundColor: theme.surfaceAlt,
                borderRadius: RADII.xl,
                borderWidth: 1,
                borderColor: theme.border,
                padding: 18,
                gap: 12,
              }}
            >
              <Badge label={`APPLYING FOR • ${String(selectedRole?.dept || '').toUpperCase()}`} tone="primary" theme={theme} />
              <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text }}>{selectedRole?.title}</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>
                {selectedRole?.location} • {selectedRole?.type}
                {selectedRole?.compensation ? ` • ${selectedRole.compensation}` : ''}
              </Text>

              <View style={{ gap: 6, marginTop: 2 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>What we look for:</Text>
                {(selectedRole?.requirements || []).map((req) => (
                  <View key={req} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
                    <Ionicons name="checkmark-circle" size={14} color={theme.primary} style={{ marginTop: 2 }} />
                    <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1, lineHeight: 17 }}>{req}</Text>
                  </View>
                ))}
              </View>

              {submittedApp ? (
                <AlertBanner
                  tone="success"
                  text={`Application saved! Reference ID: ${submittedApp.code} for ${submittedApp.role}. Track updates below anytime using this ID and your email.`}
                  onDismiss={() => setSubmittedApp(null)}
                  theme={theme}
                />
              ) : null}
              {formErr ? (
                <AlertBanner tone="error" text={formErr} onDismiss={() => setFormErr('')} theme={theme} />
              ) : null}

              <InputField label="Full Name" placeholder="Your full name" value={candidateName} onChangeText={setCandidateName} theme={theme} />
              <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
                <InputField
                  label="Email Address"
                  placeholder="you@example.com"
                  value={candidateEmail}
                  onChangeText={setCandidateEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  theme={theme}
                  style={{ flex: 1 }}
                />
                <InputField
                  label="Phone (Optional)"
                  placeholder="+91 ..."
                  value={candidatePhone}
                  onChangeText={setCandidatePhone}
                  keyboardType="phone-pad"
                  theme={theme}
                  style={{ flex: 0.8 }}
                />
              </View>
              <InputField
                label="GitHub / LinkedIn / Portfolio URL"
                placeholder="https://github.com/..."
                value={candidateLink}
                onChangeText={setCandidateLink}
                autoCapitalize="none"
                theme={theme}
              />
              <InputField
                label="Why Finley & what you’ve shipped"
                placeholder="Briefly share projects, impact, or relevant experience..."
                value={candidateNote}
                onChangeText={setCandidateNote}
                multiline
                theme={theme}
              />

              <AppButton
                title="Submit Application"
                icon="paper-plane-outline"
                variant="primary"
                loading={submitting}
                onPress={submitApplication}
                theme={theme}
              />
            </View>

            {/* Interactive Candidate Status Lookup */}
            <View
              style={{
                backgroundColor: theme.surface,
                borderRadius: RADII.xl,
                borderWidth: 1,
                borderColor: theme.border,
                padding: 18,
                gap: 10,
              }}
            >
              <Badge label="TRACK YOUR APPLICATION" tone="indigo" icon="search-outline" theme={theme} />
              <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>
                Check Application Response &amp; Stage
              </Text>
              <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 17 }}>
                Enter your Application ID (e.g. JOB-123456) and email to see whether you are Under Review, Shortlisted, in Interview, or Offered—plus feedback from our team.
              </Text>

              {trackErr ? (
                <AlertBanner tone="error" text={trackErr} onDismiss={() => setTrackErr('')} theme={theme} />
              ) : null}

              <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
                <InputField
                  label="Application ID"
                  placeholder="JOB-123456"
                  value={trackCode}
                  onChangeText={setTrackCode}
                  autoCapitalize="characters"
                  theme={theme}
                  style={{ flex: 0.9 }}
                />
                <InputField
                  label="Email Used"
                  placeholder="you@example.com"
                  value={trackEmail}
                  onChangeText={setTrackEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  theme={theme}
                  style={{ flex: 1.1 }}
                />
              </View>

              <AppButton
                title="Check Application Status"
                icon="refresh-outline"
                variant="outline"
                loading={trackLoading}
                onPress={handleTrackApplication}
                theme={theme}
              />

              {trackResult ? (
                <View
                  style={{
                    marginTop: 6,
                    padding: 14,
                    borderRadius: RADII.md,
                    backgroundColor: theme.surfaceAlt,
                    borderWidth: 1,
                    borderColor: theme.primary,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>
                      {trackResult.ticketCode} • {trackResult.roleTitle || trackResult.subject}
                    </Text>
                    <Badge
                      label={trackResult.status}
                      tone={
                        trackResult.status === 'OFFERED' || trackResult.status === 'SHORTLISTED'
                          ? 'success'
                          : trackResult.status === 'REJECTED' || trackResult.status === 'CLOSED'
                            ? 'danger'
                            : 'indigo'
                      }
                      theme={theme}
                    />
                  </View>

                  {/* 5-Stage Pipeline Visual Bar */}
                  <View style={{ flexDirection: 'row', gap: 4, marginTop: 2 }}>
                    {CAREER_PIPELINE.map((st, idx) => {
                      const currIdx = Math.max(0, CAREER_PIPELINE.indexOf(trackResult.status));
                      const active = trackResult.status !== 'REJECTED' && trackResult.status !== 'CLOSED' && idx <= currIdx;
                      return (
                        <View key={st} style={{ flex: 1, gap: 4 }}>
                          <View
                            style={{
                              height: 5,
                              borderRadius: 99,
                              backgroundColor: active ? theme.primary : theme.border,
                            }}
                          />
                          <Text style={{ fontSize: 9.5, fontWeight: '700', color: active ? theme.primary : theme.textSubtle, textAlign: 'center' }} numberOfLines={1}>
                            {st.replace('_', ' ')}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.text, marginTop: 2 }}>
                    {trackResult.adminNotes
                      ? `Hiring Team Response: ${trackResult.adminNotes}`
                      : 'Received and queued with the Finley hiring team — check back soon.'}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </Card>
    </View>
  );
}

export function WebContactPage({ theme, onSignIn, onOpenLegal }) {
  const [customerStatus, setCustomerStatus] = useState('EXISTING_USER');
  const [inquiryType, setInquiryType] = useState('EXISTING_CUSTOMER_ISSUE');
  const [urgency, setUrgency] = useState('Normal');
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [platform, setPlatform] = useState('android');
  const [appVersion, setAppVersion] = useState(ENV_CONFIG.appVersion || '1.0.5');
  const [issueDate, setIssueDate] = useState(() => getIsoDateOffset(0));
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState(null);
  const [err, setErr] = useState('');

  const [lookupCode, setLookupCode] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupErr, setLookupErr] = useState('');

  const { isDesktop, isWide } = useResponsive();
  const showIssueContext =
    customerStatus === 'EXISTING_USER' ||
    ['EXISTING_CUSTOMER_ISSUE', 'BUG_REPORT', 'SMS_PARSING_ISSUE', 'BILLING_PRO'].includes(inquiryType);

  function applyQuickTemplate(tpl) {
    setInquiryType(tpl.type);
    setCustomerStatus(tpl.status);
    setPlatform(tpl.platform);
    setSubject(tpl.subject);
    setMessage(tpl.message);
    setErr('');
  }

  async function submitTicket() {
    setErr('');
    if (!senderName.trim()) {
      setErr('Please enter your name.');
      return;
    }
    if (!senderEmail.trim() || !senderEmail.includes('@')) {
      setErr('Please enter a valid email address so we can index your ticket.');
      return;
    }
    if (!subject.trim()) {
      setErr('Please add a short subject line.');
      return;
    }
    if (!message.trim() || message.trim().length < 5) {
      setErr('Please describe your issue or question (5+ characters).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitPublicInquiry({
        inquiryType,
        customerStatus,
        name: senderName.trim(),
        email: senderEmail.trim(),
        phone: senderPhone.trim(),
        platform,
        appVersion: appVersion.trim(),
        issueDate: showIssueContext ? issueDate.trim() : '',
        subject: urgency === 'High' ? `[URGENT] ${subject.trim()}` : subject.trim(),
        message: message.trim(),
      });
      setCreatedTicket(res);
      setLookupCode(res.ticketCode || '');
      setLookupEmail(senderEmail.trim());
      setSubject('');
      setMessage('');
    } catch (e) {
      setErr(e?.message || 'Could not save your inquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function checkTicketStatus() {
    setLookupErr('');
    setLookupResult(null);
    if (!lookupCode.trim() || !lookupEmail.trim()) {
      setLookupErr('Enter both Ticket ID and Email Address.');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await api.lookupPublicInquiry(lookupCode.trim(), lookupEmail.trim());
      setLookupResult(res);
    } catch (e) {
      setLookupErr(e?.message || 'Ticket not found for that code and email.');
    } finally {
      setLookupLoading(false);
    }
  }

  const ticketStep =
    lookupResult?.status === 'RESOLVED' || lookupResult?.status === 'CLOSED'
      ? 2
      : lookupResult?.status === 'IN_REVIEW'
        ? 1
        : 0;

  return (
    <View style={{ width: '100%', gap: 20 }}>
      <PageHeroBanner
        badge="HELP & ISSUE DESK"
        accentTitle="Report an issue or ask anything."
        mutedTitle="Instant Ticket ID & live progress — no email server required."
        subtitle="Existing users can report a bank SMS issue, Pro billing question, or bug with the exact issue date and device—and track live resolution notes right here."
        theme={theme}
      />

      <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: 18, alignItems: 'flex-start' }}>
        {/* Left: Interactive Issue Desk */}
        <Card theme={theme} padding={isWide ? 24 : 16} style={{ flex: 1.2, width: '100%', borderRadius: RADII.xl, borderColor: theme.border }}>
          <Badge label="STEP 1 • CHOOSE TOPIC OR QUICK TEMPLATE" tone="primary" icon="construct-outline" theme={theme} />
          <Text style={{ fontSize: 19, fontWeight: '800', color: theme.text, marginTop: 10, marginBottom: 4 }}>
            Submit Support Issue or Enquiry
          </Text>
          <Text style={{ fontSize: 12.5, color: theme.textMuted, marginBottom: 14 }}>
            Pick a quick template to prefill fields, or select a category below.
          </Text>

          {/* One-Tap Quick Issue Templates */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
            {QUICK_ISSUE_TEMPLATES.map((tpl) => (
              <Pressable
                key={tpl.label}
                onPress={() => applyQuickTemplate(tpl)}
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 99,
                    backgroundColor: theme.primarySoft,
                    borderWidth: 1,
                    borderColor: theme.primary,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="flash" size={12} color={theme.primary} />
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.primary }}>{tpl.label}</Text>
              </Pressable>
            ))}
          </View>

          {createdTicket ? (
            <AlertBanner
              tone="success"
              text={`Saved cleanly! Ticket ID: ${createdTicket.ticketCode}. Use the live tracker on the right anytime to read team replies.`}
              onDismiss={() => setCreatedTicket(null)}
              theme={theme}
              style={{ marginBottom: 12 }}
            />
          ) : null}
          {err ? (
            <AlertBanner
              tone="error"
              text={err}
              onDismiss={() => setErr('')}
              theme={theme}
              style={{ marginBottom: 12 }}
            />
          ) : null}

          <View style={{ gap: 14 }}>
            {/* Existing vs New + Urgency */}
            <View style={{ flexDirection: isWide ? 'row' : 'column', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSubtle, marginBottom: 6 }}>
                  CUSTOMER STATUS
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {[
                    { key: 'EXISTING_USER', label: 'Existing User' },
                    { key: 'NEW_VISITOR', label: 'New Visitor' },
                  ].map((opt) => {
                    const active = customerStatus === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setCustomerStatus(opt.key)}
                        style={[
                          styles.filterPill,
                          {
                            backgroundColor: active ? theme.primary : theme.surfaceAlt,
                            borderColor: active ? theme.primary : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSubtle, marginBottom: 6 }}>
                  PRIORITY
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {['Normal', 'High'].map((u) => {
                    const active = urgency === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => setUrgency(u)}
                        style={[
                          styles.filterPill,
                          {
                            backgroundColor: active ? (u === 'High' ? '#BE123C' : theme.primary) : theme.surfaceAlt,
                            borderColor: active ? (u === 'High' ? '#BE123C' : theme.primary) : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                          {u}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Visual Issue Category Tiles */}
            <View>
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSubtle, marginBottom: 6 }}>
                SELECT TOPIC
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {INQUIRY_CARDS.map((t) => {
                  const active = inquiryType === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() => setInquiryType(t.key)}
                      style={[
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          paddingHorizontal: 11,
                          paddingVertical: 8,
                          borderRadius: RADII.md,
                          backgroundColor: active ? t.bg : theme.surfaceAlt,
                          borderWidth: active ? 1.5 : 1,
                          borderColor: active ? t.tint : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Ionicons name={t.icon} size={14} color={active ? t.tint : theme.textMuted} />
                      <Text style={{ fontSize: 12, fontWeight: active ? '700' : '600', color: active ? t.tint : theme.text }}>
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 12 }}>
              <InputField label="Full Name" placeholder="Aman Verma" value={senderName} onChangeText={setSenderName} theme={theme} style={{ flex: 1 }} />
              <InputField
                label={customerStatus === 'EXISTING_USER' ? 'Registered Account Email' : 'Email Address'}
                placeholder="you@example.com"
                value={senderEmail}
                onChangeText={setSenderEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                theme={theme}
                style={{ flex: 1 }}
              />
            </View>

            {showIssueContext ? (
              <>
                <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 12 }}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <InputField
                      label="Date Issue Happened (YYYY-MM-DD)"
                      placeholder="2026-12-16"
                      value={issueDate}
                      onChangeText={setIssueDate}
                      theme={theme}
                    />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {[
                        { label: 'Today', val: getIsoDateOffset(0) },
                        { label: 'Yesterday', val: getIsoDateOffset(-1) },
                        { label: '2 Days Ago', val: getIsoDateOffset(-2) },
                      ].map((d) => (
                        <Pressable
                          key={d.label}
                          onPress={() => setIssueDate(d.val)}
                          style={[
                            {
                              paddingHorizontal: 10,
                              paddingVertical: 4,
                              borderRadius: 99,
                              backgroundColor: issueDate === d.val ? theme.primarySoft : theme.surfaceAlt,
                              borderWidth: 1,
                              borderColor: issueDate === d.val ? theme.primary : theme.border,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary }}>{d.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <InputField
                    label="App Version (Optional)"
                    placeholder="1.0.5"
                    value={appVersion}
                    onChangeText={setAppVersion}
                    theme={theme}
                    style={{ flex: 0.7 }}
                  />
                </View>

                <View>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSubtle, marginBottom: 6 }}>
                    DEVICE / PLATFORM
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {['android', 'web', 'tablet', 'ios'].map((pf) => {
                      const active = platform === pf;
                      return (
                        <Pressable
                          key={pf}
                          onPress={() => setPlatform(pf)}
                          style={[
                            styles.filterPill,
                            {
                              backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                              borderColor: active ? theme.primary : theme.border,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? theme.primary : theme.text }}>
                            {pf.toUpperCase()}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </>
            ) : null}

            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 12 }}>
              <InputField
                label="Subject / Short Summary"
                placeholder="e.g. HDFC SMS debit not mapped on Dec 15"
                value={subject}
                onChangeText={setSubject}
                theme={theme}
                style={{ flex: 1.3 }}
              />
              <InputField
                label="Phone (Optional)"
                placeholder="+91 ..."
                value={senderPhone}
                onChangeText={setSenderPhone}
                keyboardType="phone-pad"
                theme={theme}
                style={{ flex: 0.7 }}
              />
            </View>

            <InputField
              label="Full Details"
              placeholder="Describe what happened, expected behavior, or question..."
              value={message}
              onChangeText={setMessage}
              multiline
              theme={theme}
            />

            <AppButton
              title="Submit Ticket to Support Inbox"
              icon="send-outline"
              variant="primary"
              loading={submitting}
              onPress={submitTicket}
              theme={theme}
            />
          </View>
        </Card>

        {/* Right: Visual Ticket Tracker + Policy Quick Links */}
        <View style={{ flex: 0.85, width: '100%', gap: 16 }}>
          <Card theme={theme} padding={isWide ? 22 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border }}>
            <Badge label="CHECK TICKET STATUS" tone="indigo" icon="search-outline" theme={theme} />
            <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text, marginTop: 10, marginBottom: 4 }}>
              Live Ticket Progress &amp; Reply
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginBottom: 12, lineHeight: 17 }}>
              Enter your Ticket ID and email to inspect progress and read resolution notes from the team.
            </Text>

            {lookupErr ? (
              <AlertBanner
                tone="error"
                text={lookupErr}
                onDismiss={() => setLookupErr('')}
                theme={theme}
                style={{ marginBottom: 10 }}
              />
            ) : null}

            <View style={{ gap: 10 }}>
              <InputField
                label="Ticket ID"
                placeholder="SUP-123456"
                value={lookupCode}
                onChangeText={setLookupCode}
                autoCapitalize="characters"
                theme={theme}
              />
              <InputField
                label="Email Used on Ticket"
                placeholder="you@example.com"
                value={lookupEmail}
                onChangeText={setLookupEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                theme={theme}
              />
              <AppButton
                title="Check Ticket Status"
                icon="refresh-outline"
                variant="outline"
                loading={lookupLoading}
                onPress={checkTicketStatus}
                theme={theme}
              />
            </View>

            {lookupResult ? (
              <View
                style={{
                  marginTop: 14,
                  padding: 13,
                  borderRadius: RADII.md,
                  backgroundColor: theme.surfaceAlt,
                  borderWidth: 1,
                  borderColor: theme.primary,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>{lookupResult.ticketCode}</Text>
                  <Badge
                    label={lookupResult.status}
                    tone={ticketStep === 2 ? 'success' : ticketStep === 1 ? 'indigo' : 'warning'}
                    theme={theme}
                  />
                </View>

                {/* 3-Step Visual Progress Bar */}
                <View style={{ flexDirection: 'row', gap: 5 }}>
                  {['Submitted', 'In Review', 'Resolved'].map((lbl, idx) => (
                    <View key={lbl} style={{ flex: 1, gap: 3 }}>
                      <View
                        style={{
                          height: 4,
                          borderRadius: 99,
                          backgroundColor: idx <= ticketStep ? theme.primary : theme.border,
                        }}
                      />
                      <Text style={{ fontSize: 10, fontWeight: '600', color: idx <= ticketStep ? theme.primary : theme.textSubtle, textAlign: 'center' }}>
                        {lbl}
                      </Text>
                    </View>
                  ))}
                </View>

                {lookupResult.issueDate ? (
                  <Text style={{ fontSize: 11.5, color: theme.textMuted }}>
                    Issue Date: {lookupResult.issueDate} • {String(lookupResult.platform || '').toUpperCase()}
                  </Text>
                ) : null}
                <Text style={{ fontSize: 12, fontWeight: '600', color: theme.text }}>
                  {lookupResult.adminNotes ? `Team Reply: ${lookupResult.adminNotes}` : 'Queued for team review — check back soon.'}
                </Text>
              </View>
            ) : null}
          </Card>

          <Card theme={theme} padding={isWide ? 22 : 16} style={{ borderRadius: RADII.xl, borderColor: theme.border, gap: 10 }}>
            <Badge label="PRIVACY & POLICIES" tone="success" icon="lock-closed-outline" theme={theme} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>
              Direct Database Support &amp; Policies
            </Text>
            <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 19 }}>
              Every support ticket saves securely in PostgreSQL and shows inside the Admin Support Inbox without needing any email relay.
            </Text>
            {onOpenLegal ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <AppButton
                  title="Privacy Policy"
                  icon="shield-checkmark-outline"
                  variant="outline"
                  onPress={() => onOpenLegal('privacy')}
                  theme={theme}
                />
                <AppButton
                  title="Terms & Billing"
                  icon="document-text-outline"
                  variant="outline"
                  onPress={() => onOpenLegal('terms', 'billing')}
                  theme={theme}
                />
              </View>
            ) : null}
            <AppButton title="Sign In to Workspace" icon="log-in-outline" variant="primary" onPress={onSignIn} theme={theme} />
          </Card>
        </View>
      </View>
    </View>
  );
}

export function WebFooter({ theme, onNavigate, onSignIn, onOpenLegal }) {
  const { isDesktop, isWide } = useResponsive();
  const [openGroups, setOpenGroups] = useState({ PRODUCT: true, COMPANY: false, LEGAL: false });
  const toggleGroup = (k) => setOpenGroups((prev) => ({ ...prev, [k]: !prev[k] }));

  const linkGroups = [
    {
      id: 'PRODUCT',
      title: 'Product',
      items: [
        { key: 'home', label: 'Home & Live Tour', onPress: () => onNavigate('home') },
        { key: 'download', label: 'Scan, Download & Use', onPress: () => onNavigate('download') },
        { key: 'plans', label: 'Plans (1M • 3M • 6M • 12M)', onPress: () => onNavigate('plans') },
      ],
    },
    {
      id: 'COMPANY',
      title: 'Company',
      items: [
        { key: 'about', label: 'About Finley', onPress: () => onNavigate('about') },
        { key: 'careers', label: 'Careers & Status', onPress: () => onNavigate('careers') },
        { key: 'contact', label: 'Help & Issue Desk', onPress: () => onNavigate('contact') },
      ],
    },
    {
      id: 'LEGAL',
      title: 'Legal & Policies',
      items: [
        { key: 'terms', label: 'Terms & Conditions', onPress: () => onOpenLegal?.('terms') },
        { key: 'privacy', label: 'Privacy Policy', onPress: () => onOpenLegal?.('privacy') },
        { key: 'billing', label: 'Non-Refundable Billing Policy', onPress: () => onOpenLegal?.('terms', 'billing') },
      ],
    },
  ];

  return (
    <View
      style={{
        width: '100%',
        backgroundColor: '#F5F5F7',
        borderTopWidth: 1,
        borderTopColor: '#D2D2D7',
        paddingHorizontal: isDesktop ? 36 : 16,
        paddingVertical: isWide ? 32 : 20,
        gap: 20,
      }}
    >
      {/* Top Action Banner Strip */}
      <View
        style={{
          width: '100%',
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          borderWidth: 1,
          borderColor: '#E5E5EA',
          padding: isWide ? 22 : 16,
          flexDirection: isDesktop ? 'row' : 'column',
          alignItems: isDesktop ? 'center' : 'flex-start',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <View style={{ flex: isDesktop ? 1 : undefined, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <FinleyLogo size={30} />
            <View>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#1D1D1F', letterSpacing: -0.2 }}>
                {ENV_CONFIG.appName}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#103A30' }}>
                Android • iOS Safari App • Tablet • Desktop Web
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 12.5, color: '#6E6E73', lineHeight: 18, maxWidth: 460 }}>
            Smart daily Safe-to-Spend budgeting, automatic Android bank SMS capture, recurring SIPs, and clean PDF/Excel exports.
          </Text>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: isDesktop ? 'auto' : '100%' }}>
          <Pressable
            onPress={onSignIn}
            style={[
              {
                flex: isDesktop ? undefined : 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: '#103A30',
                paddingHorizontal: 18,
                paddingVertical: 11,
                borderRadius: 99,
              },
              webCursor,
            ]}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>Open Workspace</Text>
            <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => onNavigate('download')}
            style={[
              {
                flex: isDesktop ? undefined : 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: '#F5F5F7',
                borderWidth: 1,
                borderColor: '#D2D2D7',
                paddingHorizontal: 16,
                paddingVertical: 11,
                borderRadius: 99,
              },
              webCursor,
            ]}
          >
            <Ionicons name="qr-code-outline" size={14} color="#1D1D1F" />
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#1D1D1F' }}>Get App</Text>
          </Pressable>
        </View>
      </View>

      {/* Links Matrix (Desktop: 3 Columns | Mobile: Clean Collapsible Apple Accordions) */}
      {isDesktop ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 24, paddingHorizontal: 4 }}>
          {linkGroups.map((grp) => (
            <View key={grp.id} style={{ flex: 1, gap: 9 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#86868B', letterSpacing: 0.6 }}>
                {grp.title.toUpperCase()}
              </Text>
              {grp.items.map((item) => (
                <Pressable key={item.key} onPress={item.onPress} style={webCursor}>
                  {({ hovered }) => (
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '500',
                        color: '#424245',
                        textDecorationLine: hovered ? 'underline' : 'none',
                      }}
                    >
                      {item.label}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      ) : (
        <View style={{ width: '100%' }}>
          {linkGroups.map((grp, idx) => {
            const expanded = Boolean(openGroups[grp.id]);
            return (
              <View
                key={grp.id}
                style={{
                  borderTopWidth: idx === 0 ? 1 : 0,
                  borderBottomWidth: 1,
                  borderColor: '#E5E5EA',
                }}
              >
                <Pressable
                  onPress={() => toggleGroup(grp.id)}
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 13,
                      paddingHorizontal: 2,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#1D1D1F', letterSpacing: 0.2 }}>
                    {grp.title}
                  </Text>
                  <Ionicons
                    name={expanded ? 'remove-outline' : 'add-outline'}
                    size={17}
                    color="#6E6E73"
                  />
                </Pressable>
                {expanded ? (
                  <View style={{ paddingBottom: 12, paddingLeft: 4, gap: 10 }}>
                    {grp.items.map((item) => (
                      <Pressable
                        key={item.key}
                        onPress={item.onPress}
                        style={[{ paddingVertical: 2 }, webCursor]}
                      >
                        <Text style={{ fontSize: 13, fontWeight: '500', color: '#424245' }}>
                          {item.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* Bottom Legal & Platform Copyright Bar */}
      <View
        style={{
          borderTopWidth: isDesktop ? 1 : 0,
          borderTopColor: '#E5E5EA',
          paddingTop: isDesktop ? 14 : 2,
          flexDirection: isWide ? 'row' : 'column',
          justifyContent: 'space-between',
          alignItems: isWide ? 'center' : 'flex-start',
          gap: 8,
        }}
      >
        <Text style={{ fontSize: 11.5, color: '#86868B' }}>
          Copyright © 2026 {ENV_CONFIG.appName}. All rights reserved.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <Pressable onPress={() => onOpenLegal?.('privacy')} style={webCursor}>
            <Text style={{ fontSize: 11.5, fontWeight: '500', color: '#424245' }}>Privacy Policy</Text>
          </Pressable>
          <Text style={{ fontSize: 11, color: '#C7C7CC' }}>|</Text>
          <Pressable onPress={() => onOpenLegal?.('terms')} style={webCursor}>
            <Text style={{ fontSize: 11.5, fontWeight: '500', color: '#424245' }}>Terms of Use</Text>
          </Pressable>
          <Text style={{ fontSize: 11, color: '#C7C7CC' }}>|</Text>
          <Pressable onPress={() => onNavigate('contact')} style={webCursor}>
            <Text style={{ fontSize: 11.5, fontWeight: '500', color: '#424245' }}>Support</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
});
