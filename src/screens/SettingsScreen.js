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
import { LegalDocumentModal } from '../components/LegalDocumentModal';
import { BottomSheet } from '../components/BottomSheet';
import { LanguagePickerView } from '../components/LanguagePickerView';
import { useI18n } from '../i18n/I18nContext';
import { getLanguageMeta } from '../i18n/languages';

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
  currencyPresets,
  onSaveSettings,
  onChangePassword,
  onSignOut,
  onOpenQuickSetup,
  autoSmsEnabled,
  smsStatusMsg,
  onEnableAutoSms,
  onDisableAutoSms,
  onScanSmsNow,
  onReadClipboardSms,
  onOpenGuide,
  subscription,
  onOpenSubscriptions,
  pushStatus,
  onEnablePush,
  onRefreshPushStatus,
}) {
  const { width, isDesktop, isWide, padX, gridGap } = useResponsive();
  const isCompactWidth = width < 390;

  // Notification preferences state (collapsible like Account Security)
  const [pushOpen, setPushOpen] = useState(false);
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

  // Financial preferences & budget targets (collapsible)
  const [financialOpen, setFinancialOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [salary, setSalary] = useState(String(settings.MonthlySalary || ''));
  const [warnPercent, setWarnPercent] = useState(() => toPercentText(settings.WarnThreshold));
  const { language, languageMode, setLanguagePreference, t } = useI18n();
  const [selectedCurrency, setSelectedCurrency] = useState(settings.Currency || 'INR');
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [draftLang, setDraftLang] = useState(language);
  const [draftLangMode, setDraftLangMode] = useState(languageMode);
  const [savingLang, setSavingLang] = useState(false);
  const activeLangMeta = getLanguageMeta(language);
  const [status, setStatus] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [legalModal, setLegalModal] = useState({ visible: false, tab: 'terms', focus: null });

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
  const activePreset = currencyPresets?.[selectedCurrency] || {};

  const subCurrent = subscription?.current || {};
  const isPro = Boolean(subCurrent.isPro);
  const subStatusLabel = subCurrent.status
    ? String(subCurrent.status).toUpperCase()
    : isPro
      ? 'ACTIVE'
      : 'FREE';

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
              { backgroundColor: theme.primary, borderColor: theme.primary },
            ]}
          >
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#FFFFFF' }}>{initials}</Text>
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

  // 2. MEMBERSHIP PLAN SECTION
  const MembershipSection = (
    <Card
      theme={theme}
      style={{
        borderColor: isPro ? theme.primary : theme.border,
      }}
    >
      <SectionHeader
        title="Membership Plan"
        subtitle={
          subCurrent.trialDaysLeft > 0
            ? `${subCurrent.planName || 'Finley'} • ${subCurrent.trialDaysLeft}d trial left`
            : 'Manage your Finley Starter or Pro plan'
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

      <AppButton
        title={isPro ? 'Manage Plan' : 'Upgrade Plan'}
        icon="diamond-outline"
        onPress={() => onOpenSubscriptions?.('membership')}
        theme={theme}
      />
    </Card>
  );

  // 2B. APP LANGUAGE SECTION (Profile -> Settings -> App Language)
  const LanguageSection = (
    <Card theme={theme}>
      <Pressable
        onPress={() => {
          setDraftLang(language);
          setDraftLangMode(languageMode);
          setLangModalOpen(true);
        }}
        style={[styles.collapseHeader, webCursor]}
      >
        <View style={[styles.iconBox, { backgroundColor: theme.emeraldSoft }]}>
          <Ionicons name="language-outline" size={18} color={theme.emerald} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.text }}>
            {t('settings.languageRowTitle')}
          </Text>
          <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
            {activeLangMeta.nativeName} • {activeLangMeta.englishName} ({languageMode === 'mixed' ? 'Mixed' : 'Full'})
          </Text>
        </View>
        <Badge
          label={activeLangMeta.code.toUpperCase()}
          tone="primary"
          theme={theme}
        />
        <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
      </Pressable>
    </Card>
  );

  // 3. ACCOUNT SECURITY SECTION (Collapsible)
  const SecurityBody = (
    <>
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
    </>
  );

  // 4. PUSH NOTIFICATION PREFERENCES SECTION (Collapsible like Account Security)
  const PushBody = (
    <>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setPushOpen((v) => !v);
        }}
        style={[styles.collapseHeader, webCursor]}
      >
        <View style={[styles.iconBox, { backgroundColor: theme.emeraldSoft }]}>
          <Ionicons name="notifications-outline" size={18} color={theme.emerald} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.text }}>
            Push Notification Preferences
          </Text>
          <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
            Firebase alerts, quiet hours &amp; lock-screen privacy
          </Text>
        </View>
        <Badge label={pushDiag.overallLabel} tone={pushDiag.overallTone} theme={theme} />
        <Ionicons
          name={pushOpen ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={theme.textMuted}
        />
      </Pressable>

      {pushOpen ? (
        <View style={[styles.collapseBody, { borderTopColor: theme.border }]}>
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
        </View>
      ) : null}
    </>
  );

  // 5. FINANCIAL PREFERENCES & BUDGET TARGETS + AUTO SMS (Collapsible)
  const FinancialBody = (
    <>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setFinancialOpen((v) => !v);
          }}
          style={[styles.collapseHeader, webCursor]}
        >
          <View style={[styles.iconBox, { backgroundColor: theme.indigoSoft }]}>
            <Ionicons name="options-outline" size={18} color={theme.indigo} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.text }}>
              Financial &amp; Budget Targets
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
              Currency ({selectedCurrency}), monthly salary &amp; {warnPercent || '80'}% alert limit
            </Text>
          </View>
          <Badge label={selectedCurrency} tone="neutral" theme={theme} />
          <Ionicons
            name={financialOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={theme.textMuted}
          />
        </Pressable>

        {financialOpen ? (
          <View style={[styles.collapseBody, { borderTopColor: theme.border }]}>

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
          </View>
        ) : null}
    </>
  );

  const AutoSmsBody = (
    <>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setSmsOpen((v) => !v);
          }}
          style={[styles.collapseHeader, webCursor]}
        >
          <View style={[styles.iconBox, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={theme.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 15.5, fontWeight: '800', color: theme.text }}>
              Auto-Read Bank &amp; UPI SMS
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 1 }} numberOfLines={1}>
              Automatic debit &amp; SIP SMS capture on Android
            </Text>
          </View>
          <Badge
            label={autoSmsEnabled ? 'ACTIVE' : isNativeSmsSupported() ? 'OFF' : 'APK ONLY'}
            tone={autoSmsEnabled ? 'success' : 'neutral'}
            theme={theme}
          />
          <Ionicons
            name={smsOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={theme.textMuted}
          />
        </Pressable>

        {smsOpen ? (
          <View style={[styles.collapseBody, { borderTopColor: theme.border }]}>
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

        {isNativeSmsSupported() && autoSmsEnabled ? (
          <AppButton
            title="Turn Off Automatic SMS Capture"
            variant="secondary"
            onPress={onDisableAutoSms}
            theme={theme}
            style={{ marginTop: 8 }}
          />
        ) : null}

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
          </View>
        ) : null}
    </>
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

      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setLegalModal({ visible: true, tab: 'terms', focus: 'billing' });
        }}
        style={({ hovered }) => [
          styles.actionRow,
          {
            marginTop: 8,
            backgroundColor: hovered ? theme.primarySoft : theme.surfaceAlt,
            borderColor: theme.border,
          },
          webCursor,
        ]}
      >
        <View style={[styles.rowIcon, { backgroundColor: theme.amberSoft }]}>
          <Ionicons name="document-text-outline" size={17} color={theme.amber} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>
            Terms &amp; Conditions (Non-Refundable Billing)
          </Text>
          <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 1 }}>
            Login terms, Pro subscription rules, non-refundable billing &amp; liabilities
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={theme.textMuted} />
      </Pressable>

      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setLegalModal({ visible: true, tab: 'privacy', focus: null });
        }}
        style={({ hovered }) => [
          styles.actionRow,
          {
            marginTop: 8,
            backgroundColor: hovered ? theme.primarySoft : theme.surfaceAlt,
            borderColor: theme.border,
          },
          webCursor,
        ]}
      >
        <View style={[styles.rowIcon, { backgroundColor: theme.indigoSoft }]}>
          <Ionicons name="shield-checkmark-outline" size={17} color={theme.indigo} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text }}>Privacy Policy</Text>
          <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 1 }}>
            Data collection, opt-in SMS permissions, encryption &amp; deletion rights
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
      {/* Header hidden on mobile since AppShell top bar already displays Settings */}

      {isWide ? (
        <View style={{ flexDirection: 'row', gap: gridGap, alignItems: 'flex-start' }}>
          <View style={{ flex: 0.94, minWidth: 0, gap: gridGap }}>
            {ProfileSection}
            {LanguageSection}
            {MembershipSection}
            <Card theme={theme}>{SecurityBody}</Card>
            <Card theme={theme}>{PushBody}</Card>
            {SupportAndAccountSection}
          </View>
          <View style={{ flex: 1.12, minWidth: 0, gap: gridGap }}>
            <Card theme={theme}>{FinancialBody}</Card>
            <Card theme={theme}>{AutoSmsBody}</Card>
          </View>
        </View>
      ) : (
        <View style={{ gap: gridGap }}>
          {ProfileSection}
          {LanguageSection}
          {MembershipSection}
          <Text style={[styles.microLabel, { color: theme.textMuted, paddingHorizontal: 4, marginTop: 4 }]}>
            PREFERENCES &amp; AUTOMATION
          </Text>
          <Card theme={theme} padding={0} style={{ overflow: 'hidden' }}>
            <View style={{ padding: 16 }}>{SecurityBody}</View>
            <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: theme.border }}>{PushBody}</View>
            <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: theme.border }}>{FinancialBody}</View>
            <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: theme.border }}>{AutoSmsBody}</View>
          </Card>
          {SupportAndAccountSection}
        </View>
      )}

      {/* App Language Modal */}
      <BottomSheet
        isOpen={langModalOpen}
        onClose={() => setLangModalOpen(false)}
        title={t('language.settingsTitle')}
        subtitle={t('language.settingsSubtitle')}
        theme={theme}
        maxWidth={560}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton
              title={t('common.cancel')}
              variant="secondary"
              onPress={() => setLangModalOpen(false)}
              theme={theme}
              style={{ flex: 1 }}
            />
            <AppButton
              title={t('common.applySave')}
              variant="emerald"
              loading={savingLang}
              onPress={async () => {
                setSavingLang(true);
                setLanguagePreference(draftLang, draftLangMode);
                try {
                  if (onSaveSettings) {
                    await onSaveSettings({
                      PreferredLanguage: draftLang,
                      LanguageMode: draftLangMode,
                      LanguageOnboardingDone: true,
                    });
                  }
                  const chosen = getLanguageMeta(draftLang);
                  setLangModalOpen(false);
                  setBanner({ type: 'ok', text: `Language updated to ${chosen.englishName} (${draftLangMode}).` });
                } catch (err) {
                  setBanner({ type: 'err', text: err?.message || 'Could not save language preference.' });
                } finally {
                  setSavingLang(false);
                }
              }}
              theme={theme}
              style={{ flex: 1.6 }}
            />
          </View>
        }
      >
        <LanguagePickerView
          theme={theme}
          selectedCode={draftLang}
          selectedMode={draftLangMode}
          onSelect={(code, mode) => {
            Haptics.selectionAsync().catch(() => {});
            setDraftLang(code);
            setDraftLangMode(mode);
          }}
          maxListHeight={isWide ? 320 : 280}
        />
      </BottomSheet>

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

      <LegalDocumentModal
        visible={legalModal.visible}
        initialTab={legalModal.tab}
        focusSection={legalModal.focus}
        onClose={() => setLegalModal((s) => ({ ...s, visible: false }))}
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
  ruleBox: { padding: 12, borderRadius: RADII.md, borderWidth: 0 },
  strengthBars: { flexDirection: 'row', gap: 5, marginBottom: 9 },
  strengthBar: { flex: 1, height: 4, borderRadius: 99 },
  ruleGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 10 },
  ruleItem: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: '45%' },
  diagCard: { padding: 13, borderRadius: RADII.md, borderWidth: 0, gap: 7 },
  diagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  diagKey: { fontSize: 12, fontWeight: '700' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  quietCard: { borderRadius: RADII.md, borderWidth: 0, padding: 13, gap: 10 },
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
