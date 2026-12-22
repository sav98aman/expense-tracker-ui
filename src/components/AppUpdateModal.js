import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ENV_CONFIG } from '../config/env';
import { RADII, webCursor } from '../theme';
import {
  isCompatibleAppUpdateUrl,
  isDirectApkDownloadUrl,
  isInAppApkUpdaterSupported,
  openInstallUnknownAppsSettings,
  performInAppOrBrowserUpdate,
} from '../services/appUpdater';
import { useWebModalBehavior } from './BottomSheet';
import { AlertBanner, AppButton, Badge } from './ui/AppPrimitives';
import { FinleyLogo } from './ui/FinleyLogo';

/**
 * Reusable Update Card Content used inside BOTH:
 * - Soft Update Popup Modal (can ignore/dismiss)
 * - Force Update Gate on SplashScreen (cannot dismiss)
 *
 * On Android APKs, when storeUrl points to a direct .apk link, downloads in-app with
 * a live progress bar and launches the native package installer without Play Store.
 */
export function AppUpdateActionContent({ appUpdate, force = false, onDismiss, theme }) {
  const [busy, setBusy] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [phaseMsg, setPhaseMsg] = useState('');
  const [needsPerm, setNeedsPerm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setBusy(false);
    setProgressPct(0);
    setPhaseMsg('');
    setNeedsPerm(false);
    setErrorMsg('');
  }, [appUpdate?.latestVersion, appUpdate?.storeUrl]);

  const rawUpdateUrl = String(appUpdate?.storeUrl || '').trim();
  const updateUrl = isCompatibleAppUpdateUrl(rawUpdateUrl) ? rawUpdateUrl : '';
  const canInAppApk = isInAppApkUpdaterSupported() && isDirectApkDownloadUrl(updateUrl);

  async function handleStartUpdate() {
    if (!updateUrl) return;
    setErrorMsg('');
    setBusy(true);
    setProgressPct(0);
    setPhaseMsg(canInAppApk ? 'Starting download...' : 'Opening download link...');
    try {
      const res = await performInAppOrBrowserUpdate(updateUrl, (evt) => {
        if (typeof evt?.progress === 'number') setProgressPct(evt.progress);
        if (evt?.message) setPhaseMsg(evt.message);
      });
      if (res?.needsPermission) {
        setNeedsPerm(true);
        setPhaseMsg('');
      } else if (!res?.ok) {
        setErrorMsg(res?.error || 'Could not start update.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Update download failed. Try opening in browser.');
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenInstallSettings() {
    try {
      await openInstallUnknownAppsSettings();
      setNeedsPerm(false);
      setErrorMsg('');
    } catch (err) {
      setErrorMsg(err?.message || 'Open Android Settings -> Apps -> Finley -> Install unknown apps.');
    }
  }

  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <FinleyLogo size={32} />
        <Badge
          label={
            force
              ? `REQUIRED UPDATE • v${appUpdate?.latestVersion || ''}`
              : `NEW VERSION • v${appUpdate?.latestVersion || ''}`
          }
          tone={force ? 'danger' : 'primary'}
          icon="cloud-download-outline"
          theme={theme}
        />
      </View>

      <Text style={[styles.title, { color: theme.text }]}>
        {appUpdate?.title || (force ? 'Update Required to Continue' : 'New Finley Update Available')}
      </Text>

      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginTop: 4, fontVariant: ['tabular-nums'] }}>
        Installed v{ENV_CONFIG.appVersion} → Available v{appUpdate?.latestVersion || ENV_CONFIG.appVersion}
      </Text>

      <View
        style={[
          styles.msgBox,
          { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
        ]}
      >
        <Text style={{ fontSize: 13, color: theme.text, lineHeight: 19, textAlign: 'center' }}>
          {appUpdate?.message || 'A newer version of Finley is ready with improvements and fixes.'}
        </Text>
      </View>

      {busy && canInAppApk ? (
        <View style={{ width: '100%', marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 }}>
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted }}>
              {phaseMsg || 'Downloading APK...'}
            </Text>
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.primary, fontVariant: ['tabular-nums'] }}>
              {progressPct}%
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceContainerHigh || theme.border }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.max(4, progressPct)}%`, backgroundColor: theme.primary },
              ]}
            />
          </View>
        </View>
      ) : null}

      {needsPerm ? (
        <View style={{ width: '100%', marginTop: 12, gap: 8 }}>
          <AlertBanner
            tone="warning"
            text="Enable 'Allow from this source' once for Finley so APK updates can install directly inside the app."
            theme={theme}
          />
          <AppButton
            title="Allow App Installs in Settings"
            icon="settings-outline"
            variant="primary"
            onPress={handleOpenInstallSettings}
            theme={theme}
          />
        </View>
      ) : null}

      {errorMsg ? (
        <View style={{ width: '100%', marginTop: 10, gap: 6 }}>
          <AlertBanner tone="error" text={errorMsg} onDismiss={() => setErrorMsg('')} theme={theme} />
          {updateUrl ? (
            <Pressable onPress={() => Linking.openURL(updateUrl).catch(() => {})} style={webCursor}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary, textAlign: 'center' }}>
                Download in Browser instead ›
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        {!force && onDismiss ? (
          <AppButton
            title="Ignore / Later"
            variant="secondary"
            disabled={busy}
            onPress={onDismiss}
            theme={theme}
            style={{ flex: 1 }}
          />
        ) : null}

        {updateUrl ? (
          <AppButton
            title={busy ? 'Downloading...' : canInAppApk ? 'Download & Install' : 'Update Now'}
            icon={canInAppApk ? 'download-outline' : 'open-outline'}
            variant="primary"
            loading={busy}
            onPress={handleStartUpdate}
            theme={theme}
            style={{ flex: force ? 1 : 1.3 }}
          />
        ) : null}
      </View>
    </View>
  );
}

/**
 * Optional (SOFT) In-App Update Prompt Dialog shown over Home when a newer APK is published.
 */
export function AppUpdateModal({ visible, appUpdate, onDismiss, theme }) {
  useWebModalBehavior(Boolean(visible), onDismiss);

  return (
    <Modal visible={Boolean(visible)} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} />
        <Pressable
          onPress={(e) => e?.stopPropagation?.()}
          style={[
            styles.dialogCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
            theme.shadowStrong,
          ]}
        >
          <AppUpdateActionContent appUpdate={appUpdate} force={false} onDismiss={onDismiss} theme={theme} />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 22,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  msgBox: {
    width: '100%',
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  progressTrack: {
    width: '100%',
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: 7,
    borderRadius: 99,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 16,
  },
});
