import React, { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { isNativeSmsSupported } from '../services/smsAutoReader';

const CURRENCY_LABELS = { INR: 'INR (₹)', USD: 'USD ($)', EUR: 'EUR (€)', GBP: 'GBP (£)', AED: 'AED' };

export function SettingsScreen({
  theme,
  themeMode,
  onSetThemeMode,
  user,
  dbUser,
  settings,
  currencyPresets,
  onSaveSettings,
  onSignOut,
  autoSmsEnabled,
  smsStatusMsg,
  onEnableAutoSms,
  onScanSmsNow,
}) {
  const [salary, setSalary] = useState(String(settings.MonthlySalary || ''));
  const [warnThreshold, setWarnThreshold] = useState(String(settings.WarnThreshold || '0.8'));
  const [selectedCurrency, setSelectedCurrency] = useState(settings.Currency || 'INR');
  const [status, setStatus] = useState('');
  const role = dbUser?.role || 'user';
  const isAdmin = role === 'admin';

  async function handleSave() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setStatus('Saving...');
    const preset = currencyPresets?.[selectedCurrency] || {};
    await onSaveSettings({
      MonthlySalary: salary,
      WarnThreshold: warnThreshold,
      Currency: selectedCurrency,
      Locale: preset.locale || 'en-IN',
      Timezone: preset.timezone || 'Asia/Kolkata',
      Country: preset.country || 'IN',
    });
    setStatus('Saved to PostgreSQL!');
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <Text style={[styles.title, { color: theme.text }]}>Profile &amp; Settings</Text>

      {/* User Profile + Role Card */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginBottom: 14 }, theme.shadow]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {user?.photoURL ? (
            <Image source={{ uri: user.photoURL }} style={{ width: 48, height: 48, borderRadius: 24 }} />
          ) : (
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: theme.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: '900', color: theme.primary }}>
                {(dbUser?.displayName || user?.displayName || user?.email || 'U')[0].toUpperCase()}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>
              {dbUser?.displayName || user?.displayName || 'Finley User'}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
              {dbUser?.email || user?.email || 'Signed In'} • Logins: {dbUser?.loginCount || 1}
            </Text>
          </View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: isAdmin ? theme.primarySoft : theme.emeraldSoft }}>
            <Text style={{ fontSize: 10, fontWeight: '900', color: isAdmin ? theme.primary : theme.emerald }}>
              {role.toUpperCase()}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.modeCard,
          {
            backgroundColor: theme.emeraldSoft,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.modeRow}>
          <Ionicons name="server-outline" size={18} color={theme.emerald} />
          <Text style={[styles.modeTitle, { color: theme.text }]}>PostgreSQL Connected</Text>
        </View>
        <Text style={[styles.modeDesc, { color: theme.textMuted }]}>
          Your Google/Email profile, role ({role}), login metadata, transactions, categories, and settings are stored in PostgreSQL.
        </Text>
      </View>

      {/* Appearance: White Theme vs Dark Theme */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginBottom: 14 }, theme.shadow]}>
        <Text style={[styles.cardHeader, { color: theme.text }]}>Appearance</Text>
        <View style={styles.themeRow}>
          {[
            { key: 'light', label: 'White Theme', icon: 'sunny-outline' },
            { key: 'dark', label: 'Dark Theme', icon: 'moon-outline' },
          ].map((opt) => {
            const active = themeMode === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSetThemeMode(opt.key);
                }}
                style={[
                  styles.themeOption,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Ionicons name={opt.icon} size={16} color={active ? theme.primary : theme.textMuted} />
                <Text style={[styles.themeOptText, { color: active ? theme.primary : theme.text }]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
        <Text style={[styles.cardHeader, { color: theme.text }]}>Profile &amp; Budget</Text>

        <Text style={[styles.label, { color: theme.textMuted }]}>Country &amp; Currency</Text>
        <View style={styles.chipRow}>
          {Object.keys(currencyPresets || CURRENCY_LABELS).map((cur) => {
            const active = selectedCurrency === cur;
            return (
              <Pressable
                key={cur}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedCurrency(cur);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceAlt,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : theme.text }]}>
                  {CURRENCY_LABELS[cur] || cur}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.label, { color: theme.textMuted }]}>Monthly Income / Salary</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
          keyboardType="numeric"
          value={salary}
          onChangeText={setSalary}
        />

        <Text style={[styles.label, { color: theme.textMuted }]}>Warning Threshold (e.g. 0.8 = 80%)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
          keyboardType="numeric"
          value={warnThreshold}
          onChangeText={setWarnThreshold}
        />

        {status ? <Text style={[styles.status, { color: theme.emerald }]}>{status}</Text> : null}

        <Pressable style={[styles.saveBtn, { backgroundColor: theme.emerald }]} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Save Settings</Text>
        </Pressable>
      </View>

      {/* Auto-Read SMS with Permission */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginTop: 14 }, theme.shadow]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <Text style={[styles.cardHeader, { color: theme.text, marginBottom: 0 }]}>Auto-Read Debit &amp; Investment SMS</Text>
          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: autoSmsEnabled ? theme.emeraldSoft : theme.surfaceAlt }}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: autoSmsEnabled ? theme.emerald : theme.textMuted }}>
              {autoSmsEnabled ? 'ACTIVE' : isNativeSmsSupported() ? 'OFF' : 'APK ONLY'}
            </Text>
          </View>
        </View>
        <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 18 }}>
          When you allow SMS permission, Finley reads debit/UPI/SIP texts directly on your phone (no bank key needed) and creates Expense or Investment entries automatically.
        </Text>
        {smsStatusMsg ? (
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary, marginTop: 8 }}>{smsStatusMsg}</Text>
        ) : null}
        <Pressable
          style={[styles.saveBtn, { backgroundColor: autoSmsEnabled ? theme.indigoSoft : theme.primary, marginTop: 12 }]}
          onPress={() => (autoSmsEnabled ? onScanSmsNow?.() : onEnableAutoSms?.())}
        >
          <Text style={[styles.saveBtnText, { color: autoSmsEnabled ? theme.indigo : '#fff' }]}>
            {autoSmsEnabled ? 'Scan SMS Inbox Now (Last 7 Days)' : 'Allow SMS Permission & Auto-Read'}
          </Text>
        </Pressable>
        {isNativeSmsSupported() && !autoSmsEnabled ? (
          <Pressable
            style={[styles.saveBtn, { backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border, marginTop: 8 }]}
            onPress={() => Linking.openSettings()}
          >
            <Text style={[styles.saveBtnText, { color: theme.text, fontSize: 13 }]}>
              Open Android App Info (Allow Restricted Settings)
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable style={styles.logoutBtn} onPress={onSignOut}>
        <Text style={[styles.logoutText, { color: theme.rose }]}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12 },
  modeCard: { padding: 14, borderRadius: 16, marginBottom: 14, borderWidth: 1 },
  modeRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  modeTitle: { fontSize: 13, fontWeight: '800' },
  modeDesc: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  card: { padding: 16, borderRadius: 18, borderWidth: 1 },
  cardHeader: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  themeRow: { flexDirection: 'row', gap: 10 },
  themeOption: { flex: 1, flexDirection: 'row', gap: 7, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  themeOptText: { fontSize: 13, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  chipText: { fontWeight: '700', fontSize: 12 },
  input: { padding: 12, borderRadius: 12, borderWidth: 1, fontWeight: '700' },
  status: { fontWeight: '700', marginTop: 10, fontSize: 13 },
  saveBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 16 },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  logoutBtn: { paddingVertical: 16, alignItems: 'center', marginTop: 10 },
  logoutText: { fontWeight: '800', fontSize: 14 },
});
