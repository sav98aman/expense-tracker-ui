import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/**
 * Custom vector Finley Brand Logo ("F" monogram + rising wealth arc).
 * When animated=true, blooms cleanly from a tiny center point to normal size with an aura ripple.
 */
export function FinleyLogo({ size = 40, animated = false }) {
  const scaleAnim = useRef(new Animated.Value(animated ? 0.04 : 1)).current;
  const opacityAnim = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const rippleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;

    const entrance = Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.08,
          duration: 560,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 90,
          friction: 7,
          useNativeDriver: false,
        }),
      ]),
      Animated.timing(rippleAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);

    const haloLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );

    entrance.start();
    haloLoop.start();

    return () => {
      entrance.stop();
      haloLoop.stop();
    };
  }, [animated, scaleAnim, opacityAnim, rippleAnim, pulseAnim]);

  const haloScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] });
  const haloOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0] });
  const rippleScale = rippleAnim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1.9] });
  const rippleOpacity = rippleAnim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.45, 0] });

  const mark = (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="finleyBrandGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#10B981" />
          <Stop offset="55%" stopColor="#059669" />
          <Stop offset="100%" stopColor="#0F766E" />
        </LinearGradient>
      </Defs>

      <Rect x="2" y="2" width="96" height="96" rx="26" fill="url(#finleyBrandGrad)" />
      <Rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="24"
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="2"
      />

      {/* Geometric F Stem & Bars */}
      <Path
        d="M31 73V30C31 27.8 32.8 26 35 26H68"
        stroke="#FFFFFF"
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M31 50H57"
        stroke="#FFFFFF"
        strokeWidth="9"
        strokeLinecap="round"
        fill="none"
      />

      {/* Rising Wealth Growth Arc + Accent Node */}
      <Path
        d="M46 72C55 68 62 61 70 48"
        stroke="#A7F3D0"
        strokeWidth="6.5"
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx="72" cy="45" r="5.5" fill="#A7F3D0" />
    </Svg>
  );

  if (!animated) {
    return <View style={{ width: size, height: size }}>{mark}</View>;
  }

  return (
    <View style={{ width: size * 1.4, height: size * 1.4, alignItems: 'center', justifyContent: 'center' }}>
      {/* Opening expansion shockwave ring from center point */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.34),
          borderWidth: 2,
          borderColor: '#10B981',
          opacity: rippleOpacity,
          transform: [{ scale: rippleScale }],
        }}
      />

      {/* Soft continuous ambient aura */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: '#10B981',
          opacity: haloOpacity,
          transform: [{ scale: haloScale }],
        }}
      />

      <Animated.View style={{ opacity: opacityAnim, transform: [{ scale: scaleAnim }] }}>
        {mark}
      </Animated.View>
    </View>
  );
}
