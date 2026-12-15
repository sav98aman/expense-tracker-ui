import React, { useEffect, useRef } from 'react';
import { Animated, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isNativeSmsSupported } from '../services/smsAutoReader';
import { webCursor } from '../theme';
import { BottomSheet } from './BottomSheet';
import { AppButton, Badge } from './ui/AppPrimitives';

/**
 * Lightweight animated mini-demo card (behaves like an inline GIF showing the action + navigation path).
 */
function AnimatedStepPreview({ type, theme }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 950, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 950, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const slideX = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 8] });
  const highlightOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  if (type === 'add') {
    return (
      <View style={[styles.demoCanvas, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent' }]}>
        <View style={styles.demoRow}>
          <View style={[styles.demoPill, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="add-circle" size={14} color={theme.primary} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>₹240 • Food</Text>
          </View>
          <Ionicons name="arrow-forward" size={13} color={theme.textSubtle} />
          <Animated.View
            style={[
              styles.demoPill,
              {
                backgroundColor: theme.emerald,
                opacity: highlightOpacity,
                transform: [{ translateX: slideX }],
              },
            ]}
          >
            <Ionicons name="checkmark" size={13} color="#fff" />
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#fff' }}>Saved</Text>
          </Animated.View>
        </View>
      </View>
    );
  }

  if (type === 'sms') {
    return (
      <View style={[styles.demoCanvas, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent' }]}>
        <View style={styles.demoRow}>
          <View style={[styles.demoPill, { backgroundColor: theme.surfaceAlt }]}>
            <Ionicons name="chatbubble-ellipses" size={13} color={theme.indigo} />
            <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }}>Bank SMS: ₹450 Swiggy</Text>
          </View>
          <Ionicons name="arrow-forward" size={13} color={theme.textSubtle} />
          <Animated.View
            style={[
              styles.demoPill,
              {
                backgroundColor: theme.emeraldSoft,
                borderColor: theme.emerald,
                borderWidth: 1,
                opacity: highlightOpacity,
                transform: [{ translateX: slideX }],
              },
            ]}
          >
            <Text style={{ fontSize: 10, fontWeight: '800', color: theme.emerald }}>Auto-Logged ✓</Text>
          </Animated.View>
        </View>
      </View>
    );
  }

  if (type === 'budget') {
    return (
      <View style={[styles.demoCanvas, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent' }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>Safe-to-Spend Today</Text>
          <Animated.Text style={{ fontSize: 11, fontWeight: '900', color: theme.emerald, opacity: highlightOpacity }}>
            ₹1,250 / day
          </Animated.Text>
        </View>
        <View style={{ height: 7, borderRadius: 99, backgroundColor: theme.surfaceAlt, overflow: 'hidden' }}>
          <Animated.View
            style={{
              width: '64%',
              height: 7,
              borderRadius: 99,
              backgroundColor: theme.primary,
              opacity: highlightOpacity,
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.demoCanvas, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.demoRow}>
        <View style={[styles.demoPill, { backgroundColor: theme.amberSoft }]}>
          <Ionicons name="repeat" size={13} color={theme.amber} />
          <Text style={{ fontSize: 10, fontWeight: '800', color: theme.amber }}>Netflix • Due Today</Text>
        </View>
        <Ionicons name="arrow-forward" size={13} color={theme.textSubtle} />
        <Animated.View
          style={[
            styles.demoPill,
            { backgroundColor: theme.primary, opacity: highlightOpacity, transform: [{ translateX: slideX }] },
          ]}
        >
          <Text style={{ fontSize: 10, fontWeight: '800', color: '#fff' }}>PRO Autopilot</Text>
        </Animated.View>
      </View>
    </View>
  );
}

export const GUIDE_STEPS = [
  {
    preview: 'budget',
    badge: 'STEP 1 • SETUP',
    title: 'Set Income & Budgets',
    nav: 'Home -> Start Setup (or Settings -> Budget Targets)',
    tourHint: 'Tap "Start Setup" below to enter your Monthly Income and auto-allocate budgets.',
    actions: [
      'Choose your currency and enter Monthly Income.',
      'Pick a 50/30/20 split or set custom category limits.',
    ],
    ctaLabel: 'Go to Home',
    target: 'home',
  },
  {
    preview: 'add',
    badge: 'STEP 2 • LOG EXPENSE',
    title: 'Add Expenses in 3 Taps',
    nav: 'Bottom Bar (+) / Sidebar New Transaction -> Save',
    tourHint: 'Choose Debit or Invest, enter the ₹ amount, pick a category, and tap Save.',
    actions: [
      'Enter amount, pick Category + Sub-category + Payment Type.',
      'Add optional Where (merchant) and Why note before saving.',
    ],
    ctaLabel: 'Open Add Entry',
    target: 'add',
  },
  {
    preview: 'sms',
    badge: 'STEP 3 • AUTO CAPTURE',
    title: 'Automatic SMS Tracking (Android)',
    nav: 'Settings -> Auto-Read SMS -> Allow (or Share SMS to Finley)',
    tourHint: 'Enable Auto-Read SMS alerts & push notification quiet hours from Settings.',
    actions: [
      'Reads bank/UPI debit SMS automatically; OTPs are skipped.',
      'Blocked by Android? App Info -> ⋮ -> Allow restricted settings.',
    ],
    ctaLabel: 'Open Settings',
    target: 'settings',
  },
  {
    preview: 'recurring',
    badge: 'STEP 4 • INSIGHTS & BILLS',
    title: 'Analytics, Bills & Pro Reports',
    nav: 'Insights Tab & Settings -> Recurring Bills / Pro Reports',
    tourHint: 'Check your Daily Heatmap, Health Score, 50/30/20 mix, and export PDF/Excel reports.',
    actions: [
      'Track SIPs, rent, and OTT subscriptions with renewal reminders.',
      'Inspect daily spending patterns and download monthly or yearly reports.',
    ],
    ctaLabel: 'Open Insights',
    target: 'insights',
  },
];

export function UserGuideModal({
  visible,
  onClose,
  theme,
  autoSmsEnabled,
  onEnableAutoSms,
  onNavigate,
  onStartTour,
}) {
  const steps = GUIDE_STEPS;

  return (
    <BottomSheet
      isOpen={visible}
      onClose={onClose}
      title="Quick Step Guide"
      subtitle="Visual actions & live cross-screen walkthrough"
      theme={theme}
      maxWidth={640}
      footer={
        <View style={[styles.actions, { marginTop: 0 }]}>
          {onStartTour ? (
            <AppButton
              title="Walk Me Through"
              icon="navigate-outline"
              variant="primary"
              onPress={() => {
                onClose();
                onStartTour(0);
              }}
              theme={theme}
              style={{ flex: 1.2 }}
            />
          ) : null}
          {isNativeSmsSupported() && !autoSmsEnabled ? (
            <AppButton
              title="Enable Auto SMS"
              variant="emerald"
              onPress={() => {
                onClose();
                onEnableAutoSms?.();
              }}
              theme={theme}
              style={{ flex: 1 }}
            />
          ) : (
            <AppButton title="Got It" variant="secondary" onPress={onClose} theme={theme} style={{ flex: 1 }} />
          )}
        </View>
      }
    >
      {steps.map((s) => (
        <View
          key={s.title}
          style={[styles.stepCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Badge label={s.badge} tone="primary" theme={theme} />
            {onNavigate ? (
              <Pressable
                onPress={() => {
                  onClose();
                  onNavigate(s.target);
                }}
                style={webCursor}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>
                  {s.ctaLabel} ›
                </Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={[styles.stepTitle, { color: theme.text }]}>{s.title}</Text>

          <View style={[styles.navPill, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent' }]}>
            <Ionicons name="navigate-outline" size={13} color={theme.emerald} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text, flex: 1 }}>
              {s.nav}
            </Text>
          </View>

          <AnimatedStepPreview type={s.preview} theme={theme} />

          <View style={{ gap: 4, marginTop: 8 }}>
            {s.actions.map((line) => (
              <View key={line} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
                <Text style={{ fontSize: 12, color: theme.emerald, fontWeight: '900' }}>•</Text>
                <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1, lineHeight: 17 }}>{line}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  sheet: { borderWidth: 1, padding: 22, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 19, fontWeight: '900' },
  stepCard: { padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  stepTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    marginBottom: 8,
  },
  demoCanvas: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
  },
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  demoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
