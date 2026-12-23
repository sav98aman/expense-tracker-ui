import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { ENV_CONFIG } from './src/config/env';
import { APP_VERSION, api } from './src/services/api';
import { logEvent, logScreen, setUser as setAnalyticsUser } from './src/services/analytics';
import { isCompatibleAppUpdateUrl } from './src/services/appUpdater';
import { auth, isFirebaseConfigured } from './src/services/firebase';
import {
  clearSession,
  getSessionToken,
  getSessionUser,
  hydrateSession,
  subscribeAuthExpired,
} from './src/services/session';
import {
  registerAndroidFcmDevice,
  subscribeToFcmEvents,
  unregisterCurrentPushToken,
} from './src/services/pushNotifications';
import {
  checkSmsPermissionGranted,
  consumeSharedSmsText,
  hasSmsConsent,
  isNativeSmsSupported,
  parseAndSaveSharedSms,
  readClipboardText,
  requestSmsPermission,
  setSmsConsent,
  scanInboxAndAutoLog,
  subscribeToIncomingSms,
} from './src/services/smsAutoReader';
import { getTheme, useResponsive, webCursor } from './src/theme';
import { checkRouteAccess } from './src/utils/planAccess';
import { shiftMonth, todayIsoDate } from './src/utils/format';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { AddScreen } from './src/screens/AddScreen';
import { ExpensesScreen } from './src/screens/ExpensesScreen';
import { InsightsScreen } from './src/screens/InsightsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AdminScreen } from './src/screens/AdminScreen';
import { BottomSheet } from './src/components/BottomSheet';
import { GUIDE_STEPS, UserGuideModal } from './src/components/UserGuideModal';
import { SubscriptionsHubModal } from './src/components/SubscriptionsHubModal';
import { CategoriesAndChannelsModal } from './src/components/CategoriesAndChannelsModal';
import { OnboardingModal } from './src/components/OnboardingModal';
import { AppUpdateModal } from './src/components/AppUpdateModal';
import { AppShell } from './src/components/ui/AppShell';
import { FinleyLogo } from './src/components/ui/FinleyLogo';
import { SplashScreen } from './src/components/ui/SplashScreen';
import { AppButton } from './src/components/ui/AppPrimitives';
import { I18nProvider, useI18n } from './src/i18n/I18nContext';

function SettingsI18nSync({ settings }) {
  const { syncFromSettings } = useI18n();
  useEffect(() => {
    if (settings?.PreferredLanguage) {
      syncFromSettings(settings);
    }
  }, [settings?.PreferredLanguage, settings?.LanguageMode, syncFromSettings]);
  return null;
}

const BASE_TABS = [
  { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'expenses', label: 'History', icon: 'receipt-outline', activeIcon: 'receipt' },
  { key: 'add', label: 'Add', icon: 'add', activeIcon: 'add' },
  { key: 'insights', label: 'Insights', icon: 'pie-chart-outline', activeIcon: 'pie-chart' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
];

const WEB_PATH_TO_TAB = {
  '/': 'home',
  '/history': 'expenses',
  '/expenses': 'expenses',
  '/insights': 'insights',
  '/settings': 'settings',
  '/add': 'add',
  '/admin': 'admin',
};

const TAB_TO_WEB_PATH = {
  home: '/',
  expenses: '/history',
  insights: '/insights',
  settings: '/settings',
  add: '/add',
  admin: '/admin',
};

function getWebTabFromLocation() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'home';
  const raw = (window.location?.pathname || '/').replace(/\/+$/, '') || '/';
  return WEB_PATH_TO_TAB[raw.toLowerCase()] || 'home';
}

export default function App() {
  return (
    <I18nProvider>
      <FinleyAppRoot />
    </I18nProvider>
  );
}

function FinleyAppRoot() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (!document.getElementById('finley-google-fonts')) {
      const link = document.createElement('link');
      link.id = 'finley-google-fonts';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Gujarati:wght@400;600;700&family=Noto+Sans+Gurmukhi:wght@400;600;700&family=Noto+Sans+Kannada:wght@400;600;700&family=Noto+Sans+Malayalam:wght@400;600;700&family=Noto+Sans+Oriya:wght@400;600;700&family=Noto+Sans+Tamil:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap';
      document.head.appendChild(link);
    }
    document.body.style.fontFamily = "'Instrument Sans', 'Plus Jakarta Sans', 'Noto Sans Devanagari', 'Noto Sans Telugu', 'Noto Sans Tamil', 'Noto Sans Kannada', 'Noto Sans Malayalam', 'Noto Sans Bengali', 'Noto Sans Gujarati', 'Noto Sans Gurmukhi', 'Noto Sans Oriya', -apple-system, BlinkMacSystemFont, sans-serif";
  }, []);

  const [user, setUser] = useState(isFirebaseConfigured ? undefined : null);
  const [sessionUser, setSessionUser] = useState(() => getSessionUser());
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [tab, setTab] = useState(() => (Platform.OS === 'web' ? getWebTabFromLocation() : 'home'));
  const tabHistoryRef = useRef([]);
  const [monthKey, setMonthKey] = useState(() => todayIsoDate().slice(0, 7));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stealth, setStealth] = useState(false);
  const [undoId, setUndoId] = useState('');
  const [autoSmsEnabled, setAutoSmsEnabled] = useState(false);
  const [smsDisclosureOpen, setSmsDisclosureOpen] = useState(false);
  const [smsConsentAccepted, setSmsConsentAccepted] = useState(false);
  const [smsConsentReady, setSmsConsentReady] = useState(false);
  const [smsStatusMsg, setSmsStatusMsg] = useState('');
  const [smsToast, setSmsToast] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(null);
  const [subsModalTab, setSubsModalTab] = useState(null);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [upgradeGateNotice, setUpgradeGateNotice] = useState(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDismissedForUid, setOnboardingDismissedForUid] = useState('');
  const [dismissedUpdateVer, setDismissedUpdateVer] = useState('');
  const [startupUpdate, setStartupUpdate] = useState(null);
  const [splashReady, setSplashReady] = useState(
    () => Platform.OS === 'web' && getWebTabFromLocation() !== 'home'
  );
  const [pushStatus, setPushStatus] = useState(null);
  const syncedUidRef = useRef('');
  const syncInFlightRef = useRef(false);
  const seenSmsIdsRef = useRef(new Set());
  const scanningRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  const { isWide } = useResponsive();
  const theme = getTheme();

  const activeUser = user || sessionUser;

  useEffect(() => {
    logEvent('finley_app_opened', { platform: Platform.OS, app_version: APP_VERSION });
  }, []);

  useEffect(() => {
    setAnalyticsUser(activeUser?.uid || null);
  }, [activeUser?.uid]);

  useEffect(() => {
    const screenName = activeUser ? `tab_${tab}` : 'login';
    logScreen(screenName, activeUser ? 'MainTab' : 'LoginScreen');
  }, [tab, activeUser?.uid]);

  useEffect(() => {
    let active = true;
    setSmsConsentAccepted(false);
    setSmsConsentReady(false);
    if (!activeUser?.uid || !isNativeSmsSupported()) {
      setSmsConsentReady(true);
      return () => {
        active = false;
      };
    }
    hasSmsConsent(activeUser.uid)
      .then((accepted) => {
        if (active) setSmsConsentAccepted(accepted);
      })
      .finally(() => {
        if (active) setSmsConsentReady(true);
      });
    return () => {
      active = false;
    };
  }, [activeUser?.uid]);

  const navigateToTab = useCallback((nextTab) => {
    setTab((currentTab) => {
      if (currentTab !== nextTab) {
        tabHistoryRef.current.push(currentTab);
      }
      return nextTab;
    });
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history?.pushState) {
      const targetPath = TAB_TO_WEB_PATH[nextTab] || '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab: nextTab }, '', targetPath);
      }
    }
  }, []);

  const goToTourStep = useCallback(
    (nextIndex) => {
      if (nextIndex === null || nextIndex < 0 || nextIndex >= GUIDE_STEPS.length) {
        setTourStepIndex(null);
        return;
      }
      const step = GUIDE_STEPS[nextIndex];
      setTourStepIndex(nextIndex);
      if (step?.target) {
        navigateToTab(step.target);
      }
    },
    [navigateToTab]
  );

  const activeTourStep = tourStepIndex !== null ? GUIDE_STEPS[tourStepIndex] : null;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onPopState = () => {
      setTab(getWebTabFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleGoBack = useCallback(() => {
    if (tourStepIndex !== null) {
      setTourStepIndex(null);
      return true;
    }
    if (smsDisclosureOpen) {
      setSmsDisclosureOpen(false);
      return true;
    }
    const onboardingVisible = onboardingOpen || Boolean(
      data &&
        activeUser?.uid &&
        !data.user?.quickSetupDone &&
        Number(data.settings?.MonthlySalary || 0) <= 0 &&
        onboardingDismissedForUid !== activeUser.uid
    );
    if (onboardingVisible) {
      setOnboardingOpen(false);
      setOnboardingDismissedForUid(activeUser?.uid || 'done');
      return true;
    }
    if (categoriesModalOpen) {
      setCategoriesModalOpen(false);
      return true;
    }
    if (guideOpen) {
      setGuideOpen(false);
      return true;
    }
    if (subsModalTab) {
      setUpgradeGateNotice(null);
      setSubsModalTab(null);
      return true;
    }
    const previousTab = tabHistoryRef.current.pop();
    if (previousTab) {
      setTab(previousTab);
      return true;
    }
    if (tab !== 'home') {
      setTab('home');
      return true;
    }
    return false;
  }, [activeUser?.uid, categoriesModalOpen, data, guideOpen, onboardingDismissedForUid, onboardingOpen, smsDisclosureOpen, subsModalTab, tab, tourStepIndex]);

  const handleGoBackRef = useRef(handleGoBack);
  handleGoBackRef.current = handleGoBack;

  const iosSwipeBackResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gesture) => {
          if (Platform.OS !== 'ios') return false;
          const startedNearEdge = gesture.x0 <= 28;
          const swipingRight = gesture.dx > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;
          return startedNearEdge && swipingRight;
        },
        onPanResponderRelease: (_evt, gesture) => {
          if (gesture.dx > 65 || gesture.vx > 0.55) {
            handleGoBackRef.current?.();
          }
        },
      }),
    []
  );

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', handleGoBack);
    return () => subscription.remove();
  }, [handleGoBack]);

  useEffect(() => {
    return subscribeAuthExpired(() => {
      syncedUidRef.current = '';
      setSessionUser(null);
      setData(null);
      setError('');
      if (auth?.currentUser) signOut(auth).catch(() => {});
    });
  }, []);

  useEffect(() => {
    api.warmUp();
    api
      .checkAppVersion(getSessionUser()?.uid || '')
      .then((res) => {
        if (res) setStartupUpdate(res);
      })
      .catch(() => {});
    const t = setTimeout(() => setSplashReady(true), ENV_CONFIG.timings.minSplashMs);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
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
      } else if (!auth?.currentUser && getSessionToken() && !syncedUidRef.current) {
        syncedUidRef.current = getSessionUser()?.uid || 'session';
        await api.refreshSession().catch(() => {});
      }
      const res = await api.bootstrap(targetMonth);
      setData(res);
      setLastSyncedAt(Date.now());
      return res;
    } catch (err) {
      if (err?.code === 'PLAN_UPGRADE_REQUIRED') {
        const currentMonth = todayIsoDate().slice(0, 7);
        setUpgradeGateNotice({
          title: err?.details?.title || 'Upgrade Plan Required',
          message: err.message,
          pendingMonthKey: targetMonth,
        });
        setSubsModalTab('membership');
        if (!dataRef.current && targetMonth !== currentMonth) {
          setMonthKey(currentMonth);
        }
        return null;
      }
      syncedUidRef.current = '';
      setError(err.message || 'Could not sync with PostgreSQL backend');
      return null;
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  const handleChangeMonth = useCallback(
    (delta) => {
      const nextMonth = shiftMonth(monthKey, delta);
      const access = checkRouteAccess(dataRef.current?.subscription, 'month:past', {
        monthKey: nextMonth,
      });
      if (!access.allowed) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        setUpgradeGateNotice({
          title: access.title || 'Upgrade Plan Required',
          message: access.message,
          pendingMonthKey: nextMonth,
        });
        setSubsModalTab('membership');
        return;
      }
      setMonthKey(nextMonth);
    },
    [monthKey]
  );

  const silentSyncBootstrap = useCallback(async () => {
    if (!dataRef.current || syncInFlightRef.current || (!auth?.currentUser && !getSessionUser())) return;
    syncInFlightRef.current = true;
    try {
      const res = await api.bootstrap(monthKey);
      if (res) {
        setData(res);
        setLastSyncedAt(Date.now());
      }
    } catch {
      // Best-effort background sync; keep current UI state intact.
    } finally {
      syncInFlightRef.current = false;
    }
  }, [monthKey]);

  useEffect(() => {
    if (activeUser) loadBootstrap(monthKey);
    else {
      setData(null);
      setLastSyncedAt(null);
    }
  }, [activeUser, monthKey, loadBootstrap]);

  useEffect(() => {
    if (!activeUser) return undefined;
    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        silentSyncBootstrap();
      }
    });

    let cleanupWeb = () => {};
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onFocus = () => silentSyncBootstrap();
      const onVisibility = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          silentSyncBootstrap();
        }
      };
      window.addEventListener('focus', onFocus);
      window.addEventListener('online', onFocus);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibility);
      }
      cleanupWeb = () => {
        window.removeEventListener('focus', onFocus);
        window.removeEventListener('online', onFocus);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibility);
        }
      };
    }

    const timer = setInterval(() => {
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      if (AppState.currentState && AppState.currentState !== 'active' && Platform.OS !== 'web') {
        return;
      }
      silentSyncBootstrap();
    }, 45000);

    return () => {
      appSub.remove();
      cleanupWeb();
      clearInterval(timer);
    };
  }, [activeUser, silentSyncBootstrap]);

  const { t } = useI18n();
  const role = data?.user?.role || 'user';
  const isAdmin = role === 'admin';

  const tabs = useMemo(() => {
    const localizedBase = [
      { key: 'home', label: t('nav.home'), icon: 'home-outline', activeIcon: 'home' },
      { key: 'expenses', label: t('nav.history'), icon: 'receipt-outline', activeIcon: 'receipt' },
      { key: 'add', label: t('add.tabExpense'), icon: 'add', activeIcon: 'add' },
      { key: 'insights', label: t('nav.insights'), icon: 'pie-chart-outline', activeIcon: 'pie-chart' },
      { key: 'settings', label: t('nav.settings'), icon: 'settings-outline', activeIcon: 'settings' },
    ];
    if (!isAdmin) return localizedBase;
    return [
      ...localizedBase,
      { key: 'admin', label: t('nav.admin'), icon: 'shield-checkmark-outline', activeIcon: 'shield-checkmark' },
    ];
  }, [isAdmin, t]);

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

  async function handleCompleteOnboarding({ settingsPatch, categoryUpdates = [], newPaymentMethod }) {
    await api.saveSettings(settingsPatch);
    for (const cat of categoryUpdates) {
      await api.saveCategory(cat);
    }
    if (newPaymentMethod) {
      await api.savePaymentMethod(newPaymentMethod);
    }
    setOnboardingDismissedForUid(activeUser?.uid || 'done');
    setOnboardingOpen(false);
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
    if (!smsConsentReady) return;
    if (!smsConsentAccepted) {
      setAutoSmsEnabled(false);
      return;
    }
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
  }, [activeUser?.uid, smsConsentAccepted, smsConsentReady]);

  const runInboxScan = useCallback(
    async (prefix = '') => {
      const currData = dataRef.current;
      if (scanningRef.current || !currData || !isNativeSmsSupported() || !smsConsentAccepted) {
        return { added: 0, scanned: 0 };
      }
      scanningRef.current = true;
      try {
        const existingIds = seenSmsIdsRef.current;
        for (const t of currData.transactions) existingIds.add(t.id);

        const scan = await scanInboxAndAutoLog({
          categories: currData.categories,
          existingIds,
          existingTransactions: currData.transactions,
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
    [loadBootstrap, monthKey, smsConsentAccepted]
  );

  const hasData = Boolean(data);
  useEffect(() => {
    if (!autoSmsEnabled || !smsConsentAccepted || !hasData || !isNativeSmsSupported()) return;
    const currData = dataRef.current;
    if (!currData) return;
    const existingIds = seenSmsIdsRef.current;
    for (const t of currData.transactions) existingIds.add(t.id);

    runInboxScan();

    const unsubscribeSms = subscribeToIncomingSms({
      categories: currData.categories,
      existingIds,
      existingTransactions: currData.transactions,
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
  }, [autoSmsEnabled, hasData, loadBootstrap, monthKey, runInboxScan, smsConsentAccepted]);

  useEffect(() => {
    if (!hasData) return;
    let active = true;
    registerAndroidFcmDevice({ requestPermissionIfPrompted: true })
      .then((res) => {
        if (active) setPushStatus(res);
      })
      .catch(() => {});

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        registerAndroidFcmDevice({ requestPermissionIfPrompted: false })
          .then((res) => {
            if (active) setPushStatus(res);
          })
          .catch(() => {});
      }
    });

    const unsubscribeFcm = subscribeToFcmEvents({
      onForegroundNotification: () => {
        loadBootstrap(monthKey);
      },
      onNotificationTap: (payload) => {
        const target = String(payload?.deepLink || '').trim().toLowerCase();
        if (target === 'subscriptions') {
          setSubsModalTab('recurring');
        } else if (target === 'expenses' || target === 'insights' || target === 'home') {
          navigateToTab(target);
        }
      },
    });

    return () => {
      active = false;
      appSub.remove();
      unsubscribeFcm();
    };
  }, [hasData, loadBootstrap, monthKey]);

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
        existingTransactions: data.transactions,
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
        existingTransactions: data.transactions,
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

  function handleEnableAutoSms() {
    setSmsDisclosureOpen(true);
  }

  async function handleConfirmSmsDisclosure() {
    setSmsDisclosureOpen(false);
    if (!activeUser?.uid) return;
    const savedConsent = await setSmsConsent(activeUser.uid, true);
    if (!savedConsent) {
      setSmsStatusMsg('Could not save SMS consent on this build. Please install the latest Finley APK and try again.');
      return;
    }
    setSmsConsentAccepted(true);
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
  }

  async function handleDisableAutoSms() {
    if (!activeUser?.uid) return;
    const saved = await setSmsConsent(activeUser.uid, false);
    if (!saved) {
      setSmsStatusMsg('Could not update SMS consent on this build. Please install the latest Finley APK and try again.');
      return;
    }
    setSmsConsentAccepted(false);
    setAutoSmsEnabled(false);
    setSmsStatusMsg('Automatic SMS capture is off. You can still import a message using copy or share.');
  }

  async function handleScanSmsNow() {
    if (!data || !smsConsentAccepted) return;
    await runInboxScan('Manual scan: ');
  }

  async function handleSignOut() {
    await unregisterCurrentPushToken();
    if (getSessionToken()) {
      api.logoutAll();
    }
    clearSession();
    setSessionUser(null);
    setData(null);
    setPushStatus(null);
    syncedUidRef.current = '';
    if (auth?.currentUser) signOut(auth);
  }

  const appUpdate = data?.appUpdate || startupUpdate;
  const updateLinkReady = isCompatibleAppUpdateUrl(appUpdate?.storeUrl, Platform.OS);
  const forceUpdateBlocked = Boolean(
    appUpdate?.updateRequired && appUpdate?.updateType === 'FORCE' && updateLinkReady
  );

  if (!splashReady || !sessionLoaded || activeUser === undefined || (activeUser && !data && !error)) {
    return (
      <SafeAreaProvider>
        <SplashScreen
          theme={theme}
          statusText={activeUser ? 'Opening your workspace...' : 'Checking updates & starting Finley...'}
          appUpdate={forceUpdateBlocked ? appUpdate : null}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SettingsI18nSync settings={data?.settings} />
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <StatusBar style="dark" />
        <BottomSheet
          isOpen={smsDisclosureOpen}
          onClose={() => setSmsDisclosureOpen(false)}
          title="How Finley uses SMS"
          subtitle="Automatic capture is optional."
          theme={theme}
          maxWidth={480}
          footer={
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AppButton
                title="Not Now"
                variant="secondary"
                onPress={() => setSmsDisclosureOpen(false)}
                theme={theme}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Agree & Continue"
                onPress={handleConfirmSmsDisclosure}
                theme={theme}
                style={{ flex: 1 }}
              />
            </View>
          }
        >
          <Text style={{ fontSize: 13, lineHeight: 19, color: theme.textMuted }}>
            If you enable automatic capture, Finley reads SMS message text and time to find bank and UPI transaction alerts.
          </Text>
          <View style={{ gap: 9, marginTop: 12 }}>
            <Text style={{ fontSize: 13, lineHeight: 19, color: theme.text }}>
              • Inbox scans check up to 100 messages from the last 7 days on this device. Matching transaction details are saved to your Finley account.
            </Text>
            <Text style={{ fontSize: 13, lineHeight: 19, color: theme.text }}>
              • While enabled, incoming debit-like SMS text may be sent securely to Finley’s server for parsing. Parsed transaction details are saved to your account for syncing.
            </Text>
            <Text style={{ fontSize: 13, lineHeight: 19, color: theme.text }}>
              • You can decline and use manual entry, or copy/share an SMS to Finley without granting SMS access. You can revoke SMS access in Android Settings.
            </Text>
          </View>
        </BottomSheet>
        {forceUpdateBlocked ? (
          <SplashScreen theme={theme} appUpdate={appUpdate} />
        ) : !activeUser ? (
          <LoginScreen theme={theme} onSessionLogin={(u) => setSessionUser(u)} />
        ) : !data && error ? (
          <View style={styles.center}>
            <View
              style={[
                styles.errorCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
                theme.shadowStrong,
              ]}
            >
              <Ionicons name="cloud-offline-outline" size={30} color={theme.rose} />
              <Text style={[styles.syncText, { color: theme.text }]}>Unable to load workspace</Text>
              <Text style={[styles.errText, { color: theme.textMuted }]}>{error}</Text>
              <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
                <AppButton
                  title="Retry"
                  icon="refresh"
                  onPress={() => loadBootstrap(monthKey)}
                  theme={theme}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Sign Out"
                  variant="dangerSoft"
                  onPress={handleSignOut}
                  theme={theme}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        ) : !data ? null : (
          <AppShell
            theme={theme}
            tab={tab}
            tabs={tabs}
            onSelectTab={navigateToTab}
            canGoBack={tab !== 'home'}
            onGoBack={handleGoBack}
            user={activeUser}
            dbUser={data.user}
            subscription={data.subscription}
            monthKey={monthKey}
            onChangeMonth={handleChangeMonth}
            stealth={stealth}
            onToggleStealth={() => setStealth((s) => !s)}
            refreshing={loading}
            onRefresh={() => loadBootstrap(monthKey)}
            lastSyncedAt={lastSyncedAt}
            onOpenSubscriptions={(tabName = 'recurring') => {
              setUpgradeGateNotice(null);
              setSubsModalTab(tabName);
            }}
            onOpenCategoriesModal={() => setCategoriesModalOpen(true)}
            onOpenGuide={() => setGuideOpen(true)}
            onSignOut={handleSignOut}
          >
            <AppUpdateModal
              visible={Boolean(
                appUpdate?.updateRequired
                  && appUpdate?.updateType === 'SOFT'
                  && updateLinkReady
                  && dismissedUpdateVer !== String(appUpdate?.latestVersion || 'dismissed')
              )}
              appUpdate={appUpdate}
              onDismiss={() => setDismissedUpdateVer(String(appUpdate?.latestVersion || 'dismissed'))}
              theme={theme}
            />
            <View
              style={{ flex: 1 }}
              {...(Platform.OS === 'ios' ? iosSwipeBackResponder.panHandlers : {})}
            >
              {activeTourStep ? (
                <View
                  style={{
                    marginHorizontal: 14,
                    marginTop: 10,
                    marginBottom: 4,
                    padding: 12,
                    borderRadius: 14,
                    backgroundColor: theme.surface,
                    borderWidth: 1.5,
                    borderColor: theme.primary,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <Ionicons name="navigate" size={14} color={theme.primary} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>
                        Tour Step {tourStepIndex + 1} of {GUIDE_STEPS.length}: {activeTourStep.title}
                      </Text>
                    </View>
                    <Pressable onPress={() => setTourStepIndex(null)} hitSlop={8} style={webCursor}>
                      <Ionicons name="close" size={17} color={theme.textMuted} />
                    </Pressable>
                  </View>
                  <Text style={{ fontSize: 12, color: theme.textMuted, lineHeight: 17 }}>
                    {activeTourStep.tourHint}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.emerald, flex: 1 }} numberOfLines={1}>
                      {activeTourStep.nav}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {tourStepIndex > 0 ? (
                        <AppButton
                          title="Back"
                          variant="secondary"
                          size="sm"
                          onPress={() => goToTourStep(tourStepIndex - 1)}
                          theme={theme}
                        />
                      ) : null}
                      {tourStepIndex === 0 ? (
                        <AppButton
                          title="Setup"
                          variant="secondary"
                          size="sm"
                          onPress={() => setOnboardingOpen(true)}
                          theme={theme}
                        />
                      ) : null}
                      <AppButton
                        title={tourStepIndex + 1 < GUIDE_STEPS.length ? 'Next ›' : 'Finish'}
                        size="sm"
                        onPress={() =>
                          tourStepIndex + 1 < GUIDE_STEPS.length
                            ? goToTourStep(tourStepIndex + 1)
                            : setTourStepIndex(null)
                        }
                        theme={theme}
                      />
                    </View>
                  </View>
                </View>
              ) : null}
              {tab === 'home' && (
                <HomeScreen
                  theme={theme}
                  data={data}
                  monthKey={monthKey}
                  onChangeMonth={handleChangeMonth}
                  stealth={stealth}
                  onToggleStealth={() => setStealth((s) => !s)}
                  refreshing={loading}
                  onRefresh={() => loadBootstrap(monthKey)}
                  onOpenAdd={() => navigateToTab('add')}
                  onOpenLedger={() => navigateToTab('expenses')}
                  onOpenInsights={() => navigateToTab('insights')}
                  onOpenQuickSetup={() => setOnboardingOpen(true)}
                  autoSmsEnabled={autoSmsEnabled}
                  onEnableAutoSms={handleEnableAutoSms}
                  onScanSmsNow={handleScanSmsNow}
                  onReadClipboardSms={handleReadClipboardSms}
                  onOpenGuide={() => setGuideOpen(true)}
                  onStartTour={(idx = 0) => goToTourStep(idx)}
                  onOpenSubscriptions={(tabName = 'recurring') => setSubsModalTab(tabName)}
                  onOpenCategoriesModal={() => setCategoriesModalOpen(true)}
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
                  onSaveCategory={handleSaveCategory}
                  onSavePaymentMethod={handleSavePaymentMethod}
                />
              )}
              {tab === 'add' && (
                <AddScreen
                  theme={theme}
                  categories={data.categories}
                  paymentMethods={data.paymentMethods}
                  settings={data.settings}
                  onSubmit={handleAdd}
                  onSaveSettings={handleSaveSettings}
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
                  onOpenMembership={() => {
                    setUpgradeGateNotice(null);
                    setSubsModalTab('membership');
                  }}
                />
              )}
              {tab === 'settings' && (
                <SettingsScreen
                  theme={theme}
                  user={activeUser}
                  dbUser={data.user}
                  settings={data.settings}
                  currencyPresets={data.currencyPresets}
                  onSaveSettings={handleSaveSettings}
                  onChangePassword={(payload) => api.changePassword(payload)}
                  onSignOut={handleSignOut}
                  onOpenQuickSetup={() => setOnboardingOpen(true)}
                  autoSmsEnabled={autoSmsEnabled}
                  smsStatusMsg={smsStatusMsg}
                  onEnableAutoSms={handleEnableAutoSms}
                  onDisableAutoSms={handleDisableAutoSms}
                  onScanSmsNow={handleScanSmsNow}
                  onReadClipboardSms={handleReadClipboardSms}
                  onOpenGuide={() => setGuideOpen(true)}
                  subscription={data.subscription}
                  onOpenSubscriptions={(tabName = 'membership') => setSubsModalTab(tabName)}
                  pushStatus={pushStatus}
                  onEnablePush={async () => {
                    const res = await registerAndroidFcmDevice({ requestPermissionIfPrompted: true });
                    setPushStatus(res);
                    return res;
                  }}
                  onRefreshPushStatus={async () => {
                    const res = await registerAndroidFcmDevice({ requestPermissionIfPrompted: false });
                    setPushStatus(res);
                    return res;
                  }}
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
              onStartTour={(idx = 0) => goToTourStep(idx)}
              onNavigate={(target) => {
                if (target === 'subscriptions') setSubsModalTab('recurring');
                else navigateToTab(target);
              }}
            />

            <SubscriptionsHubModal
              visible={Boolean(subsModalTab)}
              initialTab={subsModalTab || 'recurring'}
              gateNotice={upgradeGateNotice}
              onClose={() => {
                setUpgradeGateNotice(null);
                setSubsModalTab(null);
              }}
              theme={theme}
              data={data}
              onSaveCategory={handleSaveCategory}
              onSavePaymentMethod={handleSavePaymentMethod}
              onRefreshBootstrap={async () => {
                const pending = upgradeGateNotice?.pendingMonthKey;
                const refreshed = await loadBootstrap(monthKey);
                if (pending && refreshed?.subscription) {
                  const access = checkRouteAccess(refreshed.subscription, 'month:past', {
                    monthKey: pending,
                  });
                  if (access.allowed) {
                    setUpgradeGateNotice(null);
                    setMonthKey(pending);
                  }
                }
              }}
            />

            <CategoriesAndChannelsModal
              visible={categoriesModalOpen}
              onClose={() => setCategoriesModalOpen(false)}
              theme={theme}
              categories={data.categories}
              paymentMethods={data.paymentMethods}
              settings={data.settings}
              onSaveCategory={handleSaveCategory}
              onSavePaymentMethod={handleSavePaymentMethod}
            />

            <OnboardingModal
              visible={Boolean(
                onboardingOpen ||
                  (data &&
                    activeUser?.uid &&
                    !data.user?.quickSetupDone &&
                    Number(data.settings?.MonthlySalary || 0) <= 0 &&
                    onboardingDismissedForUid !== activeUser.uid)
              )}
              theme={theme}
              data={data}
              onComplete={handleCompleteOnboarding}
              onSkip={() => {
                setOnboardingOpen(false);
                setOnboardingDismissedForUid(activeUser?.uid || 'done');
              }}
              onEnableAutoSms={handleEnableAutoSms}
            />

            {smsToast ? (
              <Pressable
                onPress={() => {
                  setSmsToast('');
                  navigateToTab('expenses');
                }}
                style={[styles.floatingToast, { backgroundColor: theme.emerald }, theme.shadowStrong, webCursor]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Ionicons name="sparkles" size={16} color="#fff" />
                  <Text style={styles.undoLabel}>{smsToast}</Text>
                </View>
                <Text style={[styles.undoAction, { color: '#fff' }]}>VIEW LEDGER</Text>
              </Pressable>
            ) : null}

            {undoId ? (
              <View style={[styles.floatingToast, { backgroundColor: theme.text }, theme.shadowStrong]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="trash-outline" size={16} color={theme.bg} />
                  <Text style={[styles.undoLabel, { color: theme.bg }]}>Entry removed</Text>
                </View>
                <Pressable onPress={handleUndoDelete} style={webCursor}>
                  <Text style={[styles.undoAction, { color: theme.emerald }]}>UNDO</Text>
                </Pressable>
              </View>
            ) : null}

            {!isWide ? (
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
                          navigateToTab('add');
                        }}
                        style={styles.addWrap}
                      >
                        <View
                          style={[
                            styles.addCircle,
                            { backgroundColor: theme.primary },
                            theme.shadowStrong,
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
                        navigateToTab(t.key);
                      }}
                      style={styles.tabItem}
                    >
                      <View
                        style={[
                          styles.tabPillWrap,
                          { paddingHorizontal: tabs.length > 5 ? 6 : 12 },
                          active && { backgroundColor: theme.brandSoft || theme.primarySoft },
                        ]}
                      >
                        <Ionicons
                          name={active ? t.activeIcon : t.icon}
                          size={tabs.length > 5 ? 19 : 20}
                          color={active ? theme.primary : theme.textMuted}
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.tabLabel,
                            {
                              fontSize: tabs.length > 5 ? 9.5 : 10.5,
                              color: active ? theme.primary : theme.textMuted,
                              fontWeight: active ? '700' : '600',
                            },
                          ]}
                        >
                          {t.label}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </AppShell>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  splashIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncText: { marginTop: 14, fontWeight: '800', fontSize: 16 },
  errorCard: {
    width: '100%',
    maxWidth: 420,
    padding: 28,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
  },
  errText: { textAlign: 'center', marginTop: 6, marginBottom: 14, fontSize: 13, lineHeight: 19 },
  floatingToast: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 18,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
  },
  undoLabel: { color: '#fff', fontWeight: '700', fontSize: 13 },
  undoAction: { fontWeight: '900', fontSize: 12, letterSpacing: 0.4 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 8 : 7,
    paddingHorizontal: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  tabPillWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    minWidth: 0,
  },
  tabLabel: { fontSize: 10.5 },
  addWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', marginTop: -24 },
  addCircle: {
    width: 50,
    height: 50,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
