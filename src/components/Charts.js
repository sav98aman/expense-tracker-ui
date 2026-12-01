import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { CHART_PALETTE } from '../theme';
import { formatMoney } from '../utils/format';

/**
 * Radial Semi-Circle Gauge for Health Score or Budget Pace
 */
export function SemiGauge({ value = 75, max = 100, size = 156, strokeWidth = 12, color, trackColor, label, subLabel, textColor, mutedColor }) {
  const pct = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size * 0.62}>
        <Path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View style={{ marginTop: -size * 0.25, alignItems: 'center' }}>
        <Text style={{ fontSize: 26, fontWeight: '900', color: textColor, fontVariant: ['tabular-nums'] }}>
          {label}
        </Text>
        {subLabel ? (
          <Text style={{ fontSize: 11, fontWeight: '700', color: mutedColor, marginTop: 2 }}>{subLabel}</Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Interactive SVG Donut Chart (tap slices or legend pills to inspect)
 */
export function DonutChart({ items = [], settings, stealth, theme }) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const nonZero = items.filter((i) => i.value > 0);
  const total = Math.max(1, nonZero.reduce((s, i) => s + i.value, 0));

  const size = 168;
  const strokeWidth = 22;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;

  let cumulative = 0;
  const segments = nonZero.map((item, idx) => {
    const fraction = item.value / total;
    const len = fraction * c;
    const offset = -cumulative * c;
    cumulative += fraction;
    return {
      ...item,
      idx,
      color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
      pct: Math.round(fraction * 100),
      dashArray: `${Math.max(0, len - 3)} ${c}`,
      offset,
    };
  });

  const active = selectedIdx !== null ? segments[selectedIdx] : null;

  function onSelect(idx) {
    Haptics.selectionAsync().catch(() => {});
    setSelectedIdx((prev) => (prev === idx ? null : idx));
  }

  return (
    <View>
      <View style={styles.donutRow}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size}>
            <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={theme.surfaceAlt}
                strokeWidth={strokeWidth}
                fill="none"
              />
              {segments.map((seg) => {
                const isActive = selectedIdx === null || selectedIdx === seg.idx;
                return (
                  <Circle
                    key={seg.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={seg.color}
                    strokeWidth={selectedIdx === seg.idx ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.offset}
                    strokeLinecap="round"
                    opacity={isActive ? 1 : 0.3}
                    fill="none"
                    onPress={() => onSelect(seg.idx)}
                  />
                );
              })}
            </G>
          </Svg>
          <View style={styles.donutCenter} pointerEvents="none">
            <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }} numberOfLines={1}>
              {active ? active.label : 'TOTAL SPENT'}
            </Text>
            <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, marginTop: 2, fontVariant: ['tabular-nums'] }}>
              {formatMoney(active ? active.value : total, settings, stealth)}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '800', color: active ? active.color : theme.emerald }}>
              {active ? `${active.pct}% share` : `${segments.length} categories`}
            </Text>
          </View>
        </View>

        <View style={styles.legendCol}>
          {segments.slice(0, 5).map((seg) => {
            const isSel = selectedIdx === seg.idx;
            return (
              <Pressable
                key={seg.label}
                onPress={() => onSelect(seg.idx)}
                style={[
                  styles.legendPill,
                  { backgroundColor: isSel ? `${seg.color}20` : theme.surfaceAlt },
                ]}
              >
                <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                  {seg.label}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textMuted }}>{seg.pct}%</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/**
 * Smooth SVG Area + Dual Line Chart with Interactive Tap Points
 */
export function AreaTrendChart({ data = [], primaryKey = 'spent', secondaryKey = 'invested', primaryColor, secondaryColor, theme, settings, stealth }) {
  const [selectedIdx, setSelectedIdx] = useState(data.length ? data.length - 1 : 0);
  if (!data.length) return null;

  const width = 308;
  const height = 148;
  const padX = 16;
  const padY = 18;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [Number(d[primaryKey] || 0), secondaryKey ? Number(d[secondaryKey] || 0) : 0])
  );

  const getPoints = (key) =>
    data.map((d, i) => {
      const x = padX + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
      const y = padY + plotH - (Number(d[key] || 0) / maxVal) * plotH;
      return { x, y, val: Number(d[key] || 0), label: d.label || d.monthKey?.slice(5) || '' };
    });

  const buildSmoothPath = (pts) => {
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const p1 = getPoints(primaryKey);
  const p2 = secondaryKey ? getPoints(secondaryKey) : [];
  const line1 = buildSmoothPath(p1);
  const area1 = `${line1} L ${p1[p1.length - 1].x} ${height - padY} L ${p1[0].x} ${height - padY} Z`;
  const line2 = p2.length ? buildSmoothPath(p2) : '';

  const activeItem = data[Math.min(selectedIdx, data.length - 1)];
  const activePt = p1[Math.min(selectedIdx, p1.length - 1)];

  return (
    <View>
      <View style={[styles.tooltipBar, { backgroundColor: theme.surfaceAlt }]}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
          {activeItem.monthKey || activeItem.label}
        </Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: primaryColor }}>
            {primaryKey === 'spent' ? 'Spent' : 'Actual'}: {formatMoney(activeItem[primaryKey], settings, stealth)}
          </Text>
          {secondaryKey ? (
            <Text style={{ fontSize: 12, fontWeight: '800', color: secondaryColor }}>
              {secondaryKey === 'invested' ? 'Inv' : 'Pace'}: {formatMoney(activeItem[secondaryKey], settings, stealth)}
            </Text>
          ) : null}
        </View>
      </View>

      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={primaryColor} stopOpacity="0.32" />
            <Stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
          </LinearGradient>
        </Defs>

        {[0.25, 0.5, 0.75].map((g) => (
          <Line
            key={g}
            x1={padX}
            y1={padY + plotH * g}
            x2={width - padX}
            y2={padY + plotH * g}
            stroke={theme.border}
            strokeDasharray="4 4"
            strokeWidth="1"
          />
        ))}

        <Path d={area1} fill="url(#areaGrad)" />
        <Path d={line1} stroke={primaryColor} strokeWidth="3" fill="none" strokeLinecap="round" />

        {line2 ? (
          <Path d={line2} stroke={secondaryColor} strokeWidth="2.5" fill="none" strokeDasharray="5 4" />
        ) : null}

        <Line
          x1={activePt.x}
          y1={padY}
          x2={activePt.x}
          y2={height - padY}
          stroke={theme.textSubtle}
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {p1.map((pt, i) => (
          <Circle
            key={i}
            cx={pt.x}
            cy={pt.y}
            r={i === selectedIdx ? 6 : 3.5}
            fill={i === selectedIdx ? primaryColor : theme.surface}
            stroke={primaryColor}
            strokeWidth="2.5"
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedIdx(i);
            }}
          />
        ))}
      </Svg>

      <View style={styles.xLabels}>
        {p1.map((pt, i) => (
          <Pressable
            key={i}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedIdx(i);
            }}
            hitSlop={8}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: i === selectedIdx ? '900' : '600',
                color: i === selectedIdx ? primaryColor : theme.textMuted,
              }}
            >
              {pt.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  donutCenter: { position: 'absolute', width: 102, alignItems: 'center' },
  legendCol: { flex: 1, gap: 6 },
  legendPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  legendDot: { width: 8, height: 8, borderRadius: 99 },
  tooltipBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, marginBottom: 6 },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, marginTop: 2 },
});
