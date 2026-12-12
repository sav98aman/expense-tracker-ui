import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Linking,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { ENV_CONFIG } from '../../config/env';
import { RADII } from '../../theme';
import { getCurrencySymbol } from '../../utils/format';
import { AppButton } from './AppPrimitives';
import { FinleyLogo } from './FinleyLogo';

/**
 * 20 irregular, asymmetric Red (spend) and Green (income) rupee tokens & dots.
 * Each launches from varied screen edges/corners and follows its own non-circular
 * cubic-Bezier + S-wave curve to converge directly into the center Finley logo.
 */
const EDGE_STREAMS = [
  // Green & Red Rupee Badges from irregular edge/corner locations
  { kind: 'coin', tone: 'green', u: -0.96, v: -0.92, c1Turn: 48, c1Scale: 0.92, c2Turn: 135, c2Scale: 0.56, waveAmp: 28, waveCycles: 1.5, duration: 2700, phase: 0.08 },
  { kind: 'coin', tone: 'red', u: 0.88, v: -0.98, c1Turn: -62, c1Scale: 0.84, c2Turn: 75, c2Scale: 0.42, waveAmp: -34, waveCycles: 2.0, duration: 2950, phase: 0.34 },
  { kind: 'coin', tone: 'green', u: 1.0, v: 0.36, c1Turn: 70, c1Scale: 0.78, c2Turn: -55, c2Scale: 0.48, waveAmp: 26, waveCycles: 2.0, duration: 2550, phase: 0.62 },
  { kind: 'coin', tone: 'red', u: -1.0, v: 0.24, c1Turn: -52, c1Scale: 0.95, c2Turn: -148, c2Scale: 0.52, waveAmp: -30, waveCycles: 1.5, duration: 2800, phase: 0.84 },
  { kind: 'coin', tone: 'green', u: 0.38, v: 1.0, c1Turn: -68, c1Scale: 0.88, c2Turn: 92, c2Scale: 0.38, waveAmp: 32, waveCycles: 2.0, duration: 2650, phase: 0.20 },
  { kind: 'coin', tone: 'red', u: -0.84, v: 0.96, c1Turn: 56, c1Scale: 0.82, c2Turn: -84, c2Scale: 0.46, waveAmp: -26, waveCycles: 2.5, duration: 2880, phase: 0.50 },
  { kind: 'coin', tone: 'green', u: -0.22, v: -1.0, c1Turn: -74, c1Scale: 0.72, c2Turn: 108, c2Scale: 0.44, waveAmp: 24, waveCycles: 1.5, duration: 2450, phase: 0.74 },
  { kind: 'coin', tone: 'red', u: 0.96, v: 0.88, c1Turn: 64, c1Scale: 0.90, c2Turn: 158, c2Scale: 0.50, waveAmp: -32, waveCycles: 2.0, duration: 3000, phase: 0.14 },

  // Accompanying Red & Green glowing points taking distinct wandering curves from all edges
  { kind: 'dot', tone: 'red', size: 11, u: -0.68, v: -1.0, c1Turn: -42, c1Scale: 0.98, c2Turn: -128, c2Scale: 0.40, waveAmp: 22, waveCycles: 2.0, duration: 2200, phase: 0.44 },
  { kind: 'dot', tone: 'green', size: 10, u: 0.52, v: -1.0, c1Turn: 76, c1Scale: 0.76, c2Turn: -68, c2Scale: 0.45, waveAmp: -28, waveCycles: 1.5, duration: 2350, phase: 0.90 },
  { kind: 'dot', tone: 'green', size: 12, u: 1.0, v: -0.44, c1Turn: -58, c1Scale: 0.86, c2Turn: -162, c2Scale: 0.54, waveAmp: 20, waveCycles: 2.5, duration: 2150, phase: 0.26 },
  { kind: 'dot', tone: 'red', size: 9, u: 1.0, v: 0.72, c1Turn: -72, c1Scale: 0.74, c2Turn: 82, c2Scale: 0.36, waveAmp: -24, waveCycles: 2.0, duration: 2420, phase: 0.68 },
  { kind: 'dot', tone: 'green', size: 10, u: 0.08, v: 1.0, c1Turn: 66, c1Scale: 0.90, c2Turn: -95, c2Scale: 0.48, waveAmp: 26, waveCycles: 1.5, duration: 2100, phase: 0.04 },
  { kind: 'dot', tone: 'red', size: 11, u: -0.48, v: 1.0, c1Turn: -60, c1Scale: 0.80, c2Turn: 112, c2Scale: 0.42, waveAmp: -22, waveCycles: 2.0, duration: 2300, phase: 0.56 },
  { kind: 'dot', tone: 'green', size: 9, u: -1.0, v: 0.76, c1Turn: 78, c1Scale: 0.70, c2Turn: -58, c2Scale: 0.38, waveAmp: 28, waveCycles: 2.5, duration: 2250, phase: 0.38 },
  { kind: 'dot', tone: 'red', size: 10, u: -1.0, v: -0.38, c1Turn: 54, c1Scale: 0.94, c2Turn: 146, c2Scale: 0.52, waveAmp: -20, waveCycles: 1.5, duration: 2480, phase: 0.80 },
  { kind: 'dot', tone: 'green', size: 8, u: 0.76, v: -0.82, c1Turn: 40, c1Scale: 1.04, c2Turn: -102, c2Scale: 0.34, waveAmp: 30, waveCycles: 2.0, duration: 2050, phase: 0.16 },
  { kind: 'dot', tone: 'red', size: 8, u: -0.94, v: -0.64, c1Turn: -70, c1Scale: 0.78, c2Turn: 88, c2Scale: 0.46, waveAmp: -25, waveCycles: 2.5, duration: 2180, phase: 0.66 },
  { kind: 'dot', tone: 'green', size: 9, u: 0.66, v: 0.96, c1Turn: -48, c1Scale: 0.96, c2Turn: -140, c2Scale: 0.44, waveAmp: 22, waveCycles: 1.5, duration: 2380, phase: 0.48 },
  { kind: 'dot', tone: 'red', size: 10, u: 1.0, v: -0.06, c1Turn: 68, c1Scale: 0.82, c2Turn: -78, c2Scale: 0.40, waveAmp: -28, waveCycles: 2.0, duration: 2120, phase: 0.94 },
];

function computeCurveParams(spec, width, height) {
  const halfW = width / 2 + 18;
  const topBound = -(height / 2) + 42;
  const bottomBound = height / 2 + 78;

  const p0x = spec.u * halfW;
  const p0y = spec.v < 0 ? Math.abs(spec.v) * topBound : spec.v * bottomBound;

  const r0 = Math.hypot(p0x, p0y);
  const a0 = Math.atan2(p0y, p0x);

  const a1 = a0 + (spec.c1Turn * Math.PI) / 180;
  const r1 = r0 * spec.c1Scale;
  const p1x = r1 * Math.cos(a1);
  const p1y = r1 * Math.sin(a1);

  const a2 = a0 + (spec.c2Turn * Math.PI) / 180;
  const r2 = r0 * spec.c2Scale;
  const p2x = r2 * Math.cos(a2);
  const p2y = r2 * Math.sin(a2);

  // Unit perpendicular vector relative to entry axis for smooth asymmetric S-wave
  const perpX = -Math.sin(a0);
  const perpY = Math.cos(a0);

  return { p0x, p0y, p1x, p1y, p2x, p2y, perpX, perpY };
}

function sampleBezierCurve(curve, spec, t) {
  // Slight ease-in-out progress so movement feels fluid into the center
  const u = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const inv = 1 - u;

  // Cubic Bezier ending cleanly at center (0, 0)
  const bx = 3 * inv * inv * u * curve.p1x + 3 * inv * u * u * curve.p2x + inv * inv * inv * curve.p0x;
  const by = 3 * inv * inv * u * curve.p1y + 3 * inv * u * u * curve.p2y + inv * inv * inv * curve.p0y;

  // Sin(pi * u) zeroes out strictly at u=0 (edge) and u=1 (center logo)
  const wave = spec.waveAmp * Math.sin(Math.PI * u) * Math.sin(spec.waveCycles * Math.PI * u);

  return {
    x: bx + wave * curve.perpX,
    y: by + wave * curve.perpY,
    progress: u,
  };
}

/**
 * Branded animated Splash Screen:
 * - Logo blooms from a tiny center seed point up to normal size
 * - Red & Green rupee coins and dots stream along irregular non-circular Bezier curves
 *   from all viewport edges & corners directly into the center Finley logo
 */
export function SplashScreen({
  theme,
  statusText = 'Preparing your workspace',
  appUpdate = null,
  error = '',
  onRetry,
  onSignOut,
}) {
  const { width, height } = useWindowDimensions();
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(12)).current;
  const dotPulseAnim = useRef(new Animated.Value(0)).current;

  const currencySymbol = useMemo(
    () => getCurrencySymbol(ENV_CONFIG.defaultCurrency).trim(),
    []
  );

  // Per-particle Animated values updated at 60fps in a single rAF loop (zero React re-renders)
  const particleAnims = useRef(
    EDGE_STREAMS.map(() => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0.8),
    }))
  ).current;

  const curves = useMemo(
    () => EDGE_STREAMS.map((spec) => computeCurveParams(spec, width || 420, height || 860)),
    [width, height]
  );

  useEffect(() => {
    let rafId = null;
    let startTime = null;

    const tick = (now) => {
      if (startTime === null) startTime = now;
      const elapsed = Math.max(0, now - startTime);

      for (let i = 0; i < EDGE_STREAMS.length; i += 1) {
        const spec = EDGE_STREAMS[i];
        const curve = curves[i];
        const anims = particleAnims[i];

        const rawT = ((elapsed / spec.duration) + spec.phase) % 1;
        const pt = sampleBezierCurve(curve, spec, rawT);

        let op = 1;
        if (rawT < 0.08) op = rawT / 0.08;
        else if (rawT > 0.82) op = Math.max(0, (1 - rawT) / 0.18);

        let sc = 1;
        if (rawT < 0.18) sc = 0.78 + (rawT / 0.18) * 0.3;
        else if (rawT > 0.74) sc = 1.08 - ((rawT - 0.74) / 0.26) * 0.92;
        else sc = 1.08 - ((rawT - 0.18) / 0.56) * 0.08;

        anims.x.setValue(pt.x);
        anims.y.setValue(pt.y);
        anims.opacity.setValue(op);
        anims.scale.setValue(sc);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [curves, particleAnims]);

  useEffect(() => {
    const titleReveal = Animated.parallel([
      Animated.timing(titleOpacity, {
        toValue: 1,
        duration: 460,
        delay: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(titleTranslateY, {
        toValue: 0,
        duration: 500,
        delay: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);

    const dotLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(dotPulseAnim, { toValue: 1, duration: 650, useNativeDriver: false }),
        Animated.timing(dotPulseAnim, { toValue: 0, duration: 650, useNativeDriver: false }),
      ])
    );

    titleReveal.start();
    dotLoop.start();

    return () => {
      titleReveal.stop();
      dotLoop.stop();
    };
  }, [titleOpacity, titleTranslateY, dotPulseAnim]);

  const liveDotOpacity = dotPulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
  });
  const liveDotScale = dotPulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1.25],
  });

  const isForceUpdate = Boolean(appUpdate?.updateRequired && appUpdate?.updateType === 'FORCE');
  const softenVortex = isForceUpdate || Boolean(error);
  const glowSize = Math.max(420, Math.min(width || 420, height || 860));

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.centerBox}>
        <View style={styles.logoStage}>
          <View
            pointerEvents="none"
            style={[styles.vortexLayer, { opacity: softenVortex ? 0.25 : 1 }]}
          >
            <Svg width={glowSize} height={glowSize} style={styles.glowSvg}>
              <Defs>
                <RadialGradient id="splashCenterGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={theme.emerald} stopOpacity="0.16" />
                  <Stop offset="42%" stopColor={theme.primary} stopOpacity="0.05" />
                  <Stop offset="100%" stopColor={theme.bg} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Circle
                cx={glowSize / 2}
                cy={glowSize / 2}
                r={glowSize / 2}
                fill="url(#splashCenterGlow)"
              />
            </Svg>

            {EDGE_STREAMS.map((spec, idx) => {
              const anim = particleAnims[idx];
              const isGreen = spec.tone === 'green';
              const mainColor = isGreen ? theme.emerald : theme.rose;

              return (
                <Animated.View
                  key={`bezier-particle-${idx}`}
                  pointerEvents="none"
                  style={[
                    styles.particleAnchor,
                    {
                      opacity: anim.opacity,
                      transform: [
                        { translateX: anim.x },
                        { translateY: anim.y },
                        { scale: anim.scale },
                      ],
                    },
                  ]}
                >
                  {spec.kind === 'dot' ? (
                    <View
                      style={{
                        width: spec.size * 2,
                        height: spec.size * 2,
                        borderRadius: spec.size,
                        backgroundColor: `${mainColor}26`,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <View
                        style={{
                          width: spec.size,
                          height: spec.size,
                          borderRadius: spec.size / 2,
                          backgroundColor: mainColor,
                        }}
                      />
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.coinBadge,
                        {
                          backgroundColor: isGreen ? '#ECFDF5' : '#FFF1F2',
                          borderColor: isGreen ? `${theme.emerald}66` : `${theme.rose}5C`,
                        },
                        theme.shadow,
                      ]}
                    >
                      <View style={[styles.coinInnerDot, { backgroundColor: `${mainColor}1A` }]}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '900',
                            color: mainColor,
                            letterSpacing: -0.3,
                          }}
                        >
                          {currencySymbol}
                        </Text>
                      </View>
                    </View>
                  )}
                </Animated.View>
              );
            })}
          </View>

          <FinleyLogo size={88} animated />
        </View>

        <Animated.View
          style={[
            styles.titleWrap,
            {
              backgroundColor: `${theme.bg}EB`,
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
            <View style={[styles.badgeRow, { backgroundColor: theme.amberSoft }]}>
              <Ionicons name="cloud-download-outline" size={16} color={theme.amber} />
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.amber }}>
                UPDATE REQUIRED • v{appUpdate.latestVersion}
              </Text>
            </View>
            <Text style={{ fontSize: 17, fontWeight: '800', color: theme.text, textAlign: 'center', marginTop: 10 }}>
              {appUpdate.title || 'New Version Required'}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textSubtle, marginTop: 3 }}>
              Installed v{ENV_CONFIG.appVersion} → Latest v{appUpdate.latestVersion}
            </Text>
            <Text style={{ fontSize: 13, color: theme.textMuted, textAlign: 'center', marginTop: 10, lineHeight: 19 }}>
              {appUpdate.message || 'Please update the app to continue.'}
            </Text>
            {appUpdate.storeUrl ? (
              <AppButton
                title="Update App Now"
                icon="open-outline"
                onPress={() => Linking.openURL(appUpdate.storeUrl).catch(() => {})}
                theme={theme}
                style={{ width: '100%', marginTop: 16 }}
              />
            ) : null}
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
          <Animated.View
            style={[
              styles.statusFooter,
              {
                backgroundColor: `${theme.surface}EE`,
                borderColor: theme.border,
                opacity: titleOpacity,
              },
              theme.shadow,
            ]}
          >
            <Animated.View
              style={[
                styles.liveDot,
                {
                  backgroundColor: theme.emerald,
                  opacity: liveDotOpacity,
                  transform: [{ scale: liveDotScale }],
                },
              ]}
            />
            <Text style={[styles.statusText, { color: theme.textMuted }]} numberOfLines={1}>
              {statusText}
            </Text>
            <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textSubtle }}>
              v{ENV_CONFIG.appVersion}
            </Text>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    overflow: 'hidden',
  },
  centerBox: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    zIndex: 2,
  },
  logoStage: {
    width: 126,
    height: 126,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  vortexLayer: {
    position: 'absolute',
    width: 1,
    height: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowSvg: {
    position: 'absolute',
  },
  particleAnchor: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2.5,
  },
  coinInnerDot: {
    width: '100%',
    height: '100%',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: 4,
    zIndex: 3,
  },
  brandName: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -0.9,
  },
  tagline: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  statusFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    zIndex: 3,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  card: {
    width: '100%',
    marginTop: 22,
    padding: 22,
    borderRadius: RADII.xl,
    borderWidth: 1,
    alignItems: 'center',
    zIndex: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
});
