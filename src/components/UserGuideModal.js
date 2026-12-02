import React from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isNativeSmsSupported } from '../services/smsAutoReader';

export function UserGuideModal({ visible, onClose, theme, autoSmsEnabled, onEnableAutoSms }) {
  const steps = [
    {
      icon: 'chatbubble-ellipses-outline',
      color: theme.emerald,
      bg: theme.emeraldSoft,
      title: '1. Automatic SMS Expense Capture',
      body:
        'Finley reads bank/UPI debit SMS messages directly on your phone and automatically saves:\n'
        + '• How much deducted (Amount ₹)\n'
        + '• Why (Category › Sub-Category + Description)\n'
        + '• Where (Merchant / Shop / UPI ID)\n'
        + '• Timing (Exact Date + Time)\n'
        + 'OTPs, reminders, and balance alerts are ignored automatically.',
    },
    {
      icon: 'shield-checkmark-outline',
      color: theme.amber,
      bg: theme.amberSoft,
      title: '2. If Android Shows "App Was Denied Access"',
      body:
        'Android 13/14/15 restricts READ_SMS for APKs downloaded outside Play Store. Three ways to use it:\n'
        + '• Option A (Zero permissions): Tap Share on any bank SMS -> pick Finley (auto-logs instantly!), OR copy an SMS & tap Clipboard on Home.\n'
        + '• Option B (Unlock Settings): Open App Info -> tap ⋮ (top-right) -> "Allow restricted settings" -> Permissions -> SMS -> Allow.\n'
        + '• Option C (USB / Play Store): Installing via Play Store or USB "adb install" unlocks automatic SMS with no warning.',
    },
    {
      icon: 'pricetags-outline',
      color: theme.primary,
      bg: theme.primarySoft,
      title: '3. Custom Categories, Sub-Categories & Payment Types',
      body:
        'Your categories, sub-categories, and payment methods are personal to your account in PostgreSQL:\n'
        + '• On the + Add tab, tap "+ New Category", "+ Sub-category", or "+ Payment" to add your own.\n'
        + '• Type "Where" and "Why / Description" right above the keypad before tapping Save.',
    },
    {
      icon: 'analytics-outline',
      color: theme.indigo,
      bg: theme.indigoSoft,
      title: '4. Ledger, Search & Monthly Insights',
      body:
        '• Tap Ledger to see every transaction’s Where, Why, Date, Time, and Payment Type.\n'
        + '• Tap any entry to edit or delete it.\n'
        + '• Set your Monthly Salary & Warning Threshold in Settings to unlock Safe-to-Spend & Health Score.',
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.text }]}>How to Use Finley</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted }}>Quick setup &amp; user guide</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close-circle" size={26} color={theme.textMuted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
            {steps.map((s) => (
              <View
                key={s.title}
                style={[styles.stepCard, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <View style={[styles.iconWrap, { backgroundColor: s.bg }]}>
                    <Ionicons name={s.icon} size={18} color={s.color} />
                  </View>
                  <Text style={[styles.stepTitle, { color: theme.text }]}>{s.title}</Text>
                </View>
                <Text style={[styles.stepBody, { color: theme.textMuted }]}>{s.body}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.actions}>
            {isNativeSmsSupported() && !autoSmsEnabled ? (
              <>
                <Pressable
                  style={[styles.btn, { flex: 1, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border }]}
                  onPress={() => Platform.OS !== 'web' && Linking.openSettings()}
                >
                  <Text style={{ color: theme.text, fontWeight: '800', fontSize: 13 }}>Open App Info</Text>
                </Pressable>
                <Pressable
                  style={[styles.btn, { flex: 1.3, backgroundColor: theme.emerald }]}
                  onPress={() => {
                    onClose();
                    onEnableAutoSms?.();
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>Enable Auto SMS</Text>
                </Pressable>
              </>
            ) : (
              <Pressable style={[styles.btn, { flex: 1, backgroundColor: theme.primary }]} onPress={onClose}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>Got It</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 19, fontWeight: '900' },
  stepCard: { padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 10 },
  iconWrap: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { flex: 1, fontSize: 14, fontWeight: '800' },
  stepBody: { fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
