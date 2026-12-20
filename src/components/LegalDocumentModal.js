import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ENV_CONFIG } from '../config/env';
import { RADII, useResponsive, webCursor } from '../theme';
import { useWebModalBehavior } from './BottomSheet';
import { FinleyLogo } from './ui/FinleyLogo';

const EFFECTIVE_DATE = 'December 16, 2026';

const TONES = {
  emerald: { accent: '#047857', bg: '#ECFDF5', border: '#A7F3D0' },
  blue: { accent: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE' },
  teal: { accent: '#0F766E', bg: '#F0FDFA', border: '#99F6E4' },
  violet: { accent: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE' },
  sky: { accent: '#0369A1', bg: '#F0F9FF', border: '#BAE6FD' },
  rose: { accent: '#BE123C', bg: '#FFF1F2', border: '#FECDD3' },
  amber: { accent: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  indigo: { accent: '#4338CA', bg: '#EEF2FF', border: '#C7D2FE' },
};

const TERMS_SECTIONS = [
  {
    num: '1',
    shortLabel: 'Acceptance',
    tone: 'emerald',
    title: 'Acceptance of Terms & Eligibility',
    points: [
      {
        heading: 'Binding Agreement',
        body: 'By downloading, installing, browsing, signing in, creating an account, or using Finley across Android, iOS Web, Tablet, or Desktop Web, you agree to these Terms & Conditions and our Privacy Policy.',
      },
      {
        heading: 'Age & Legal Capacity',
        body: 'You confirm that you are at least 18 years old and legally competent to enter into a binding agreement. If you disagree with any clause—including login rules or non-refundable billing—discontinue using Finley immediately.',
      },
    ],
  },
  {
    num: '2',
    shortLabel: 'Login & Sign-In',
    tone: 'blue',
    title: 'Account Registration, Login & Sign-In Security',
    points: [
      {
        heading: 'Account Registration',
        body: 'You may sign up using a valid email and password or authenticate via Google Sign-In. You agree to provide accurate full name, email, and contact phone details (when needed for billing prefill).',
      },
      {
        heading: 'Session & Credential Safety',
        body: 'Sessions use encrypted Bearer authentication tokens. You are solely responsible for protecting your password, device lock-screen PIN/biometrics, and preventing unauthorized access to your signed-in devices.',
      },
      {
        heading: 'Single-User Fair Use',
        body: 'Accounts are personal and non-transferable. Scraping, credential sharing, brute-force attempts, API tampering, or APK modification may result in immediate account suspension.',
      },
    ],
  },
  {
    num: '3',
    shortLabel: 'Tools & Advice',
    tone: 'teal',
    title: 'Financial Tools & Non-Advisory Disclaimer',
    points: [
      {
        heading: 'Automated Calculations',
        body: 'Safe-to-Spend limits, Spend Pace charts, Financial Health Scores (0–100), EOM forecasts, Recurring SIP reminders, and PDF/Excel exports are computed strictly from the data logged in your workspace.',
      },
      {
        heading: 'No Investment or Tax Advice',
        body: 'Finley is NOT a bank, NBFC, SEBI-registered advisor, or Chartered Accountant. Always verify loan EMIs, tax obligations, and investment decisions independently.',
      },
    ],
  },
  {
    num: '4',
    shortLabel: 'Auto SMS & APK',
    tone: 'violet',
    title: 'Android Bank SMS Capture & Direct APK Updates',
    points: [
      {
        heading: 'Opt-In SMS Parsing',
        body: 'On Android, granting SMS permission (or enabling Android restricted settings once for direct APKs) allows automated capture of debit, UPI, card, ATM, and SIP alerts.',
      },
      {
        heading: 'Duplicate & Failed Txn Guard',
        body: 'Finley filters non-financial messages, ignores failed/reversed UPI alerts, and merges duplicate SMS notifications within a short window, though users should periodically review category mappings.',
      },
      {
        heading: 'Optional & Mandatory Updates',
        body: 'Direct APK builds served from /download/android or /download/auto may display optional or mandatory security update prompts inside the app.',
      },
    ],
  },
  {
    num: '5',
    shortLabel: 'Payments & Pro',
    tone: 'sky',
    title: 'Subscriptions, Pricing & Payment Checkout',
    points: [
      {
        heading: 'Free vs Finley Pro Plans',
        body: 'Core budgeting is free. Paid Finley Pro plans (such as Finley Pro Annual at ₹1,199.00, taxes/GST included unless noted at checkout) unlock unlimited categories, automated SMS rules, and multi-year comparison exports.',
      },
      {
        heading: 'PCI-DSS Gateway Processing',
        body: 'Payments run through Razorpay (supporting UPI, Cards, Net Banking, and Wallets). Finley never stores raw card numbers, CVV codes, ATM PINs, or UPI PINs.',
      },
      {
        heading: 'Instant Verification',
        body: 'Pro entitlement activates once server-side payment verification completes. Always confirm your Name, Email, and 10-digit Phone before paying.',
      },
    ],
  },
  {
    num: '6',
    shortLabel: 'Non-Refundable Billing',
    tone: 'rose',
    highlight: true,
    title: 'Strict Non-Refundable Billing, Cancellation & Chargebacks',
    points: [
      {
        heading: 'All Payments Final & Non-Refundable',
        body: 'Once a subscription payment succeeds and Finley Pro access is activated, all fees (Monthly or Annual ₹1,199.00) are 100% NON-REFUNDABLE and NON-RETURNABLE.',
      },
      {
        heading: 'No Partial or Prorated Refunds',
        body: 'No full or partial refunds, credits, or cashbacks are granted for unused subscription months, change of mind, device switches, or uncancelled renewals.',
      },
      {
        heading: 'Cancelling Future Auto-Renewal',
        body: 'You may cancel future renewal anytime inside Membership & Plans. Pro features remain active until the end of your current paid cycle before returning to the Free tier.',
      },
      {
        heading: 'Sole Exception — Duplicate Debit or Failed Activation',
        body: 'If debited twice for the same Order ID or debited without Pro unlocking, first tap "Verify Payment Status" in Checkout. If unresolved, raise a "Pro Billing & Payment" ticket on the Contact page within 7 days with your Order ID & Issue Date.',
      },
      {
        heading: 'Chargeback Abuse',
        body: 'Filing unwarranted chargebacks after receiving active Pro services violates these Terms and results in immediate account suspension.',
      },
    ],
  },
  {
    num: '7',
    shortLabel: 'Exports & Tickets',
    tone: 'amber',
    title: 'Report Exports & Ticket-Based Support',
    points: [
      {
        heading: 'PDF & Excel Snapshots',
        body: 'Exported PDF and Excel files reflect workspace figures at download time and are provided for personal record-keeping.',
      },
      {
        heading: 'Direct Support Without Email Servers',
        body: 'Inquiries, bug reports, billing disputes, privacy requests, and career applications save directly into Finley’s PostgreSQL Support Inbox and can be tracked using Ticket ID + Email.',
      },
    ],
  },
  {
    num: '8',
    shortLabel: 'IP & Liability',
    tone: 'indigo',
    title: 'Intellectual Property, Liability & Governing Law',
    points: [
      {
        heading: 'Ownership',
        body: 'Finley’s trademarks, brand logo, UI screens, charts, and code remain Finley’s exclusive intellectual property under a personal, revocable license.',
      },
      {
        heading: 'Liability Cap',
        body: 'Service is provided "as is". Aggregate liability is strictly capped at subscription fees paid by you to Finley in the preceding 12 months (or ₹0 for Free users).',
      },
      {
        heading: 'Governing Law & Changes',
        body: 'Governed by the laws of India. Revised Terms take effect on the Effective Date above; continued use confirms acceptance.',
      },
    ],
  },
];

const PRIVACY_SECTIONS = [
  {
    num: '1',
    shortLabel: 'Scope',
    tone: 'emerald',
    title: 'Overview & Scope of Policy',
    points: [
      {
        heading: 'Multi-Platform Coverage',
        body: 'This Privacy Policy explains how Finley collects, uses, secures, and lets you delete personal and financial data across Android APK, iOS Web App, Tablet, and Desktop Web.',
      },
    ],
  },
  {
    num: '2',
    shortLabel: 'Data Collected',
    tone: 'blue',
    title: 'Information We Collect',
    points: [
      {
        heading: 'Account & Identity',
        body: 'Full name, email address, optional phone number (for Razorpay billing prefill), Google/Firebase UID, and currency preference.',
      },
      {
        heading: 'Financial Ledger Data',
        body: 'Monthly salary target, budgets, expenses, investments, merchants, payment modes (UPI, Card, NetBanking, Cash), notes, split tags, mood tags, and recurring SIP rules.',
      },
      {
        heading: 'Optional Android SMS Alerts',
        body: 'Only if explicitly enabled by you on Android, Finley parses transaction SMS alerts for amount, merchant/VPA, masked account digits (XX1234), reference ID, and timestamp—ignoring personal chats.',
      },
      {
        heading: 'Payment Metadata Only',
        body: 'Plan code, Razorpay Order ID, verification status, and expiry date. We NEVER store raw credit/debit card numbers, CVVs, or UPI PINs.',
      },
      {
        heading: 'Support Tickets & Timezone Data',
        body: 'Contact/career submissions (issue date, platform, version, message) and standardized UTC timestamps localized cleanly to your timezone worldwide.',
      },
    ],
  },
  {
    num: '3',
    shortLabel: 'How Used',
    tone: 'teal',
    title: 'How Your Data Is Used',
    points: [
      {
        heading: 'Live Budgeting & Sync',
        body: 'Compute Safe-to-Spend, Spend Pace, Health Score, and sync ledgers seamlessly across your signed-in devices.',
      },
      {
        heading: 'Automation & Privacy Controls',
        body: 'Deduplicate SMS debits, verify Pro subscriptions, generate PDF/Excel reports, send reminders (honoring Quiet Hours & Lock-Screen Amount Hiding), and resolve Support Tickets.',
      },
    ],
  },
  {
    num: '4',
    shortLabel: 'Zero Data Selling',
    tone: 'rose',
    highlight: true,
    title: 'Strict Zero Data-Selling Promise',
    points: [
      {
        heading: 'No Ad Networks or Data Brokers',
        body: 'Finley NEVER sells, rents, licenses, or trades your personal identity, balances, or transaction history to advertisers, credit agencies, or third-party lenders.',
      },
    ],
  },
  {
    num: '5',
    shortLabel: 'Third Parties',
    tone: 'violet',
    title: 'Trusted Sub-Processors & Permissions',
    points: [
      {
        heading: 'Infrastructure Partners',
        body: 'Encrypted PostgreSQL & cloud hosting, Google Firebase Authentication & FCM Push, and Razorpay (PCI-DSS compliant billing).',
      },
      {
        heading: 'Revocable Android SMS & Push',
        body: 'Turn off Auto SMS or push alerts anytime in Finley Settings or Android App Permissions—or use zero-permission clipboard SMS reading.',
      },
    ],
  },
  {
    num: '6',
    shortLabel: 'Security & Retention',
    tone: 'amber',
    title: 'Encryption, Storage & Retention',
    points: [
      {
        heading: 'Security Standards',
        body: 'All traffic uses 256-bit HTTPS/TLS encryption, passwords are salted and hashed, and API endpoints enforce authenticated per-user ownership checks.',
      },
      {
        heading: 'Retention Period',
        body: 'Data remains while your account is active; billing logs and resolved support tickets may be retained to satisfy Indian tax, audit, and anti-fraud obligations.',
      },
    ],
  },
  {
    num: '7',
    shortLabel: 'Your Rights',
    tone: 'indigo',
    title: 'Your Rights, Deletion & Minors Policy',
    points: [
      {
        heading: 'Access, Export & Deletion',
        body: 'Edit/delete entries anytime, export PDF/Excel backups, or submit an "Account / Data Request" ticket on the Contact page for full account deletion.',
      },
      {
        heading: '18+ Only & Policy Updates',
        body: 'Not intended for individuals under 18. Updates take effect on the Effective Date listed at the top of this policy.',
      },
    ],
  },
];

function LegalA4DocumentBody({
  docTab,
  setDocTab,
  focusSection,
  onClose,
  theme,
  isWide,
}) {
  const scrollRef = useRef(null);
  const sectionYRef = useRef({});
  const sections = docTab === 'privacy' ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  useEffect(() => {
    sectionYRef.current = {};
    scrollRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [docTab]);

  const jumpToSection = (num) => {
    const y = sectionYRef.current[num];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo?.({ y: Math.max(0, y - 14), animated: true });
    }
  };

  const handlePrintWeb = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const activeAccent = docTab === 'privacy' ? '#1D4ED8' : '#103A30';

  return (
    <Pressable
      onPress={(e) => e?.stopPropagation?.()}
      style={[
        styles.modalFrame,
        {
          maxWidth: 850,
          width: '100%',
          maxHeight: isWide ? '92%' : '94%',
        },
      ]}
    >
      {/* Top Toolbar */}
      <View
        style={[
          styles.toolbar,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
          theme.shadowStrong,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
          {[
            { key: 'terms', label: 'Terms & Conditions', icon: 'document-text-outline' },
            { key: 'privacy', label: 'Privacy Policy', icon: 'shield-checkmark-outline' },
          ].map((tab) => {
            const active = docTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setDocTab(tab.key)}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? (tab.key === 'privacy' ? '#1D4ED8' : theme.primary) : theme.surfaceAlt,
                    borderColor: active ? (tab.key === 'privacy' ? '#1D4ED8' : theme.primary) : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name={tab.icon} size={14} color={active ? '#FFFFFF' : theme.text} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: active ? '#FFFFFF' : theme.text }}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {Platform.OS === 'web' && isWide ? (
            <Pressable
              onPress={handlePrintWeb}
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                  paddingHorizontal: 10,
                  width: 'auto',
                  gap: 5,
                },
                webCursor,
              ]}
            >
              <Ionicons name="print-outline" size={14} color={theme.text} />
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.text }}>Print / Save PDF</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel="Close legal document"
            style={[
              styles.iconActionBtn,
              {
                backgroundColor: theme.surfaceAlt,
                borderColor: theme.border,
              },
              webCursor,
            ]}
          >
            <Ionicons name="close" size={18} color={theme.text} />
          </Pressable>
        </View>
      </View>

      {/* Scrollable A4 Paper Desk */}
      <ScrollView
        ref={scrollRef}
        style={styles.deskScroll}
        contentContainerStyle={{
          paddingVertical: isWide ? 16 : 8,
          paddingHorizontal: isWide ? 12 : 4,
          alignItems: 'center',
        }}
        showsVerticalScrollIndicator
      >
        <View
          style={[
            styles.a4Sheet,
            {
              paddingHorizontal: isWide ? 42 : 16,
              paddingVertical: isWide ? 36 : 20,
              borderTopWidth: 4,
              borderTopColor: activeAccent,
            },
          ]}
        >
          {/* Letterhead */}
          <View
            style={[
              styles.letterhead,
              !isWide && { flexDirection: 'column', alignItems: 'flex-start', gap: 12 },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <FinleyLogo size={36} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.docBrandEyebrow, { color: activeAccent }]}>
                  {ENV_CONFIG.appName.toUpperCase()} • LEGAL &amp; COMPLIANCE
                </Text>
                <Text style={styles.docMainTitle}>
                  {docTab === 'privacy' ? 'Privacy & Data Protection Policy' : 'Terms & Conditions of Service'}
                </Text>
              </View>
            </View>

            <View style={styles.docMetaBox}>
              <Text style={styles.docMetaText}>
                Ref: {docTab === 'privacy' ? 'FIN-PP-2026-V1' : 'FIN-TC-2026-V1'}
              </Text>
              <Text style={styles.docMetaText}>Effective: {EFFECTIVE_DATE}</Text>
              <Text style={styles.docMetaText}>Scope: Android • iOS • Tablet • Web</Text>
            </View>
          </View>

          {/* Colored Executive Callout */}
          {docTab === 'terms' ? (
            <View
              style={[
                styles.a4Callout,
                {
                  backgroundColor: focusSection === 'billing' ? '#FFF1F2' : '#FFFBEB',
                  borderColor: focusSection === 'billing' ? '#FECDD3' : '#FDE68A',
                  borderLeftWidth: 3.5,
                  borderLeftColor: focusSection === 'billing' ? '#BE123C' : '#D97706',
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={focusSection === 'billing' ? '#BE123C' : '#B45309'}
                />
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: focusSection === 'billing' ? '#9F1239' : '#92400E',
                  }}
                >
                  Summary — Login, Pro Subscriptions &amp; Non-Refundable Billing
                </Text>
              </View>
              <Text style={{ fontSize: 12, lineHeight: 18, color: '#475569', fontWeight: '400' }}>
                Signing in, creating an account, or paying for Finley Pro (e.g., ₹1,199.00/year) confirms acceptance of these Terms. Activated subscription payments are strictly non-refundable (except verified duplicate charges).
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.a4Callout,
                {
                  backgroundColor: '#EFF6FF',
                  borderColor: '#BFDBFE',
                  borderLeftWidth: 3.5,
                  borderLeftColor: '#1D4ED8',
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                <Ionicons name="shield-checkmark-outline" size={16} color="#1D4ED8" />
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#1E40AF' }}>
                  Summary — Zero Data Selling &amp; Opt-In SMS Access
                </Text>
              </View>
              <Text style={{ fontSize: 12, lineHeight: 18, color: '#475569', fontWeight: '400' }}>
                Finley encrypts synced financial data, never sells personal or spending records to advertisers or brokers, never stores card/UPI PINs, and treats Android SMS parsing as strictly opt-in.
              </Text>
            </View>
          )}

          {/* Color-coded Section Quick-Jump Chips */}
          <View style={styles.tocRow}>
            {sections.map((sec) => {
              const palette = TONES[sec.tone] || TONES.emerald;
              return (
                <Pressable
                  key={`toc-${sec.num}`}
                  onPress={() => jumpToSection(sec.num)}
                  style={[
                    styles.tocChip,
                    { backgroundColor: palette.bg, borderColor: palette.border },
                    webCursor,
                  ]}
                >
                  <View style={[styles.tocDot, { backgroundColor: palette.accent }]} />
                  <Text style={{ fontSize: 11, fontWeight: '600', color: palette.accent }}>
                    {sec.num}. {sec.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Point-Wise Color-Coded Sections */}
          <View style={{ gap: 16, marginTop: 6 }}>
            {sections.map((sec) => {
              const palette = TONES[sec.tone] || TONES.emerald;
              const emphasize =
                Boolean(sec.highlight) ||
                (focusSection === 'billing' && sec.num === '6' && docTab === 'terms');

              return (
                <View
                  key={sec.num}
                  onLayout={(e) => {
                    sectionYRef.current[sec.num] = e.nativeEvent.layout.y;
                  }}
                  style={[
                    styles.sectionCard,
                    {
                      backgroundColor: emphasize ? palette.bg : '#FFFFFF',
                      borderColor: emphasize ? palette.border : '#E2E8F0',
                      borderLeftWidth: 3.5,
                      borderLeftColor: palette.accent,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.sectionHeaderBar,
                      { backgroundColor: emphasize ? 'rgba(255,255,255,0.68)' : palette.bg },
                    ]}
                  >
                    <View
                      style={[
                        styles.sectionNumBadge,
                        { backgroundColor: '#FFFFFF', borderColor: palette.border },
                      ]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.accent }}>
                        {sec.num}
                      </Text>
                    </View>
                    <Text style={[styles.sectionTitle, { color: palette.accent }]}>
                      {sec.title}
                    </Text>
                  </View>

                  <View style={{ gap: 9, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 14 }}>
                    {sec.points.map((pt, idx) => (
                      <View key={`${sec.num}.${idx + 1}`} style={styles.pointRow}>
                        <View
                          style={[
                            styles.pointNumBadge,
                            { backgroundColor: palette.bg, borderColor: palette.border },
                          ]}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: palette.accent }}>
                            {sec.num}.{idx + 1}
                          </Text>
                        </View>
                        <Text style={styles.pointText}>
                          <Text style={[styles.pointHeading, { color: '#0F172A' }]}>
                            {pt.heading}:{' '}
                          </Text>
                          {pt.body}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>

          {/* A4 Document Footer */}
          <View style={styles.a4FooterLine}>
            <Text style={styles.a4FooterMeta}>
              Page 1 of 1 • Official Electronic Legal Document • {ENV_CONFIG.appName} Personal Finance OS • Effective {EFFECTIVE_DATE}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              <Pressable
                onPress={() => setDocTab(docTab === 'terms' ? 'privacy' : 'terms')}
                style={[
                  styles.sheetBtn,
                  { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
                  webCursor,
                ]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#1E293B' }}>
                  {docTab === 'terms' ? 'Read Privacy Policy →' : 'Read Terms & Conditions →'}
                </Text>
              </Pressable>

              <Pressable
                onPress={onClose}
                style={[
                  styles.sheetBtn,
                  { backgroundColor: activeAccent, borderColor: activeAccent },
                  webCursor,
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={15} color="#FFFFFF" />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' }}>
                  I Understand &amp; Close
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </Pressable>
  );
}

/**
 * Full-screen popup rendering Privacy Policy & Terms & Conditions styled as a clean A4 printed document.
 * Set `asPortalOverlay={true}` when opening inside an already-open React Native `<Modal>` so iOS/Android/Web do not nest Modals.
 */
export function LegalDocumentModal({
  visible,
  initialTab = 'terms',
  focusSection = null,
  onClose,
  theme,
  asPortalOverlay = false,
}) {
  const { isWide } = useResponsive();
  const [docTab, setDocTab] = useState(initialTab === 'privacy' ? 'privacy' : 'terms');

  useEffect(() => {
    if (visible) {
      setDocTab(initialTab === 'privacy' ? 'privacy' : 'terms');
    }
  }, [visible, initialTab]);

  useWebModalBehavior(Boolean(visible), onClose);

  if (!visible) return null;

  const content = (
    <View
      style={[
        styles.overlayBackdrop,
        asPortalOverlay && styles.portalLayer,
      ]}
    >
      <Pressable
        onPress={onClose}
        accessibilityLabel="Dismiss legal document"
        style={StyleSheet.absoluteFill}
      />
      <LegalA4DocumentBody
        docTab={docTab}
        setDocTab={setDocTab}
        focusSection={focusSection}
        onClose={onClose}
        theme={theme}
        isWide={isWide}
      />
    </View>
  );

  if (asPortalOverlay) {
    return content;
  }

  return (
    <Modal visible={Boolean(visible)} transparent animationType="fade" onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  portalLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
  },
  modalFrame: {
    flex: 1,
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    width: '100%',
    maxWidth: 794,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 99,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deskScroll: {
    width: '100%',
    flex: 1,
  },
  a4Sheet: {
    width: '100%',
    maxWidth: 794,
    minHeight: 920,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#020617',
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  letterhead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  docBrandEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  docMainTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E293B',
    letterSpacing: -0.2,
  },
  docMetaBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 2,
  },
  docMetaText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#475569',
  },
  a4Callout: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
  },
  tocRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  tocChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1,
  },
  tocDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  sectionHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15, 23, 42, 0.06)',
  },
  sectionNumBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  pointNumBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    marginTop: 2,
    minWidth: 34,
    alignItems: 'center',
  },
  pointHeading: {
    fontWeight: '600',
    fontSize: 12.5,
  },
  pointText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 19.5,
    fontWeight: '400',
    color: '#334155',
  },
  a4FooterLine: {
    marginTop: 22,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  a4FooterMeta: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  sheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
});
