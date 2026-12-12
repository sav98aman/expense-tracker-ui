import React, { useEffect, useRef } from 'react';
import { Animated, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isNativeSmsSupported } from '../services/smsAutoReader';
import { RADII, useResponsive, webCursor } from '../theme';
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
      <View style={[styles.demoCanvas, { backgroundColor: theme.surface, borderColor: theme.border }]}>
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
      <View style={[styles.demoCanvas, { backgroundColor: theme.surface, borderColor: theme.border }]}>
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
      <View style={[styles.demoCanvas, { backgroundColor: theme.surface, borderColor: theme.border }]}>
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

export function UserGuideModal({
  visible,
  onClose,
  theme,
  autoSmsEnabled,
  onEnableAutoSms,
  onNavigate,
}) {
  const { isWide } = useResponsive();

  const steps = [
    {
      preview: 'budget',
      badge: 'STEP 1 • SETUP',
      title: 'Set Income & Budgets',
      nav: 'Home -> Start Setup (or Settings -> Budget Targets)',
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
      actions: [
        'Reads bank/UPI debit SMS automatically; OTPs are skipped.',
        'Blocked by Android? App Info -> ⋮ -> Allow restricted settings.',
      ],
      ctaLabel: 'Open Settings',
      target: 'settings',
    },
    {
      preview: 'recurring',
      badge: 'STEP 4 • BILLS & PLANS',
      title: 'Recurring Bills & Pro Plans',
      nav: 'Settings -> Manage Plan / Recurring Bills',
      actions: [
        'Track SIPs, rent, and OTT subscriptions with renewal reminders.',
        'Upgrade anytime via UPI, cards, or net banking right inside the app.',
      ],
      ctaLabel: 'Open Bills Hub',
      target: 'subscriptions',
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.overlay,
          {
            backgroundColor: theme.overlay,
            justifyContent: isWide ? 'center' : 'flex-end',
            padding: isWide ? 24 : 0,
          },
        ]}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: isWide ? RADII.xl : 0,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxWidth: 640,
              width: '100%',
              maxHeight: '90%',
              alignSelf: 'center',
            },
            theme.shadowStrong,
          ]}
        >
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.text }]}>Quick Step Guide</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>
                Visual actions &amp; exact navigation paths
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={webCursor}>
              <Ionicons name="close-circle" size={26} color={theme.textMuted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 490 }}>
            {steps.map((s) => (
              <View
                key={s.title}
                style={[styles.stepCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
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

                <View style={[styles.navPill, { backgroundColor: theme.surface, borderColor: theme.border }]}>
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
          </ScrollView>

          <View style={styles.actions}>
            {isNativeSmsSupported() && !autoSmsEnabled ? (
              <>
                <AppButton
                  title="Open App Info"
                  variant="secondary"
                  onPress={() => Platform.OS !== 'web' && Linking.openSettings()}
                  theme={theme}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Enable Auto SMS"
                  variant="emerald"
                  onPress={() => {
                    onClose();
                    onEnableAutoSms?.();
                  }}
                  theme={theme}
                  style={{ flex: 1.3 }}
                />
              </>
            ) : (
              <AppButton title="Got It" onPress={onClose} theme={theme} style={{ flex: 1 }} />
            )}
          </View>
        </View>
      </View>
    </Modal>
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
