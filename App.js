import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { api } from './src/services/api';
import { auth, isFirebaseConfigured } from './src/services/firebase';
import { clearSession, getSessionUser, hydrateSession } from './src/services/session';
import {
  checkSmsPermissionGranted,
  consumeSharedSmsText,
  isNativeSmsSupported,
  parseAndSaveSharedSms,
  readClipboardText,
  requestSmsPermission,
  scanInboxAndAutoLog,
  subscribeToIncomingSms,
} from './src/services/smsAutoReader';
import { getTheme } from './src/theme';
import { shiftMonth } from './src/utils/format';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { AddScreen } from './src/screens/AddScreen';
import { ExpensesScreen } from './src/screens/ExpensesScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AdminScreen } from './src/screens/AdminScreen';
import { UserGuideModal } from './src/components/UserGuideModal';

const BASE_TABS = [
  { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'expenses', label: 'Ledger', icon: 'receipt-outline', activeIcon: 'receipt' },
  { key: 'add', label: 'Add', icon: 'add', activeIcon: 'add' },
  { key: 'insights', label: 'Analytics', icon: 'pie-chart-outline', activeIcon: 'pie-chart' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export default function App() {
  const [user, setUser] = useState(isFirebaseConfigured ? undefined : null);
  const [sessionUser, setSessionUser] = useState(() => getSessionUser());
  const [sessionLoaded, setSessionLoaded] = useState(Platform.OS === 'web');
  const [themeMode, setThemeMode] = useState('light');
  const [tab, setTab] = useState('home');
  const [monthKey, setMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stealth, setStealth] = useState(false);
  const [undoId, setUndoId] = useState('');
  const [autoSmsEnabled, setAutoSmsEnabled] = useState(false);
  const [smsStatusMsg, setSmsStatusMsg] = useState('');
  const [smsToast, setSmsToast] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const syncedUidRef = useRef('');
  const seenSmsIdsRef = useRef(new Set());
  const scanningRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  const theme = getTheme(themeMode);
  const toggleTheme = () => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'));

  const activeUser = user || sessionUser;

  useEffect(() => {
    api.warmUp();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    hydrateSession()
      .then((s) => {
        if (s?.user) setSessionUser(s.user);
      })
      .finally(() => setSessionLoaded(true));
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setUser(null);
      return;
    }
    return onAuthStateChanged(auth, (u) => {
      if (!u) {
        syncedUidRef.current = '';
      } else {
        clearSession();
        setSessionUser(null);
      }
      setUser(u || null);
    });
  }, []);

  const loadBootstrap = useCallback(async (targetMonth = monthKey) => {
    if (!auth?.currentUser && !getSessionUser()) return;
    setLoading(true);
    setError('');
    try {
      if (auth?.currentUser && syncedUidRef.current !== auth.currentUser.uid) {
        syncedUidRef.current = auth.currentUser.uid;
        await api.syncSession({ platform: Platform.OS });
      }
      const res = await api.bootstrap(targetMonth);
      setData(res);
    } catch (err) {
      syncedUidRef.current = '';
      setError(err.message || 'Could not sync with PostgreSQL backend');
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  useEffect(() => {
    if (activeUser) loadBootstrap(monthKey);
    else setData(null);
  }, [activeUser, monthKey, loadBootstrap]);

  const role = data?.user?.role || 'user';
  const isAdmin = role === 'admin';

  const tabs = useMemo(() => {
    if (!isAdmin) return BASE_TABS;
    return [
      ...BASE_TABS,
      { key: 'admin', label: 'Admin', icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark' },
    ];
  }, [isAdmin]);

  useEffect(() => {
    if (tab === 'admin' && !isAdmin) setTab('home');
  }, [tab, isAdmin]);

  const handleAdd = useCallback(async (payload) => {
    await api.addExpense(payload);
    await loadBootstrap(monthKey);
  }, [monthKey, loadBootstrap]);

  async function handleUpdate(id, patch) {
    await api.updateExpense(id, patch);
    await loadBootstrap(monthKey);
  }

  async function handleDelete(id) {
    await api.deleteExpense(id);
    setUndoId(id);
    await loadBootstrap(monthKey);
    setTimeout(() => setUndoId((curr) => (curr === id ? '' : curr)), 6000);
  }

  async function handleUndoDelete() {
    if (!undoId) return;
    const id = undoId;
    setUndoId('');
    await api.restoreExpense(id);
    await loadBootstrap(monthKey);
  }

  async function handleSaveSettings(patch) {
    await api.saveSettings(patch);
    await loadBootstrap(monthKey);
  }

  async function handleSaveCategory(catPayload) {
    const saved = await api.saveCategory(catPayload);
    await loadBootstrap(monthKey);
    return saved;
  }

  async function handleSavePaymentMethod(pmPayload) {
    const saved = await api.savePaymentMethod(pmPayload);
    await loadBootstrap(monthKey);
    return saved;
  }

  useEffect(() => {
    if (!isNativeSmsSupported()) return;
    const syncPerm = () => {
      checkSmsPermissionGranted().then((ok) => {
        if (ok) {
          setAutoSmsEnabled(true);
          setSmsStatusMsg((prev) =>
            prev && /denied|restricted|blocked/i.test(prev) ? 'SMS permission granted — auto-logging active' : prev
          );
        }
      });
    };
    syncPerm();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') syncPerm();
    });
    return () => sub.remove();
  }, []);

  const runInboxScan = useCallback(
    async (prefix = '') => {
      const currData = dataRef.current;
      if (scanningRef.current || !currData || !isNativeSmsSupported()) return { added: 0, scanned: 0 };
      scanningRef.current = true;
      try {
        const existingIds = seenSmsIdsRef.current;
        for (const t of currData.transactions) existingIds.add(t.id);

        const scan = await scanInboxAndAutoLog({
          categories: currData.categories,
          existingIds,
          saveTx: (tx) => api.addExpense(tx),
          onFinishBatch: () => loadBootstrap(monthKey),
        });
        if (scan.error) {
          setSmsStatusMsg(scan.error);
          return scan;
        }
        if (scan.added > 0) {
          const msg = `${prefix}Auto-added ${scan.added} SMS ${scan.added === 1 ? 'entry' : 'entries'} to Ledger.`;
          setSmsStatusMsg(msg);
          setSmsToast(msg);
          setTimeout(() => setSmsToast(''), 5000);
        } else if (prefix) {
          setSmsStatusMsg(`Scanned ${scan.scanned} SMS — all up to date.`);
        }
        return scan;
      } catch (err) {
        const msg = err?.message || 'Could not scan SMS inbox.';
        setSmsStatusMsg(msg);
        return { added: 0, scanned: 0, error: msg };
      } finally {
        scanningRef.current = false;
      }
    },
    [loadBootstrap, monthKey]
  );

  const hasData = Boolean(data);
  useEffect(() => {
    if (!autoSmsEnabled || !hasData || !isNativeSmsSupported()) return;
    const currData = dataRef.current;
    if (!currData) return;
    const existingIds = seenSmsIdsRef.current;
    for (const t of currData.transactions) existingIds.add(t.id);

    runInboxScan();

    const unsubscribeSms = subscribeToIncomingSms({
      categories: currData.categories,
      existingIds,
      saveTx: (tx) => api.addExpense(tx),
      onAfterAdd: async (tx) => {
        await loadBootstrap(monthKey);
        const msg = `Auto-logged SMS: ${tx.category} (${tx.amount})`;
        setSmsToast(msg);
        setTimeout(() => setSmsToast(''), 5000);
      },
      onStatus: setSmsStatusMsg,
    });

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') runInboxScan();
    });

    return () => {
      unsubscribeSms();
      appSub.remove();
    };
  }, [autoSmsEnabled, hasData, loadBootstrap, monthKey, runInboxScan]);

  const checkSharedSms = useCallback(async () => {
    if (!data || !isNativeSmsSupported()) return;
    const sharedText = await consumeSharedSmsText();
    if (!sharedText) return;
    try {
      const existingIds = seenSmsIdsRef.current;
      for (const t of data.transactions) existingIds.add(t.id);
      const res = await parseAndSaveSharedSms({
        text: sharedText,
        categories: data.categories,
        existingIds,
        saveTx: (tx) => api.addExpense(tx),
      });
      if (!res.ignored) {
        await loadBootstrap(monthKey);
        const msg = res.deduplicated
          ? `Already logged: ${res.transaction.merchant} (${res.transaction.amount})`
          : `Shared SMS logged: ${res.transaction.amount} • ${res.transaction.merchant}`;
        setSmsToast(msg);
        setSmsStatusMsg(msg);
        setTimeout(() => setSmsToast(''), 5000);
      } else {
        setSmsToast(`Shared text ignored: ${res.reason}`);
        setTimeout(() => setSmsToast(''), 4000);
      }
    } catch (err) {
      setSmsStatusMsg(err?.message || 'Could not log shared SMS');
    }
  }, [data, loadBootstrap, monthKey]);

  useEffect(() => {
    if (!data || !isNativeSmsSupported()) return;
    checkSharedSms();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') checkSharedSms();
    });
    return () => sub.remove();
  }, [data, checkSharedSms]);

  async function handleReadClipboardSms() {
    if (!data) return;
    const clip = await readClipboardText();
    if (!clip) {
      Alert.alert('Clipboard Empty', 'Copy any bank or UPI debit SMS first, then tap "Read Copied SMS".');
      return;
    }
    try {
      const existingIds = seenSmsIdsRef.current;
      for (const t of data.transactions) existingIds.add(t.id);
      const res = await parseAndSaveSharedSms({
        text: clip,
        categories: data.categories,
        existingIds,
        saveTx: (tx) => api.addExpense(tx),
      });
      if (res.ignored) {
        Alert.alert('Not a Debit SMS', `${res.reason}\n\nCopied text:\n${clip.slice(0, 140)}`);
        return;
      }
      await loadBootstrap(monthKey);
      const msg = res.deduplicated
        ? `Already logged: ${res.transaction.merchant} (${res.transaction.amount})`
        : `Logged ${res.transaction.amount} • ${res.transaction.merchant} (${res.transaction.category})`;
      setSmsToast(msg);
      setSmsStatusMsg(msg);
      setTimeout(() => setSmsToast(''), 5000);
    } catch (err) {
      Alert.alert('Save Failed', err?.message || 'Could not save copied SMS');
    }
  }

  async function handleEnableAutoSms() {
    const res = await requestSmsPermission();
    setSmsStatusMsg(res.reason);
    if (!res.granted) {
      if (res.blockedByAndroid) {
        Alert.alert(
          'Unlock Android SMS Permission',
          'Android blocks READ_SMS on APKs downloaded outside Google Play Store ("App was denied access").\n\nTwo easy options:\n• Tap "Open App Info" -> ⋮ (top-right) -> "Allow restricted settings" -> Permissions -> SMS -> Allow\n\nOR (works with ZERO permissions):\n• Copy any bank SMS & tap "Read Copied SMS", or Share any SMS directly to Finley!',
          [
            { text: 'Read Copied SMS', onPress: handleReadClipboardSms },
            { text: 'Open App Info', onPress: () => Linking.openSettings() },
            { text: 'Close', style: 'cancel' },
          ]
        );
      }
      return;
    }
    setAutoSmsEnabled(true);
    if (data) await runInboxScan('Enabled! ');
  }

  async function handleScanSmsNow() {
    if (!data) return;
    await runInboxScan('Manual scan: ');
  }

  function handleSignOut() {
    clearSession();
    setSessionUser(null);
    syncedUidRef.current = '';
    if (auth?.currentUser) signOut(auth);
  }

  if (!sessionLoaded || activeUser === undefined) {
    return (
      <SafeAreaProvider>
        <View style={[styles.center, { backgroundColor: theme.bg }]}>
          <ActivityIndicator size="large" color={theme.emerald} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        {!activeUser ? (
          <LoginScreen theme={theme} onToggleTheme={toggleTheme} onSessionLogin={(u) => setSessionUser(u)} />
        ) : !data && loading ? (
          <View style={[styles.center, { backgroundColor: theme.bg }]}>
            <ActivityIndicator size="large" color={theme.emerald} />
            <Text style={[styles.syncText, { color: theme.textMuted }]}>Syncing user &amp; records with PostgreSQL...</Text>
          </View>
        ) : error && !data ? (
          <View style={[styles.center, { backgroundColor: theme.bg }]}>
            <Text style={[styles.errText, { color: theme.rose }]}>{error}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={[styles.retryBtn, { backgroundColor: theme.heroBg }]} onPress={() => loadBootstrap(monthKey)}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
              <Pressable style={[styles.retryBtn, { backgroundColor: theme.rose }]} onPress={handleSignOut}>
                <Text style={styles.retryText}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        ) : data ? (
          <>
            <View style={{ flex: 1 }}>
              {tab === 'home' && (
                <HomeScreen
                  theme={theme}
                  onToggleTheme={toggleTheme}
                  data={data}
                  monthKey={monthKey}
                  onChangeMonth={(d) => setMonthKey((m) => shiftMonth(m, d))}
                  stealth={stealth}
                  onToggleStealth={() => setStealth((s) => !s)}
                  refreshing={loading}
                  onRefresh={() => loadBootstrap(monthKey)}
                  onOpenAdd={() => setTab('add')}
                  onOpenLedger={() => setTab('expenses')}
                  onOpenInsights={() => setTab('insights')}
                  autoSmsEnabled={autoSmsEnabled}
                  onEnableAutoSms={handleEnableAutoSms}
                  onScanSmsNow={handleScanSmsNow}
                  onReadClipboardSms={handleReadClipboardSms}
                  onOpenGuide={() => setGuideOpen(true)}
                />
              )}
              {tab === 'expenses' && (
                <ExpensesScreen
                  theme={theme}
                  transactions={data.transactions}
                  categories={data.categories}
                  paymentMethods={data.paymentMethods}
                  settings={data.settings}
                  stealth={stealth}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                />
              )}
              {tab === 'add' && (
                <AddScreen
                  theme={theme}
                  categories={data.categories}
                  paymentMethods={data.paymentMethods}
                  settings={data.settings}
                  onSubmit={handleAdd}
                  onSaveCategory={handleSaveCategory}
                  onSavePaymentMethod={handleSavePaymentMethod}
                  onReadClipboard={readClipboardText}
                />
              )}
              {tab === 'insights' && (
                <InsightsScreen
                  theme={theme}
                  monthKey={monthKey}
                  settings={data.settings}
                  stealth={stealth}
                  fullData={data}
                />
              )}
              {tab === 'settings' && (
                <SettingsScreen
                  theme={theme}
                  themeMode={themeMode}
                  onSetThemeMode={setThemeMode}
                  user={activeUser}
                  dbUser={data.user}
                  settings={data.settings}
                  categories={data.categories}
                  paymentMethods={data.paymentMethods}
                  currencyPresets={data.currencyPresets}
                  onSaveSettings={handleSaveSettings}
                  onSaveCategory={handleSaveCategory}
                  onSavePaymentMethod={handleSavePaymentMethod}
                  onChangePassword={(payload) => api.changePassword(payload)}
                  onSignOut={handleSignOut}
                  autoSmsEnabled={autoSmsEnabled}
                  smsStatusMsg={smsStatusMsg}
                  onEnableAutoSms={handleEnableAutoSms}
                  onScanSmsNow={handleScanSmsNow}
                  onReadClipboardSms={handleReadClipboardSms}
                  onOpenGuide={() => setGuideOpen(true)}
                />
              )}
              {tab === 'admin' && isAdmin && (
                <AdminScreen theme={theme} currentUid={activeUser.uid} settings={data.settings} />
              )}
            </View>

            <UserGuideModal
              visible={guideOpen}
              onClose={() => setGuideOpen(false)}
              theme={theme}
              autoSmsEnabled={autoSmsEnabled}
              onEnableAutoSms={handleEnableAutoSms}
            />

            {smsToast ? (
              <Pressable
                onPress={() => {
                  setSmsToast('');
                  setTab('expenses');
                }}
                style={[styles.undoBar, { backgroundColor: theme.emerald }]}
              >
                <Text style={styles.undoLabel}>{smsToast}</Text>
                <Text style={[styles.undoAction, { color: '#fff' }]}>VIEW HISTORY</Text>
              </Pressable>
            ) : null}

            {undoId ? (
              <View style={[styles.undoBar, { backgroundColor: theme.heroBg }]}>
                <Text style={styles.undoLabel}>Entry deleted</Text>
                <Pressable onPress={handleUndoDelete}>
                  <Text style={[styles.undoAction, { color: theme.emerald }]}>UNDO</Text>
                </Pressable>
              </View>
            ) : null}

            <View
              style={[
                styles.tabBar,
                { backgroundColor: theme.surface, borderTopColor: theme.border },
                theme.shadow,
              ]}
            >
              {tabs.map((t) => {
                const active = tab === t.key;
                if (t.key === 'add') {
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                        setTab('add');
                      }}
                      style={styles.addWrap}
                    >
                      <View
                        style={[
                          styles.addCircle,
                          { backgroundColor: theme.primary },
                          theme.shadow,
                        ]}
                      >
                        <Ionicons name="add" size={28} color="#fff" />
                      </View>
                    </Pressable>
                  );
                }
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setTab(t.key);
                    }}
                    style={styles.tabItem}
                  >
                    <Ionicons
                      name={active ? t.activeIcon : t.icon}
                      size={21}
                      color={active ? theme.primary : theme.textSubtle}
                    />
                    <Text
                      style={[
                        styles.tabLabel,
                        { color: active ? theme.primary : theme.textMuted, fontWeight: active ? '800' : '600' },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  syncText: { marginTop: 12, fontWeight: '600' },
  errText: { textAlign: 'center', marginBottom: 12 },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  retryText: { color: '#fff', fontWeight: '700' },
  undoBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14 },
  undoLabel: { color: '#fff', fontWeight: '600' },
  undoAction: { fontWeight: '800' },
  tabBar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingVertical: 8, paddingHorizontal: 6 },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 10 },
  addWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: -22 },
  addCircle: { width: 52, height: 52, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
});
