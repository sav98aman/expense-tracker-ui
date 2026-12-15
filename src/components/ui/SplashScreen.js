import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ENV_CONFIG } from '../../config/env';
import { RADII } from '../../theme';
import { AppButton } from './AppPrimitives';
import { AppUpdateActionContent } from '../AppUpdateModal';
import { FinleyLogo } from './FinleyLogo';

/**
 * Calm Fintech Splash Screen matching 01_splash_screen while preserving
 * the official <FinleyLogo /> SVG, Force Update gate, and Error recovery card.
 */
export function SplashScreen({
  theme,
  statusText = 'Opening your workspace...',
  appUpdate = null,
  error = '',
  onRetry,
  onSignOut,
}) {
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(10)).current;
  const progressAnim = useRef(new Animated.Value(0.18)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const titleReveal = Animated.parallel([
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: 420,
        delay: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(titleTranslateY, {
        toValue: 0,
        duration: 460,
        delay: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);

    const progressLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(progressAnim, {
          toValue: 0.88,
          duration: 1200,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(progressAnim, {
          toValue: 0.34,
          duration: 900,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
      ])
    );

    const spinLoop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1600,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );

    titleReveal.start();
    progressLoop.start();
    spinLoop.start();

    return () => {
      titleReveal.stop();
      progressLoop.stop();
      spinLoop.stop();
    };
  }, [titleOpacity, titleTranslateY, progressAnim, spinAnim]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });
  const spinDeg = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const isForceUpdate = Boolean(appUpdate?.updateRequired && appUpdate?.updateType === 'FORCE');

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.topSpacer} />

      <View style={styles.centerBox}>
        {/* Concentric Ambient Halo + Official FinleyLogo */}
        <View style={[styles.outerHalo, { backgroundColor: `${theme.primarySoft || '#D8F5E6'}73` }]}>
          <View style={[styles.innerHalo, { backgroundColor: `${theme.primarySoft || '#D8F5E6'}B8` }]}>
            <View style={[theme.shadowStrong, { borderRadius: 24 }]}>
              <FinleyLogo size={96} animated />
            </View>
          </View>
        </View>

        {/* Wordmark & Tagline */}
        <Animated.View
          style={[
            styles.titleWrap,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          <Text style={[styles.brandName, { color: theme.text }]}>{ENV_CONFIG.appName}</Text>
          <Text style={[styles.tagline, { color: theme.textMuted }]}>
            Smart Expense &amp; Wealth Tracker
          </Text>
        </Animated.View>

        {isForceUpdate ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
              theme.shadowStrong,
            ]}
          >
            <AppUpdateActionContent appUpdate={appUpdate} force theme={theme} />
          </View>
        ) : error ? (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
              theme.shadowStrong,
            ]}
          >
            <Ionicons name="cloud-offline-outline" size={26} color={theme.rose} />
            <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text, marginTop: 10 }}>
              Unable to connect
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 18 }}>
              {error}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 16 }}>
              {onRetry ? (
                <AppButton title="Retry" icon="refresh" onPress={onRetry} theme={theme} style={{ flex: 1 }} />
              ) : null}
              {onSignOut ? (
                <AppButton
                  title="Sign Out"
                  variant="dangerSoft"
                  onPress={onSignOut}
                  theme={theme}
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          </View>
        ) : (
          <Animated.View style={[styles.progressCluster, { opacity: titleOpacity }]}>
            {/* Horizontal Progress Track */}
            <View
              style={[
                styles.progressTrack,
                { backgroundColor: theme.surfaceContainerHigh || '#E5E9E3' },
              ]}
            >
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: progressWidth,
                    backgroundColor: theme.primary,
                  },
                ]}
              />
            </View>

            {/* Workspace Status Pill */}
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
                theme.shadow,
              ]}
            >
              <Animated.View style={{ transform: [{ rotate: spinDeg }] }}>
                <Ionicons name="sync-outline" size={14} color={theme.primary} />
              </Animated.View>
              <Text style={[styles.statusText, { color: theme.text }]} numberOfLines={1}>
                {statusText}
              </Text>
            </View>
          </Animated.View>
        )}
      </View>

      {/* Bottom Security & Version Footer */}
      <View style={styles.bottomFooter}>
        <View style={styles.securityRow}>
          <Ionicons name="shield-checkmark-outline" size={15} color={theme.primary} />
          <Text style={[styles.securityText, { color: theme.textMuted }]}>
            Private on-device &amp; cloud-synced
          </Text>
        </View>
        <Text style={[styles.versionText, { color: theme.textSubtle }]}>
          v{ENV_CONFIG.appVersion}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  topSpacer: {
    height: 24,
  },
  centerBox: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  outerHalo: {
    width: 162,
    height: 162,
    borderRadius: 81,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerHalo: {
    width: 118,
    height: 118,
    borderRadius: 59,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadgeFrame: {
    width: 96,
    height: 96,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    alignItems: 'center',
    marginTop: 18,
  },
  brandName: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 4,
    textAlign: 'center',
  },
  progressCluster: {
    alignItems: 'center',
    gap: 14,
    marginTop: 26,
  },
  progressTrack: {
    width: 176,
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 99,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    width: '100%',
    marginTop: 22,
    padding: 22,
    borderRadius: RADII.xl,
    borderWidth: 1,
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  bottomFooter: {
    alignItems: 'center',
    gap: 4,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  securityText: {
    fontSize: 12,
    fontWeight: '600',
  },
  versionText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
