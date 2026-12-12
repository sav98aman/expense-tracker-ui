import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ENV_CONFIG } from '../config/env';
import { isNativeSmsSupported } from '../services/smsAutoReader';
import { api } from '../services/api';
import { formatMoney } from '../utils/format';
import { RADII, useResponsive, webCursor } from '../theme';
import { evaluatePasswordRules, validateStrongPassword } from '../utils/authValidation';
import {
  AlertBanner,
  AppButton,
  Badge,
  Card,
  ConfirmModal,
  InputField,
  SectionHeader,
} from '../components/ui/AppPrimitives';

const CURRENCY_LABELS = { INR: 'INR (₹)', USD: 'USD ($)', EUR: 'EUR (€)', GBP: 'GBP (£)', AED: 'AED' };
const THRESHOLD_PRESETS = [70, 75, 80, 85, 90];

function formatHourLabel(hour) {
  const h = ((Number(hour) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

function toPercentText(rawDecimal) {
  const num = Number(rawDecimal);
  if (!Number.isFinite(num) || num <= 0) return '80';
  const pct = num <= 1 ? num * 100 : num;
  return String(Math.round(pct));
}

function getPushDiagnosticMeta(pushStatus, notifPrefs, notifLoading, notifError) {
  if (notifError && !notifPrefs) {
    return {
      overallLabel: 'Configuration Error',
      overallTone: 'danger',
      firebaseStatus: pushStatus?.needsGoogleServices ? 'Missing Config' : 'Check Error',
      firebaseTone: 'danger',
      permissionLabel: 'Unknown',
      permissionTone: 'neutral',
      registrationLabel: 'Error',
      registrationTone: 'danger',
      detail: notifError,
    };
  }

  if (pushStatus?.unsupported) {
    return {
      overallLabel: 'Android APK Only',
      overallTone: 'neutral',
      firebaseStatus: 'Web Session (N/A)',
      firebaseTone: 'neutral',
      permissionLabel: 'Web Browser',
      permissionTone: 'neutral',
      registrationLabel: 'Not Required',
      registrationTone: 'neutral',
      detail: pushStatus.reason || 'Remote FCM push delivery runs on Android APK builds.',
    };
  }

  if (pushStatus?.needsGoogleServices) {
    return {
      overallLabel: 'Configuration Error',
      overallTone: 'warning',
      firebaseStatus: 'Missing google-services.json',
      firebaseTone: 'warning',
      permissionLabel: pushStatus.permissionStatus === 'granted' ? 'Granted' : 'Pending',
      permissionTone: pushStatus.permissionStatus === 'granted' ? 'success' : 'warning',
      registrationLabel: 'Blocked (Config)',
      registrationTone: 'warning',
      detail: pushStatus.reason,
    };
  }

  if (pushStatus?.error) {
    return {
      overallLabel: 'Configuration Error',
      overallTone: 'danger',
      firebaseStatus: 'Error',
      firebaseTone: 'danger',
      permissionLabel: pushStatus.permissionStatus || 'Error',
      permissionTone: 'danger',
      registrationLabel: 'Failed',
      registrationTone: 'danger',
      detail: pushStatus.reason,
    };
  }

  if (pushStatus?.permissionDenied) {
    return {
      overallLabel: 'Permission Not Granted',
      overallTone: 'warning',
      firebaseStatus: 'Ready',
      firebaseTone: 'success',
      permissionLabel: pushStatus.permissionStatus === 'undetermined' ? 'Not Asked' : 'Denied',
      permissionTone: 'warning',
      registrationLabel: 'Waiting for Permission',
      registrationTone: 'warning',
      detail: pushStatus.reason,
    };
  }

  if (!pushStatus || notifLoading) {
    return {
      overallLabel: 'Registration Pending',
      overallTone: 'neutral',
      firebaseStatus: 'Checking',
      firebaseTone: 'neutral',
      permissionLabel: 'Checking',
      permissionTone: 'neutral',
      registrationLabel: 'Syncing',
      registrationTone: 'neutral',
      detail: 'Checking device permission and backend notification settings.',
    };
  }

  const anyEnabled = Boolean(
    notifPrefs &&
      (notifPrefs.budgetAlerts ||
        notifPrefs.safeToSpendAlerts ||
        notifPrefs.recurringReminders ||
        notifPrefs.weeklyDigest)
  );

  if (pushStatus.registered && notifPrefs && !anyEnabled) {
    return {
      overallLabel: 'Notifications Disabled',
      overallTone: 'neutral',
      firebaseStatus: 'Ready',
      firebaseTone: 'success',
      permissionLabel: 'Granted',
      permissionTone: 'success',
      registrationLabel: `Active (${notifPrefs.activeDeviceCount || 1})`,
      registrationTone: 'success',
      detail: 'Device is registered, but all remote alert categories are currently switched off.',
    };
  }

  if (pushStatus.registered && notifPrefs) {
    return {
      overallLabel: 'Notifications Enabled',
      overallTone: 'success',
      firebaseStatus: 'Connected',
      firebaseTone: 'success',
      permissionLabel: 'Granted',
      permissionTone: 'success',
      registrationLabel: `Registered (${notifPrefs.activeDeviceCount || 1})`,
      registrationTone: 'success',
      detail: pushStatus.reason || 'FCM push notifications are active on this device.',
    };
  }

  return {
    overallLabel: 'Registration Pending',
    overallTone: 'neutral',
    firebaseStatus: 'Pending',
    firebaseTone: 'neutral',
    permissionLabel: pushStatus.permissionStatus || 'Pending',
    permissionTone: 'neutral',
    registrationLabel: 'Pending',
    registrationTone: 'neutral',
    detail: pushStatus.reason || 'Waiting for device registration.',
  };
}

export function SettingsScreen({
  theme,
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
  onOpenQuickSetup,
  autoSmsEnabled,
  smsStatusMsg,
  onEnableAutoSms,
  onScanSmsNow,
  onReadClipboardSms,
  onOpenGuide,
  subscription,
  recurringSummary,
  onOpenSubscriptions,
  pushStatus,
  onEnablePush,
  onRefreshPushStatus,
}) {
  const { width, isDesktop, isWide, padX, gridGap } = useResponsive();
  const isCompactWidth = width < 390;

  // Notification preferences state
  const [notifPrefs, setNotifPrefs] = useState(null);
  const [notifLoading, setNotifLoading] = useState(true);
  const [notifError, setNotifError] = useState('');
  const [notifSavingKey, setNotifSavingKey] = useState('');
  const [enablingPush, setEnablingPush] = useState(false);

  // Account security collapsible & password form
  const [securityOpen, setSecurityOpen] = useState(false);
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [showCurrPass, setShowCurrPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [updatingPass, setUpdatingPass] = useState(false);
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });

  // Financial preferences & budget targets
  const [salary, setSalary] = useState(String(settings.MonthlySalary || ''));
  const [warnPercent, setWarnPercent] = useState(() => toPercentText(settings.WarnThreshold));
  const [selectedCurrency, setSelectedCurrency] = useState(settings.Currency || 'INR');
  const [status, setStatus] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Custom categories & payment methods
  const [newPm, setNewPm] = useState('');
  const [selectedCatId, setSelectedCatId] = useState(categories[0]?.id || '');
  const [editCatName, setEditCatName] = useState('');
  const [editCatBudget, setEditCatBudget] = useState('0');
  const [newSub, setNewSub] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('Expense');
  const [metaMsg, setMetaMsg] = useState({ type: 'success', text: '' });
  const [savingMeta, setSavingMeta] = useState(false);

  // Sign-out confirmation modal
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const role = dbUser?.role || 'user';
  const isAdmin = role === 'admin';
  const displayName = String(dbUser?.displayName || user?.displayName || 'Finley User');
  const email = String(dbUser?.email || user?.email || 'Signed In');
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => (p[0] ? p[0].toUpperCase() : ''))
    .join('') || 'F';
  const passwordEval = useMemo(() => evaluatePasswordRules(newPass), [newPass]);

  useEffect(() => {
    setSalary(String(settings.MonthlySalary || ''));
    setWarnPercent(toPercentText(settings.WarnThreshold));
    setSelectedCurrency(settings.Currency || 'INR');
  }, [settings.MonthlySalary, settings.WarnThreshold, settings.Currency]);

  useEffect(() => {
    const active = categories.find((c) => c.id === selectedCatId) || categories[0];
    if (active) {
      if (!categories.some((c) => c.id === selectedCatId)) setSelectedCatId(active.id);
      setEditCatName(active.category || '');
      setEditCatBudget(String(Number(active.monthlyBudget || 0)));
    }
  }, [categories, selectedCatId]);

  const loadNotificationPrefs = useCallback(async () => {
    setNotifLoading(true);
    setNotifError('');
    try {
      const prefs = await api.getNotificationPreferences();
      setNotifPrefs(prefs || null);
    } catch (err) {
      setNotifError(err?.message || 'Unable to load notification preferences from backend.');
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotificationPrefs();
  }, [loadNotificationPrefs]);

  async function updateNotifPref(patch, loadingKey = '') {
    if (!notifPrefs) return;
    Haptics.selectionAsync().catch(() => {});
    const prev = notifPrefs;
    setNotifPrefs({ ...notifPrefs, ...patch });
    setNotifError('');
    setNotifSavingKey(loadingKey || Object.keys(patch)[0] || '');
    try {
      const saved = await api.saveNotificationPreferences(patch);
      setNotifPrefs(saved);
    } catch (err) {
      setNotifPrefs(prev);
      setNotifError(err?.message || 'Could not update notification preferences.');
    } finally {
      setNotifSavingKey('');
    }
  }

  async function handleEnablePushPress() {
    if (!onEnablePush) return;
    setEnablingPush(true);
    setNotifError('');
    try {
      const res = await onEnablePush();
      if (res?.registered) {
        await loadNotificationPrefs();
      }
    } finally {
      setEnablingPush(false);
    }
  }

  async function handleSaveFinancialSettings() {
    const cleanSalary = Number(salary || 0);
    const cleanPct = Number(warnPercent);
    if (!Number.isFinite(cleanSalary) || cleanSalary < 0) {
      setStatus('Monthly income must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(cleanPct) || cleanPct < 10 || cleanPct > 100) {
      setStatus('Warning threshold must be between 10% and 100%.');
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSavingSettings(true);
    setStatus('');
    try {
      const preset = currencyPresets?.[selectedCurrency] || {};
      const decimalThreshold = Number((cleanPct / 100).toFixed(2));
      await onSaveSettings({
        MonthlySalary: String(cleanSalary),
        WarnThreshold: String(decimalThreshold),
        Currency: selectedCurrency,
        Locale: preset.locale || 'en-IN',
        Timezone: preset.timezone || 'Asia/Kolkata',
        Country: preset.country || 'IN',
      });
      setStatus('Financial preferences and budget targets saved.');
    } catch (err) {
      setStatus(err?.message || 'Could not save budget settings.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handlePasswordSubmit() {
    if (!currPass) {
      setPassMsg({ type: 'err', text: 'Please enter your current password.' });
      return;
    }
    const pwCheck = validateStrongPassword(newPass);
    if (!pwCheck.valid) {
      setPassMsg({ type: 'err', text: pwCheck.error });
      return;
    }
    if (currPass === newPass) {
      setPassMsg({ type: 'err', text: 'New password must be different from your current password.' });
      return;
    }

    setUpdatingPass(true);
    setPassMsg({ type: '', text: '' });
    try {
      await onChangePassword({ currentPassword: currPass, newPassword: newPass });
      setCurrPass('');
      setNewPass('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPassMsg({ type: 'ok', text: 'Password updated successfully.' });
    } catch (err) {
      setPassMsg({ type: 'err', text: err?.message || 'Could not update password.' });
    } finally {
      setUpdatingPass(false);
    }
  }

  async function handleConfirmSignOut() {
    setSigningOut(true);
    try {
      await onSignOut?.();
    } finally {
      setSigningOut(false);
      setSignOutConfirmOpen(false);
    }
  }

  const pushDiag = getPushDiagnosticMeta(pushStatus, notifPrefs, notifLoading, notifError);
  const activeCat = categories.find((c) => c.id === selectedCatId) || categories[0];
  const activeSubs = activeCat?.subcategories || [];
  const activePreset = currencyPresets?.[selectedCurrency] || {};

  const subCurrent = subscription?.current || {};
  const isPro = Boolean(subCurrent.isPro);
  const subStatusLabel = subCurrent.status
    ? String(subCurrent.status).toUpperCase()
    : isPro
      ? 'ACTIVE'
      : 'FREE';
  const activeRecurringCount = recurringSummary?.activeCount || 0;

  // 1. PROFILE SECTION
  const ProfileSection = (
    <Card theme={theme}>
      <View style={styles.profileRow}>
        {user?.photoURL || dbUser?.photoUrl ? (
          <Image source={{ uri: user?.photoURL || dbUser?.photoUrl }} style={styles.avatarImage} />
        ) : (
          <View
            style={[
              styles.avatarCircle,
              { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}35` },
            ]}
          >
            <Text style={{ fontSize: 19, fontWeight: '900', color: theme.primary }}>{initials}</Text>
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text }} numberOfLines={1}>
              {displayName}
            </Text>
            {isAdmin ? <Badge label="ADMIN" tone="primary" theme={theme} /> : null}
          </View>
          <Text style={{ fontSize: 12.5, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
            {email}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            <Badge
              label={dbUser?.provider === 'password' ? 'Email Login' : 'Google Sign-In'}
              icon={dbUser?.provider === 'password' ? 'mail-outline' : 'logo-google'}
              tone="neutral"
              theme={theme}
            />
            {dbUser?.quickSetupDone ? (
              <Badge label="Setup Complete" icon="checkmark-circle" tone="success" theme={theme} />
            ) : null}
          </View>
        </View>
      </View>

      {!dbUser?.quickSetupDone && onOpenQuickSetup ? (
        <View
          style={[
            styles.setupPrompt,
            { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}35` },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
              Finish Quick Setup
            </Text>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 1 }}>
              Set monthly income and starter category budgets.
            </Text>
          </View>
          <AppButton
            title="Start"
            icon="flash-outline"
            size="sm"
            onPress={onOpenQuickSetup}
            theme={theme}
          />
        </View>
      ) : null}
    </Card>
  );

  // 2. MEMBERSHIP & RECURRING BILLS SECTION
  const MembershipSection = (
    <Card
      theme={theme}
      style={{
        borderColor: isPro ? `${theme.emerald}55` : `${theme.primary}45`,
      }}
    >
      <SectionHeader
        title="Membership & Recurring Bills"
        subtitle={
          subCurrent.trialDaysLeft > 0
            ? `${subCurrent.planName || 'Finley'} • ${subCurrent.trialDaysLeft}d trial left`
            : 'Manage subscription tier & automated recurring trackers'
        }
        theme={theme}
        right={
          <Badge
            label={`${subCurrent.planCode || 'FREE'} • ${subStatusLabel}`}
            tone={isPro ? 'success' : 'primary'}
            theme={theme}
          />
        }
      />

      <View
        style={[
          styles.memberMetrics,
          { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
        ]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.microLabel, { color: theme.textSubtle }]}>CURRENT PLAN</Text>
          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, marginTop: 2 }} numberOfLines={1}>
            {subCurrent.planName || 'Finley Starter'}
          </Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: theme.border }]} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.microLabel, { color: theme.textSubtle }]}>RECURRING BILLS</Text>
          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text, marginTop: 2 }}>
            {activeRecurringCount} active
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: isCompactWidth ? 'column' : 'row', gap: 10, marginTop: 12 }}>
        <AppButton
          title={isPro ? 'Manage Plan' : 'Upgrade Plan'}
          icon="diamond-outline"
          onPress={() => onOpenSubscriptions?.('membership')}
          theme={theme}
          style={!isCompactWidth ? { flex: 1 } : undefined}
        />
        <AppButton
          title="Recurring Bills"
          icon="repeat-outline"
          variant="secondary"
          onPress={() => onOpenSubscriptions?.('recurring')}
          theme={theme}
          style={!isCompactWidth ? { flex: 1 } : undefined}
        />
      </View>
    </Card>
  );

  // 3. ACCOUNT SECURITY SECTION (Collapsible)
  const SecuritySection = (
    <Card theme={theme}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setSecurityOpen((v) => !v);
        }}
        style={[styles.collapseHeader, webCursor]}
      >
        <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="shield-checkmark-outline" size={18} color={theme.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.text }}>
            Account Security
          </Text>
          <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
            {dbUser?.provider === 'password'
              ? 'Change password & inspect security rules'
              : 'Protected by Google Sign-In authentication'}
          </Text>
        </View>
        <Badge
          label={dbUser?.provider === 'password' ? 'PASSWORD' : 'GOOGLE'}
          tone={dbUser?.provider === 'password' ? 'neutral' : 'success'}
          theme={theme}
        />
        <Ionicons
          name={securityOpen ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={theme.textMuted}
        />
      </Pressable>

      {securityOpen ? (
        <View style={[styles.collapseBody, { borderTopColor: theme.border }]}>
          {dbUser?.provider === 'password' && onChangePassword ? (
            <View style={{ gap: 10 }}>
              <InputField
                label="Current Password"
                icon="lock-closed-outline"
                secureTextEntry={!showCurrPass}
                placeholder="Enter current password"
                value={currPass}
                onChangeText={setCurrPass}
                right={
                  <Pressable onPress={() => setShowCurrPass((v) => !v)} hitSlop={8} style={webCursor}>
                    <Ionicons
                      name={showCurrPass ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={theme.textMuted}
                    />
                  </Pressable>
                }
                theme={theme}
              />

              <InputField
                label="New Password"
                icon="key-outline"
                secureTextEntry={!showNewPass}
                placeholder="Create a strong password"
                value={newPass}
                onChangeText={setNewPass}
                error={newPass.length > 0 && !passwordEval.allPassed ? 'Complete all password rules below.' : undefined}
                right={
                  <Pressable onPress={() => setShowNewPass((v) => !v)} hitSlop={8} style={webCursor}>
                    <Ionicons
                      name={showNewPass ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color={theme.textMuted}
                    />
                  </Pressable>
                }
                theme={theme}
              />

              {/* Password Strength Meter & Rules */}
              <View
                style={[
                  styles.ruleBox,
                  { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.textMuted }}>
                    Password Requirements
                  </Text>
                  {passwordEval.strengthLabel ? (
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color:
                          passwordEval.strengthLevel >= 4
                            ? theme.emerald
                            : passwordEval.strengthLevel >= 3
                              ? theme.amber
                              : theme.rose,
                      }}
                    >
                      {passwordEval.strengthLabel}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.strengthBars}>
                  {[1, 2, 3, 4].map((lvl) => (
                    <View
                      key={lvl}
                      style={[
                        styles.strengthBar,
                        {
                          backgroundColor:
                            passwordEval.strengthLevel >= lvl
                              ? passwordEval.strengthLevel >= 4
                                ? theme.emerald
                                : passwordEval.strengthLevel >= 3
                                  ? theme.amber
                                  : theme.rose
                              : theme.border,
                        },
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.ruleGrid}>
                  {passwordEval.checks.map((rule) => (
                    <View key={rule.key} style={styles.ruleItem}>
                      <Ionicons
                        name={rule.passed ? 'checkmark-circle' : 'ellipse-outline'}
                        size={13}
                        color={rule.passed ? theme.emerald : theme.textSubtle}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: rule.passed ? '700' : '500',
                          color: rule.passed ? theme.emerald : theme.textMuted,
                        }}
                      >
                        {rule.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {passMsg.text ? (
                <AlertBanner
                  text={passMsg.text}
                  tone={passMsg.type === 'ok' ? 'success' : 'error'}
                  onDismiss={() => setPassMsg({ type: '', text: '' })}
                  theme={theme}
                />
              ) : null}

              <AppButton
                title="Update Password"
                icon="checkmark-shield-outline"
                loading={updatingPass}
                disabled={updatingPass || !currPass || !passwordEval.allPassed}
                onPress={handlePasswordSubmit}
                theme={theme}
              />
            </View>
          ) : (
            <AlertBanner
              text="You signed in with Google. Password and 2FA are managed securely through your Google Account."
              tone="info"
              theme={theme}
            />
          )}
        </View>
      ) : null}
    </Card>
  );

  // 4. PUSH NOTIFICATION PREFERENCES SECTION
  const PushNotificationsSection = (
    <Card theme={theme}>
      <SectionHeader
        title="Push Notification Preferences"
        subtitle="Firebase alerts, quiet hours & lock-screen privacy"
        theme={theme}
        right={<Badge label={pushDiag.overallLabel} tone={pushDiag.overallTone} theme={theme} />}
      />

      {/* Real Diagnostic Status Grid */}
      <View
        style={[
          styles.diagCard,
          { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
        ]}
      >
        <View style={styles.diagRow}>
          <Text style={[styles.diagKey, { color: theme.textMuted }]}>Firebase Push</Text>
          <Badge label={pushDiag.firebaseStatus} tone={pushDiag.firebaseTone} theme={theme} />
        </View>
        <View style={styles.diagRow}>
          <Text style={[styles.diagKey, { color: theme.textMuted }]}>Device Permission</Text>
          <Badge label={pushDiag.permissionLabel} tone={pushDiag.permissionTone} theme={theme} />
        </View>
        <View style={styles.diagRow}>
          <Text style={[styles.diagKey, { color: theme.textMuted }]}>FCM Registration</Text>
          <Badge label={pushDiag.registrationLabel} tone={pushDiag.registrationTone} theme={theme} />
        </View>
        <Text style={{ fontSize: 11.5, color: theme.textMuted, lineHeight: 16, marginTop: 4 }}>
          {pushDiag.detail}
        </Text>

        {!pushStatus?.registered && !pushStatus?.unsupported ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            {pushStatus?.permissionDenied && pushStatus.permissionStatus !== 'undetermined' ? (
              <AppButton
                title="Open Android Settings"
                icon="settings-outline"
                variant="soft"
                size="sm"
                onPress={() => Linking.openSettings()}
                theme={theme}
              />
            ) : (
              <AppButton
                title="Enable Push Notifications"
                icon="notifications-outline"
                variant="primary"
                size="sm"
                loading={enablingPush}
                onPress={handleEnablePushPress}
                theme={theme}
              />
            )}
            {onRefreshPushStatus ? (
              <AppButton
                title="Refresh Status"
                icon="refresh-outline"
                variant="secondary"
                size="sm"
                onPress={onRefreshPushStatus}
                theme={theme}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      {notifError ? (
        <AlertBanner
          text={notifError}
          tone="error"
          onDismiss={() => setNotifError('')}
          theme={theme}
          style={{ marginTop: 10 }}
        />
      ) : null}

      {notifLoading && !notifPrefs ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 }}>
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={{ fontSize: 12.5, color: theme.textMuted }}>
            Syncing notification preferences from server...
          </Text>
        </View>
      ) : !notifPrefs ? (
        <AppButton
          title="Retry Loading Notification Settings"
          icon="refresh-outline"
          variant="soft"
          size="sm"
          onPress={loadNotificationPrefs}
          theme={theme}
          style={{ marginTop: 10 }}
        />
      ) : (
        <View style={{ gap: 8, marginTop: 12 }}>
          {[
            {
              key: 'budgetAlerts',
              icon: 'speedometer-outline',
              title: 'Budget Threshold Alerts',
              desc: 'Warn threshold, 100% cap & over-budget alerts',
            },
            {
              key: 'safeToSpendAlerts',
              icon: 'pulse-outline',
              title: 'Safe-to-Spend Daily Alerts',
              desc: 'Alerts when today’s spend crosses your safe daily allowance',
            },
            {
              key: 'recurringReminders',
              icon: 'repeat-outline',
              title: 'Recurring Bills & SIP Reminders',
              desc: 'Upcoming bill reminders & auto-logged confirmation alerts',
            },
            {
              key: 'weeklyDigest',
              icon: 'bar-chart-outline',
              title: 'Weekly Financial Digest',
              desc: 'Sunday weekly summary vs prior week (daily digest API not available)',
            },
          ].map((item) => {
            const enabled = Boolean(notifPrefs[item.key]);
            return (
              <View
                key={item.key}
                style={[
                  styles.switchRow,
                  { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                ]}
              >
                <View style={[styles.rowIcon, { backgroundColor: theme.surface }]}>
                  <Ionicons name={item.icon} size={16} color={enabled ? theme.primary : theme.textSubtle} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{item.title}</Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1, lineHeight: 15 }}>
                    {item.desc}
                  </Text>
                </View>
                <Switch
                  value={enabled}
                  disabled={notifSavingKey === item.key}
                  onValueChange={(nextVal) => updateNotifPref({ [item.key]: nextVal }, item.key)}
                  trackColor={{ false: theme.borderStrong, true: theme.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            );
          })}

          {/* Honest SMS Auto-Capture Notification state */}
          <View
            style={[
              styles.switchRow,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: theme.surface }]}>
              <Ionicons name="chatbox-ellipses-outline" size={16} color={theme.textMuted} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                  SMS Auto-Capture Notifications
                </Text>
                <Badge label="IN-APP ONLY" tone="neutral" theme={theme} />
              </View>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2, lineHeight: 15 }}>
                Shows in-app toast when Android SMS capture saves an entry. Dedicated remote push toggle is not in the backend API yet.
              </Text>
            </View>
          </View>

          {/* Quiet Hours & Lock-Screen Privacy */}
          <View
            style={[
              styles.quietCard,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            <View style={styles.quietHeader}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                  Quiet Hours ({formatHourLabel(notifPrefs.quietStartHour)} – {formatHourLabel(notifPrefs.quietEndHour)})
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1 }}>
                  Defers scheduled alerts until your quiet window ends
                </Text>
              </View>
              <Switch
                value={Boolean(notifPrefs.quietHoursEnabled)}
                disabled={notifSavingKey === 'quietHoursEnabled'}
                onValueChange={(nextVal) =>
                  updateNotifPref({ quietHoursEnabled: nextVal }, 'quietHoursEnabled')
                }
                trackColor={{ false: theme.borderStrong, true: theme.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {notifPrefs.quietHoursEnabled ? (
              <View style={[styles.stepperGrid, { borderTopColor: theme.border }]}>
                <View style={[styles.stepperBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <Text style={[styles.microLabel, { color: theme.textSubtle }]}>START TIME</Text>
                  <View style={styles.stepperControls}>
                    <Pressable
                      onPress={() =>
                        updateNotifPref(
                          { quietStartHour: (Number(notifPrefs.quietStartHour ?? 22) + 23) % 24 },
                          'quietStartHour'
                        )
                      }
                      style={[styles.stepBtn, { backgroundColor: theme.surfaceAlt }, webCursor]}
                    >
                      <Ionicons name="remove" size={14} color={theme.text} />
                    </Pressable>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                      {formatHourLabel(notifPrefs.quietStartHour ?? 22)}
                    </Text>
                    <Pressable
                      onPress={() =>
                        updateNotifPref(
                          { quietStartHour: (Number(notifPrefs.quietStartHour ?? 22) + 1) % 24 },
                          'quietStartHour'
                        )
                      }
                      style={[styles.stepBtn, { backgroundColor: theme.surfaceAlt }, webCursor]}
                    >
                      <Ionicons name="add" size={14} color={theme.text} />
                    </Pressable>
                  </View>
                </View>

                <View style={[styles.stepperBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <Text style={[styles.microLabel, { color: theme.textSubtle }]}>END TIME</Text>
                  <View style={styles.stepperControls}>
                    <Pressable
                      onPress={() =>
                        updateNotifPref(
                          { quietEndHour: (Number(notifPrefs.quietEndHour ?? 8) + 23) % 24 },
                          'quietEndHour'
                        )
                      }
                      style={[styles.stepBtn, { backgroundColor: theme.surfaceAlt }, webCursor]}
                    >
                      <Ionicons name="remove" size={14} color={theme.text} />
                    </Pressable>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                      {formatHourLabel(notifPrefs.quietEndHour ?? 8)}
                    </Text>
                    <Pressable
                      onPress={() =>
                        updateNotifPref(
                          { quietEndHour: (Number(notifPrefs.quietEndHour ?? 8) + 1) % 24 },
                          'quietEndHour'
                        )
                      }
                      style={[styles.stepBtn, { backgroundColor: theme.surfaceAlt }, webCursor]}
                    >
                      <Ionicons name="add" size={14} color={theme.text} />
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            <View style={[styles.privacyRow, { borderTopColor: theme.border }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }}>
                  Hide Financial Amounts on Lock Screen
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1 }}>
                  Masks currency figures in push notification previews
                </Text>
              </View>
              <Switch
                value={Boolean(notifPrefs.hideAmountsOnLockScreen)}
                disabled={notifSavingKey === 'hideAmountsOnLockScreen'}
                onValueChange={(nextVal) =>
                  updateNotifPref({ hideAmountsOnLockScreen: nextVal }, 'hideAmountsOnLockScreen')
                }
                trackColor={{ false: theme.borderStrong, true: theme.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>
      )}
    </Card>
  );

  // 5. FINANCIAL PREFERENCES & BUDGET TARGETS + CATEGORIES + SMS
  const FinancialAndWorkspaceSection = (
    <View style={{ gap: gridGap }}>
      <Card theme={theme}>
        <SectionHeader
          title="Financial Preferences & Budget Targets"
          subtitle="Country currency format, monthly income & alert threshold"
          theme={theme}
        />

        {/* Subgroup A: Financial preferences */}
        <View style={[styles.subGroup, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <Text style={[styles.subGroupTitle, { color: theme.text }]}>Financial Preferences</Text>
          <Text style={{ fontSize: 11.5, color: theme.textMuted, marginBottom: 8 }}>
            Country &amp; Currency
          </Text>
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
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#fff' : theme.text }]}>
                    {CURRENCY_LABELS[cur] || cur}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={{ fontSize: 11, color: theme.textSubtle, marginTop: 2 }}>
            Country: {activePreset.country || settings.Country || 'IN'} • Timezone:{' '}
            {activePreset.timezone || settings.Timezone || 'Asia/Kolkata'}
          </Text>
        </View>

        {/* Subgroup B: Budget configuration */}
        <View
          style={[
            styles.subGroup,
            { backgroundColor: theme.surfaceAlt, borderColor: theme.border, marginTop: 10 },
          ]}
        >
          <Text style={[styles.subGroupTitle, { color: theme.text }]}>Budget Configuration</Text>

          <InputField
            label="Monthly Income / Salary"
            icon="wallet-outline"
            keyboardType="numeric"
            value={salary}
            onChangeText={setSalary}
            hint={
              Number(salary) > 0
                ? `Formatted: ${formatMoney(Number(salary), { ...settings, Currency: selectedCurrency }, false)}`
                : 'Used to compute daily Safe-to-Spend'
            }
            theme={theme}
            style={{ marginTop: 4 }}
          />

          <Text style={[styles.label, { color: theme.textMuted, marginTop: 12 }]}>
            Budget Warning Threshold ({warnPercent || '80'}%)
          </Text>
          <View style={styles.chipRow}>
            {THRESHOLD_PRESETS.map((pct) => {
              const active = Number(warnPercent) === pct;
              return (
                <Pressable
                  key={pct}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setWarnPercent(String(pct));
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#fff' : theme.text }]}>{pct}%</Text>
                </Pressable>
              );
            })}
          </View>

          <InputField
            label="Custom Threshold (%)"
            icon="notifications-outline"
            keyboardType="numeric"
            value={warnPercent}
            onChangeText={setWarnPercent}
            hint="Triggers warning alert when category spend hits this percentage (stored as decimal e.g. 80% = 0.80)"
            theme={theme}
            style={{ marginTop: 4 }}
          />
        </View>

        {status ? (
          <AlertBanner
            text={status}
            tone={status.includes('saved') ? 'success' : 'error'}
            onDismiss={() => setStatus('')}
            theme={theme}
            style={{ marginTop: 12 }}
          />
        ) : null}

        <AppButton
          title="Save Financial & Budget Settings"
          icon="checkmark-circle-outline"
          variant="emerald"
          loading={savingSettings}
          onPress={handleSaveFinancialSettings}
          theme={theme}
          style={{ marginTop: 12 }}
        />
      </Card>

      {/* Custom Categories, Sub-categories & Payment Types */}
      <Card theme={theme}>
        <SectionHeader
          title="Custom Categories & Channels"
          subtitle="Manage categories, sub-categories & payment channels"
          theme={theme}
        />

        <Text style={[styles.label, { color: theme.textMuted }]}>Payment Methods</Text>
        <View style={styles.chipRow}>
          {paymentMethods.map((pm) => (
            <View
              key={pm.id}
              style={[
                styles.chip,
                {
                  backgroundColor: theme.indigoSoft,
                  borderColor: `${theme.indigo}38`,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: theme.indigo }]}>{pm.name}</Text>
              {paymentMethods.length > 1 ? (
                <Pressable
                  onPress={async () => {
                    await onSavePaymentMethod?.({ ...pm, active: false });
                    setMetaMsg({ type: 'success', text: `Removed "${pm.name}"` });
                  }}
                  style={webCursor}
                >
                  <Ionicons name="close-circle" size={15} color={theme.indigo} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center' }}>
          <InputField
            placeholder="e.g. HDFC Card"
            value={newPm}
            onChangeText={setNewPm}
            theme={theme}
            style={{ flex: 1, minWidth: 0 }}
          />
          <AppButton
            title="Add"
            icon="add"
            size="md"
            disabled={savingMeta || !newPm.trim()}
            onPress={async () => {
              const name = newPm.trim();
              if (!name) return;
              setSavingMeta(true);
              try {
                await onSavePaymentMethod?.({ name });
                setNewPm('');
                setMetaMsg({ type: 'success', text: `Added payment type "${name}"` });
              } catch (err) {
                setMetaMsg({ type: 'error', text: err?.message || 'Could not add payment type' });
              } finally {
                setSavingMeta(false);
              }
            }}
            theme={theme}
          />
        </View>

        <Text style={[styles.label, { color: theme.textMuted, marginTop: 14 }]}>
          Categories &amp; Envelopes
        </Text>
        <View style={styles.chipRow}>
          {categories.map((c) => {
            const active = (selectedCatId || categories[0]?.id) === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedCatId(c.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primary : theme.surfaceAlt,
                    borderColor: active ? theme.primary : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : theme.text }]}>
                  {c.category}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activeCat ? (
          <View
            style={[
              styles.editCatBox,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                Edit {activeCat.category}
              </Text>
              <Badge label={activeCat.type || 'Expense'} tone="neutral" theme={theme} />
            </View>

            {/* Properly constrained row/stack with minWidth: 0 so inputs NEVER overflow card */}
            <View style={{ flexDirection: isCompactWidth ? 'column' : 'row', gap: 8, marginBottom: 10 }}>
              <View style={{ flex: 1.3, minWidth: 0 }}>
                <Text style={[styles.microLabel, { color: theme.textSubtle, marginBottom: 4 }]}>NAME</Text>
                <TextInput
                  style={[
                    styles.miniInput,
                    { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                  ]}
                  placeholder="Category name"
                  placeholderTextColor={theme.textSubtle}
                  value={editCatName}
                  onChangeText={setEditCatName}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.microLabel, { color: theme.textSubtle, marginBottom: 4 }]}>MONTHLY BUDGET</Text>
                <TextInput
                  style={[
                    styles.miniInput,
                    { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                  ]}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={theme.textSubtle}
                  value={editCatBudget}
                  onChangeText={setEditCatBudget}
                />
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <AppButton
                title="Save Name / Budget"
                size="sm"
                loading={savingMeta}
                onPress={async () => {
                  const cleanName = editCatName.trim();
                  const budget = Math.max(0, Number(editCatBudget || 0));
                  if (!cleanName || !Number.isFinite(budget)) return;
                  setSavingMeta(true);
                  try {
                    await onSaveCategory?.({ ...activeCat, category: cleanName, monthlyBudget: budget });
                    setMetaMsg({ type: 'success', text: `Saved "${cleanName}" (Budget: ${budget})` });
                  } catch (err) {
                    setMetaMsg({ type: 'error', text: err?.message || 'Could not update category' });
                  } finally {
                    setSavingMeta(false);
                  }
                }}
                theme={theme}
                style={{ flex: 1 }}
              />
              {categories.length > 1 ? (
                <AppButton
                  title="Remove"
                  size="sm"
                  variant="dangerSoft"
                  onPress={async () => {
                    await onSaveCategory?.({ ...activeCat, active: false });
                    setMetaMsg({ type: 'success', text: `Removed category "${activeCat.category}"` });
                  }}
                  theme={theme}
                />
              ) : null}
            </View>

            {activeSubs.length > 0 ? (
              <View style={styles.chipRow}>
                {activeSubs.map((sc) => (
                  <View
                    key={sc}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>{sc}</Text>
                    <Pressable
                      onPress={async () => {
                        await onSaveCategory?.({
                          ...activeCat,
                          subcategories: activeSubs.filter((x) => x !== sc),
                        });
                        setMetaMsg({ type: 'success', text: `Removed sub-category "${sc}"` });
                      }}
                      style={webCursor}
                    >
                      <Ionicons name="close" size={13} color={theme.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center' }}>
              <TextInput
                style={[
                  styles.miniInput,
                  { flex: 1, minWidth: 0, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                ]}
                placeholder={`Add sub-category for ${activeCat.category}`}
                placeholderTextColor={theme.textSubtle}
                value={newSub}
                onChangeText={setNewSub}
              />
              <AppButton
                title="+ Sub"
                size="sm"
                variant="emerald"
                disabled={!newSub.trim()}
                onPress={async () => {
                  const clean = newSub.trim();
                  if (!clean) return;
                  await onSaveCategory?.({ ...activeCat, subcategories: [...activeSubs, clean] });
                  setNewSub('');
                  setMetaMsg({ type: 'success', text: `Added "${clean}" under ${activeCat.category}` });
                }}
                theme={theme}
              />
            </View>
          </View>
        ) : null}

        <Text style={[styles.label, { color: theme.textMuted, marginTop: 14 }]}>
          Create Custom Category
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <InputField
            placeholder="e.g. Pets or Travel"
            value={newCatName}
            onChangeText={setNewCatName}
            theme={theme}
            style={{ flex: 1, minWidth: 140 }}
          />
          <AppButton
            title={newCatType}
            size="sm"
            variant="secondary"
            onPress={() => setNewCatType((t) => (t === 'Expense' ? 'Investment' : 'Expense'))}
            theme={theme}
          />
          <AppButton
            title="Create"
            size="sm"
            disabled={!newCatName.trim()}
            onPress={async () => {
              const name = newCatName.trim();
              if (!name) return;
              const created = await onSaveCategory?.({ category: name, type: newCatType, subcategories: [] });
              if (created?.id) setSelectedCatId(created.id);
              setNewCatName('');
              setMetaMsg({ type: 'success', text: `Created category "${name}"` });
            }}
            theme={theme}
          />
        </View>

        {metaMsg.text ? (
          <AlertBanner
            text={metaMsg.text}
            tone={metaMsg.type}
            onDismiss={() => setMetaMsg({ type: 'success', text: '' })}
            theme={theme}
            style={{ marginTop: 10 }}
          />
        ) : null}
      </Card>

      {/* Auto-Read SMS (Android) */}
      <Card theme={theme}>
        <SectionHeader
          title="Auto-Read Bank & UPI SMS"
          subtitle="Reads bank/UPI/SIP alerts on Android and logs entries automatically"
          theme={theme}
          right={
            <Badge
              label={autoSmsEnabled ? 'ACTIVE' : isNativeSmsSupported() ? 'OFF' : 'APK ONLY'}
              tone={autoSmsEnabled ? 'success' : 'neutral'}
              theme={theme}
            />
          }
        />
        {smsStatusMsg ? (
          <AlertBanner
            text={smsStatusMsg}
            tone={autoSmsEnabled ? 'success' : 'error'}
            theme={theme}
            style={{ marginBottom: 10 }}
          />
        ) : null}

        <AppButton
          title={autoSmsEnabled ? 'Scan SMS Inbox Now (Last 7 Days)' : 'Allow SMS Permission & Auto-Read'}
          icon={autoSmsEnabled ? 'sync-outline' : 'chatbubble-ellipses-outline'}
          variant={autoSmsEnabled ? 'soft' : 'primary'}
          onPress={() => (autoSmsEnabled ? onScanSmsNow?.() : onEnableAutoSms?.())}
          theme={theme}
        />

        {isNativeSmsSupported() && !autoSmsEnabled ? (
          <View style={{ gap: 8, marginTop: 8 }}>
            <AppButton
              title="Read Copied Bank SMS (Zero Permissions)"
              variant="soft"
              onPress={onReadClipboardSms}
              theme={theme}
            />
            <AppButton
              title="Open Android App Info (Allow Restricted Settings)"
              variant="secondary"
              onPress={() => Linking.openSettings()}
              theme={theme}
            />
            <View
              style={{
                marginTop: 4,
                padding: 12,
                borderRadius: 12,
                backgroundColor: theme.surfaceAlt,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text, marginBottom: 4 }}>
                Seeing &quot;App was denied access&quot; on Android?
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, lineHeight: 16 }}>
                Android 13+ restricts SMS for APKs outside Play Store:{'\n'}
                1. Tap &quot;Open Android App Info&quot; above{'\n'}
                2. Tap ⋮ (top-right corner) -&gt; &quot;Allow restricted settings&quot;{'\n'}
                3. Tap Permissions -&gt; SMS -&gt; Allow, then return here.
              </Text>
            </View>
          </View>
        ) : null}
      </Card>
    </View>
  );

  // 6. SUPPORT & ACCOUNT ACTIONS SECTION
  const SupportAndAccountSection = (
    <Card theme={theme}>
      <SectionHeader
        title="Support & Account Actions"
        subtitle="Walkthrough guide and session controls"
        theme={theme}
      />

      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onOpenGuide?.();
        }}
        style={({ hovered }) => [
          styles.actionRow,
          {
            backgroundColor: hovered ? theme.primarySoft : theme.surfaceAlt,
            borderColor: theme.border,
          },
          webCursor,
        ]}
      >
        <View style={[styles.rowIcon, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="book-outline" size={17} color={theme.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>Finley User Guide</Text>
          <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 1 }}>
            Step-by-step setup, budgets, recurring bills &amp; Android SMS walkthrough
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={theme.textMuted} />
      </Pressable>

      <View style={[styles.destructiveZone, { borderTopColor: theme.border }]}>
        <Text style={[styles.microLabel, { color: theme.textSubtle, marginBottom: 8 }]}>
          SESSION &amp; ACCESS
        </Text>
        <AppButton
          title="Sign Out of Finley"
          icon="log-out-outline"
          variant="dangerSoft"
          onPress={() => setSignOutConfirmOpen(true)}
          theme={theme}
        />
      </View>

      <Text style={{ fontSize: 11, color: theme.textSubtle, textAlign: 'center', marginTop: 12 }}>
        Finley v{ENV_CONFIG.appVersion} • {String(ENV_CONFIG.profile || ENV_CONFIG.env || 'prod').toUpperCase()}
      </Text>
    </Card>
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{
        paddingHorizontal: padX,
        paddingTop: isWide ? 20 : 12,
        paddingBottom: isWide ? 40 : 104,
      }}
    >
      {!isWide ? <Text style={[styles.title, { color: theme.text }]}>Profile &amp; Settings</Text> : null}

      {isDesktop ? (
        <View style={{ flexDirection: 'row', gap: gridGap, alignItems: 'flex-start' }}>
          <View style={{ flex: 0.94, gap: gridGap }}>
            {ProfileSection}
            {MembershipSection}
            {SecuritySection}
            {PushNotificationsSection}
            {SupportAndAccountSection}
          </View>
          <View style={{ flex: 1.12, gap: gridGap }}>{FinancialAndWorkspaceSection}</View>
        </View>
      ) : (
        <View style={{ gap: gridGap }}>
          {ProfileSection}
          {MembershipSection}
          {SecuritySection}
          {PushNotificationsSection}
          {FinancialAndWorkspaceSection}
          {SupportAndAccountSection}
        </View>
      )}

      <ConfirmModal
        visible={signOutConfirmOpen}
        title="Sign out of Finley?"
        message="This will end your current session on this device and pause push notifications until you sign back in."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        destructive
        loading={signingOut}
        onConfirm={handleConfirmSignOut}
        onCancel={() => {
          if (!signingOut) setSignOutConfirmOpen(false);
        }}
        theme={theme}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 12, letterSpacing: -0.3 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatarImage: { width: 54, height: 54, borderRadius: 27 },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupPrompt: {
    marginTop: 12,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 12,
  },
  metricDivider: { width: 1, height: 30 },
  microLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  collapseHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  collapseBody: { marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  ruleBox: { padding: 11, borderRadius: RADII.md, borderWidth: 1 },
  strengthBars: { flexDirection: 'row', gap: 5, marginBottom: 9 },
  strengthBar: { flex: 1, height: 4, borderRadius: 99 },
  ruleGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 10 },
  ruleItem: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: '45%' },
  diagCard: { padding: 12, borderRadius: RADII.md, borderWidth: 1, gap: 7 },
  diagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  diagKey: { fontSize: 12, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  quietCard: { borderRadius: RADII.md, borderWidth: 1, padding: 12, gap: 10 },
  quietHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stepperGrid: { flexDirection: 'row', gap: 10, paddingTop: 10, borderTopWidth: 1 },
  stepperBox: { flex: 1, minWidth: 0, padding: 9, borderRadius: RADII.sm, borderWidth: 1, gap: 6 },
  stepperControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  subGroup: { padding: 12, borderRadius: RADII.md, borderWidth: 1 },
  subGroupTitle: { fontSize: 13, fontWeight: '800', marginBottom: 4 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  chipText: { fontWeight: '700', fontSize: 12 },
  editCatBox: {
    marginTop: 8,
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  miniInput: {
    width: '100%',
    minWidth: 0,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    fontWeight: '600',
    fontSize: 13,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  destructiveZone: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
});
