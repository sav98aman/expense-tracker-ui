import React, { useEffect, useState } from 'react';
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
  categories = [],
  paymentMethods = [],
  currencyPresets,
  onSaveSettings,
  onSaveCategory,
  onSavePaymentMethod,
  onChangePassword,
  onSignOut,
  autoSmsEnabled,
  smsStatusMsg,
  onEnableAutoSms,
  onScanSmsNow,
  onReadClipboardSms,
  onOpenGuide,
}) {
  const [salary, setSalary] = useState(String(settings.MonthlySalary || ''));
  const [warnThreshold, setWarnThreshold] = useState(String(settings.WarnThreshold || '0.8'));
  const [selectedCurrency, setSelectedCurrency] = useState(settings.Currency || 'INR');
  const [status, setStatus] = useState('');
  const [newPm, setNewPm] = useState('');
  const [selectedCatId, setSelectedCatId] = useState(categories[0]?.id || '');
  const [editCatName, setEditCatName] = useState('');
  const [editCatBudget, setEditCatBudget] = useState('0');
  const [newSub, setNewSub] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('Expense');
  const [metaMsg, setMetaMsg] = useState('');
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const role = dbUser?.role || 'user';
  const isAdmin = role === 'admin';

  useEffect(() => {
    const active = categories.find((c) => c.id === selectedCatId) || categories[0];
    if (active) {
      if (!categories.some((c) => c.id === selectedCatId)) setSelectedCatId(active.id);
      setEditCatName(active.category || '');
      setEditCatBudget(String(Number(active.monthlyBudget || 0)));
    }
  }, [categories, selectedCatId]);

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

      {/* User-Specific Categories, Sub-Categories & Payment Types */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginTop: 14 }, theme.shadow]}>
        <Text style={[styles.cardHeader, { color: theme.text }]}>Custom Categories, Sub-Categories &amp; Payment Types</Text>
        <Text style={{ fontSize: 12, color: theme.textMuted, marginBottom: 8 }}>
          Saved specifically to your account in PostgreSQL.
        </Text>

        <Text style={[styles.label, { color: theme.textMuted }]}>Your Payment Types</Text>
        <View style={styles.chipRow}>
          {paymentMethods.map((pm) => (
            <View key={pm.id} style={[styles.chip, { backgroundColor: theme.indigoSoft, borderColor: theme.indigo, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
              <Text style={[styles.chipText, { color: theme.indigo }]}>{pm.name}</Text>
              {paymentMethods.length > 1 ? (
                <Pressable
                  onPress={async () => {
                    await onSavePaymentMethod?.({ ...pm, active: false });
                    setMetaMsg(`Removed "${pm.name}"`);
                  }}
                >
                  <Ionicons name="close-circle" size={14} color={theme.indigo} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            placeholder="Add payment type (e.g. HDFC Card)"
            placeholderTextColor={theme.textSubtle}
            value={newPm}
            onChangeText={setNewPm}
          />
          <Pressable
            style={[styles.chip, { backgroundColor: theme.indigo, borderColor: theme.indigo, justifyContent: 'center', paddingHorizontal: 14 }]}
            onPress={async () => {
              const name = newPm.trim();
              if (!name) return;
              await onSavePaymentMethod?.({ name });
              setNewPm('');
              setMetaMsg(`Added payment type "${name}"`);
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>+ Add</Text>
          </Pressable>
        </View>

        <Text style={[styles.label, { color: theme.textMuted, marginTop: 14 }]}>Your Categories &amp; Sub-Categories</Text>
        <View style={styles.chipRow}>
          {categories.map((c) => {
            const active = (selectedCatId || categories[0]?.id) === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedCatId(c.id)}
                style={[styles.chip, { backgroundColor: active ? theme.primary : theme.surfaceAlt, borderColor: active ? theme.primary : theme.border }]}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : theme.text }]}>{c.category}</Text>
              </Pressable>
            );
          })}
        </View>

        {(() => {
          const activeCat = categories.find((c) => c.id === selectedCatId) || categories[0];
          if (!activeCat) return null;
          const subs = activeCat.subcategories || [];
          return (
            <View style={{ marginTop: 6, padding: 10, borderRadius: 12, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, marginBottom: 6 }}>
                Edit {activeCat.category} ({activeCat.type}) &amp; Sub-categories
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1.4, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text, padding: 9 }]}
                  placeholder="Category name"
                  placeholderTextColor={theme.textSubtle}
                  value={editCatName}
                  onChangeText={setEditCatName}
                />
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text, padding: 9 }]}
                  keyboardType="numeric"
                  placeholder="Monthly Budget"
                  placeholderTextColor={theme.textSubtle}
                  value={editCatBudget}
                  onChangeText={setEditCatBudget}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <Pressable
                  style={[styles.chip, { flex: 1, alignItems: 'center', backgroundColor: theme.primary, borderColor: theme.primary }]}
                  onPress={async () => {
                    const cleanName = editCatName.trim();
                    const budget = Math.max(0, Number(editCatBudget || 0));
                    if (!cleanName || !Number.isFinite(budget)) return;
                    await onSaveCategory?.({ ...activeCat, category: cleanName, monthlyBudget: budget });
                    setMetaMsg(`Saved "${cleanName}" (Budget: ${budget})`);
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Save Name / Budget</Text>
                </Pressable>
                {categories.length > 1 ? (
                  <Pressable
                    style={[styles.chip, { backgroundColor: theme.roseSoft, borderColor: theme.rose }]}
                    onPress={async () => {
                      await onSaveCategory?.({ ...activeCat, active: false });
                      setMetaMsg(`Removed category "${activeCat.category}"`);
                    }}
                  >
                    <Text style={{ color: theme.rose, fontWeight: '800', fontSize: 12 }}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.chipRow}>
                {subs.map((sc) => (
                  <View key={sc} style={[styles.chip, { backgroundColor: theme.surface, borderColor: theme.border, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>{sc}</Text>
                    <Pressable
                      onPress={async () => {
                        await onSaveCategory?.({ ...activeCat, subcategories: subs.filter((x) => x !== sc) });
                        setMetaMsg(`Removed sub-category "${sc}"`);
                      }}
                    >
                      <Ionicons name="close" size={13} color={theme.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text, padding: 9 }]}
                  placeholder={`New sub-category for ${activeCat.category}`}
                  placeholderTextColor={theme.textSubtle}
                  value={newSub}
                  onChangeText={setNewSub}
                />
                <Pressable
                  style={[styles.chip, { backgroundColor: theme.emerald, borderColor: theme.emerald, justifyContent: 'center' }]}
                  onPress={async () => {
                    const clean = newSub.trim();
                    if (!clean) return;
                    await onSaveCategory?.({ ...activeCat, subcategories: [...subs, clean] });
                    setNewSub('');
                    setMetaMsg(`Added "${clean}" under ${activeCat.category}`);
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>+ Sub</Text>
                </Pressable>
              </View>
            </View>
          );
        })()}

        <Text style={[styles.label, { color: theme.textMuted, marginTop: 14 }]}>Create Custom Category</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            style={[styles.input, { flex: 1, backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            placeholder="Category name (e.g. Pets)"
            placeholderTextColor={theme.textSubtle}
            value={newCatName}
            onChangeText={setNewCatName}
          />
          <Pressable
            onPress={() => setNewCatType((t) => (t === 'Expense' ? 'Investment' : 'Expense'))}
            style={[styles.chip, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
          >
            <Text style={[styles.chipText, { color: theme.text }]}>{newCatType}</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, { backgroundColor: theme.primary, borderColor: theme.primary }]}
            onPress={async () => {
              const name = newCatName.trim();
              if (!name) return;
              const created = await onSaveCategory?.({ category: name, type: newCatType, subcategories: [] });
              if (created?.id) setSelectedCatId(created.id);
              setNewCatName('');
              setMetaMsg(`Created category "${name}"`);
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>Create</Text>
          </Pressable>
        </View>
        {metaMsg ? <Text style={[styles.status, { color: theme.emerald }]}>{metaMsg}</Text> : null}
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
          <Text style={{ fontSize: 12, fontWeight: '700', color: autoSmsEnabled ? theme.emerald : theme.rose, marginTop: 8, lineHeight: 17 }}>
            {smsStatusMsg}
          </Text>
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
          <>
            <Pressable
              style={[styles.saveBtn, { backgroundColor: theme.emeraldSoft, borderWidth: 1, borderColor: theme.emerald, marginTop: 8 }]}
              onPress={onReadClipboardSms}
            >
              <Text style={[styles.saveBtnText, { color: theme.emerald, fontSize: 13 }]}>
                Read Copied Bank SMS (No Permission Needed)
              </Text>
            </Pressable>
            <Pressable
              style={[styles.saveBtn, { backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border, marginTop: 8 }]}
              onPress={() => Linking.openSettings()}
            >
              <Text style={[styles.saveBtnText, { color: theme.text, fontSize: 13 }]}>
                Open Android App Info (Allow Restricted Settings)
              </Text>
            </Pressable>
            <View style={{ marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text, marginBottom: 4 }}>
                Seeing &quot;App was denied access&quot; on Android?
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, lineHeight: 16 }}>
                Android 13+ locks SMS for APKs installed outside Play Store:{'\n'}
                1. Tap &quot;Open Android App Info&quot; above{'\n'}
                2. Tap ⋮ (top-right corner) -&gt; &quot;Allow restricted settings&quot;{'\n'}
                3. Tap Permissions -&gt; SMS -&gt; Allow, then come back here.{'\n'}
                (On Xiaomi/Oppo/Vivo, also turn on &quot;Service SMS&quot;.)
              </Text>
            </View>
          </>
        ) : null}
      </View>

      {dbUser?.provider === 'password' && onChangePassword ? (
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginTop: 14 }, theme.shadow]}>
          <Text style={[styles.cardHeader, { color: theme.text }]}>Account Security</Text>
          <Text style={[styles.label, { color: theme.textMuted }]}>Current Password</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            secureTextEntry
            placeholder="Enter current password"
            placeholderTextColor={theme.textSubtle}
            value={currPass}
            onChangeText={setCurrPass}
          />
          <Text style={[styles.label, { color: theme.textMuted }]}>New Password (6+ chars)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            secureTextEntry
            placeholder="Enter new password"
            placeholderTextColor={theme.textSubtle}
            value={newPass}
            onChangeText={setNewPass}
          />
          {passMsg ? (
            <Text style={{ fontSize: 12, fontWeight: '700', color: passMsg.includes('Updated') ? theme.emerald : theme.rose, marginTop: 8 }}>
              {passMsg}
            </Text>
          ) : null}
          <Pressable
            style={[styles.saveBtn, { backgroundColor: theme.primary, marginTop: 12 }]}
            onPress={async () => {
              if (newPass.length < 6) {
                setPassMsg('New password must be at least 6 characters.');
                return;
              }
              try {
                await onChangePassword({ currentPassword: currPass, newPassword: newPass });
                setCurrPass('');
                setNewPass('');
                setPassMsg('Updated password successfully.');
              } catch (err) {
                setPassMsg(err?.message || 'Could not update password');
              }
            }}
          >
            <Text style={styles.saveBtnText}>Update Password</Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        style={[styles.saveBtn, { backgroundColor: theme.primarySoft, marginTop: 14, flexDirection: 'row', justifyContent: 'center', gap: 8 }]}
        onPress={onOpenGuide}
      >
        <Ionicons name="book-outline" size={17} color={theme.primary} />
        <Text style={[styles.saveBtnText, { color: theme.primary, fontSize: 14 }]}>How to Use Finley (User Guide)</Text>
      </Pressable>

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
