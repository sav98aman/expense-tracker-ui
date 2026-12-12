import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { CHART_PALETTE, webCursor } from '../theme';
import { formatMoney, getCurrencySymbol } from '../utils/format';

/**
 * Radial Semi-Circle Gauge for Health Score or Budget Pace
 */
export function SemiGauge({
  value = 75,
  max = 100,
  size = 158,
  strokeWidth = 13,
  color,
  trackColor,
  label,
  subLabel,
  textColor,
  mutedColor,
}) {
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
 * Interactive SVG Donut Chart (tap/click slices or legend pills to inspect)
 */
export function DonutChart({ items = [], settings, stealth, theme }) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const nonZero = items.filter((i) => i.value > 0);
  const total = Math.max(1, nonZero.reduce((s, i) => s + i.value, 0));

  const size = 172;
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
                    opacity={isActive ? 1 : 0.26}
                    fill="none"
                    {...(Platform.OS === 'web'
                      ? { onClick: () => onSelect(seg.idx) }
                      : { onPress: () => onSelect(seg.idx) })}
                  />
                );
              })}
            </G>
          </Svg>
          <View style={styles.donutCenter} pointerEvents="none">
            <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }} numberOfLines={1}>
              {active ? active.label : 'TOTAL SPENT'}
            </Text>
            <Text
              style={{
                fontSize: 16,
                fontWeight: '900',
                color: theme.text,
                marginTop: 2,
                fontVariant: ['tabular-nums'],
              }}
            >
              {formatMoney(active ? active.value : total, settings, stealth)}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: '800', color: active ? active.color : theme.emerald }}>
              {active ? `${active.pct}% share` : `${segments.length} categories`}
            </Text>
          </View>
        </View>

        <View style={styles.legendCol}>
          {segments.slice(0, 6).map((seg) => {
            const isSel = selectedIdx === seg.idx;
            return (
              <Pressable
                key={seg.label}
                onPress={() => onSelect(seg.idx)}
                style={({ hovered }) => [
                  styles.legendPill,
                  {
                    backgroundColor: isSel
                      ? `${seg.color}1E`
                      : hovered
                        ? theme.surfaceHover
                        : theme.surfaceAlt,
                    borderColor: isSel ? `${seg.color}55` : 'transparent',
                  },
                  webCursor,
                ]}
              >
                <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                  {seg.label}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                  {seg.pct}%
                </Text>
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
 * Supports nullable primary series (stops actual line at today while target spans full month),
 * straight reference pace line, Y-axis scale ticks, and over/under status feedback.
 */
export function AreaTrendChart({
  data = [],
  primaryKey = 'spent',
  secondaryKey = 'invested',
  dailyKey,
  primaryColor,
  secondaryColor,
  dailyColor,
  breachColor,
  primaryLabel,
  secondaryLabel,
  dailyLabel,
  straightSecondary = false,
  showYAxis = false,
  showChartModeToggle = false,
  defaultSelectedIdx,
  theme,
  settings,
  stealth,
}) {
  const fallbackIdx =
    typeof defaultSelectedIdx === 'number' && defaultSelectedIdx >= 0 && defaultSelectedIdx < data.length
      ? defaultSelectedIdx
      : data.length
        ? data.length - 1
        : 0;
  const [selectedIdx, setSelectedIdx] = useState(fallbackIdx);
  const [chartMode, setChartMode] = useState('all'); // 'all' | 'total' | 'daily'
  React.useEffect(() => {
    setSelectedIdx(fallbackIdx);
  }, [fallbackIdx]);

  if (!data.length) return null;

  const hasDaily = Boolean(dailyKey);
  const showTotal = !hasDaily || chartMode === 'all' || chartMode === 'total';
  const showDaily = hasDaily && (chartMode === 'all' || chartMode === 'daily');
  const activeSecondaryKey =
    hasDaily && chartMode === 'daily'
      ? data[0]?.dailyPace != null
        ? 'dailyPace'
        : null
      : secondaryKey;

  const width = 420;
  const height = 192;
  const padLeft = showYAxis ? 46 : 20;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => {
      const vals = [];
      if (showTotal && d[primaryKey] != null) vals.push(Number(d[primaryKey] || 0));
      if (showDaily && d[dailyKey] != null) vals.push(Number(d[dailyKey] || 0));
      if (activeSecondaryKey && d[activeSecondaryKey] != null) vals.push(Number(d[activeSecondaryKey] || 0));
      return vals.length ? vals : [0];
    })
  );

  const sym = getCurrencySymbol(settings?.Currency).trim();
  const formatAxisTick = (val) => {
    if (stealth) return '••';
    const rounded = Math.round(val);
    if (rounded >= 100000) return `${sym}${(rounded / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (rounded >= 1000) return `${sym}${(rounded / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return `${sym}${rounded}`;
  };

  const getPoints = (key) =>
    data.map((d, i) => {
      const raw = key ? d[key] : null;
      const hasVal = raw !== null && raw !== undefined && !Number.isNaN(Number(raw));
      const val = hasVal ? Number(raw) : null;
      const x = padLeft + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
      const y = val !== null ? padTop + plotH - (val / maxVal) * plotH : null;
      return {
        x,
        y,
        val,
        label: d.label || d.monthKey?.slice(5) || '',
        tickLabel: d.tickLabel !== undefined ? d.tickLabel : d.label || d.monthKey?.slice(5) || '',
        idx: i,
      };
    });

  const buildSmoothPath = (pts) => {
    if (!pts.length) return '';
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

  const buildStraightPath = (pts) => {
    if (!pts.length) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  const p1All = getPoints(primaryKey);
  const p1Defined = showTotal ? p1All.filter((p) => p.y !== null) : [];
  const p2All = activeSecondaryKey ? getPoints(activeSecondaryKey) : [];
  const p2Defined = p2All.filter((p) => p.y !== null);
  const pDailyAll = dailyKey ? getPoints(dailyKey) : [];
  const pDailyDefined = showDaily ? pDailyAll.filter((p) => p.y !== null) : [];

  const line1 = buildSmoothPath(p1Defined);
  const area1 =
    p1Defined.length >= 2
      ? `${line1} L ${p1Defined[p1Defined.length - 1].x} ${padTop + plotH} L ${p1Defined[0].x} ${padTop + plotH} Z`
      : '';
  const line2 = p2Defined.length
    ? straightSecondary
      ? buildStraightPath(p2Defined)
      : buildSmoothPath(p2Defined)
    : '';
  const lineDaily = buildSmoothPath(pDailyDefined);
  const areaDaily =
    !showTotal && pDailyDefined.length >= 2
      ? `${lineDaily} L ${pDailyDefined[pDailyDefined.length - 1].x} ${padTop + plotH} L ${pDailyDefined[0].x} ${padTop + plotH} Z`
      : '';

  const safeIdx = Math.min(selectedIdx, data.length - 1);
  const activeItem = data[safeIdx];
  const activeX = p1All[safeIdx]?.x ?? padLeft;
  const activeActual = activeItem[primaryKey];
  const hasActiveActual = activeActual !== null && activeActual !== undefined;
  const activeDaily = dailyKey ? activeItem[dailyKey] : null;
  const hasActiveDaily = activeDaily !== null && activeDaily !== undefined;
  const dailyStrokeColor = dailyColor || theme.sky || '#0284C7';

  const isPointBreached = (idx) => {
    if (!breachColor || !secondaryKey) return false;
    const targetVal = data[idx]?.[secondaryKey];
    const actVal = data[idx]?.[primaryKey];
    return targetVal > 0 && actVal != null && actVal > targetVal;
  };

  const latestDefinedPt = p1Defined[p1Defined.length - 1];
  const overallBreached = latestDefinedPt ? isPointBreached(latestDefinedPt.idx) : false;
  const totalLegendColor = overallBreached && breachColor ? breachColor : primaryColor;
  const denseSeries = data.length > 14;

  return (
    <View>
      <View style={[styles.tooltipBar, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
          {activeItem.tooltipLabel || activeItem.monthKey || activeItem.label}
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end', flex: 1 }}>
          {showTotal ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 99,
                  backgroundColor:
                    hasActiveActual && isPointBreached(safeIdx) ? breachColor : primaryColor,
                }}
              />
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '800',
                  color: hasActiveActual && isPointBreached(safeIdx) ? breachColor : primaryColor,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {primaryLabel || (primaryKey === 'spent' ? 'Spent' : 'Total')}:{' '}
                {hasActiveActual ? formatMoney(activeActual, settings, stealth) : '—'}
              </Text>
            </View>
          ) : null}

          {showDaily ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: dailyStrokeColor }} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: dailyStrokeColor, fontVariant: ['tabular-nums'] }}>
                {dailyLabel || 'Daily'}: {hasActiveDaily ? formatMoney(activeDaily, settings, stealth) : '—'}
              </Text>
            </View>
          ) : null}

          {activeSecondaryKey && activeItem[activeSecondaryKey] != null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: secondaryColor }} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: secondaryColor, fontVariant: ['tabular-nums'] }}>
                {activeSecondaryKey === 'dailyPace'
                  ? 'Daily Cap'
                  : secondaryLabel || (activeSecondaryKey === 'invested' ? 'Inv' : 'Pace')}
                : {formatMoney(activeItem[activeSecondaryKey], settings, stealth)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {showChartModeToggle && hasDaily ? (
        <View style={styles.modeRow}>
          {[
            { key: 'all', label: 'All 3 Lines' },
            { key: 'total', label: 'Total vs Pace' },
            { key: 'daily', label: 'Daily Trend' },
          ].map((m) => {
            const active = chartMode === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setChartMode(m.key);
                }}
                style={[
                  styles.modePill,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                    borderColor: active ? `${theme.primary}45` : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: active ? '800' : '600',
                    color: active ? theme.primary : theme.textMuted,
                  }}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ position: 'relative' }}>
        <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={totalLegendColor} stopOpacity="0.22" />
            <Stop offset="100%" stopColor={totalLegendColor} stopOpacity="0.01" />
          </LinearGradient>
          <LinearGradient id="dailyAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={dailyStrokeColor} stopOpacity="0.22" />
            <Stop offset="100%" stopColor={dailyStrokeColor} stopOpacity="0.01" />
          </LinearGradient>
        </Defs>

        {[0, 0.5, 1].map((g) => {
          const yPos = padTop + plotH * g;
          const valAtTick = maxVal * (1 - g);
          return (
            <G key={g}>
              <Line
                x1={padLeft}
                y1={yPos}
                x2={width - padRight}
                y2={yPos}
                stroke={theme.border}
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              {showYAxis ? (
                <SvgText
                  x={padLeft - 6}
                  y={yPos + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="700"
                  fill={theme.textSubtle}
                >
                  {formatAxisTick(valAtTick)}
                </SvgText>
              ) : null}
            </G>
          );
        })}

        {showTotal && area1 ? <Path d={area1} fill="url(#areaGrad)" /> : null}
        {!showTotal && showDaily && areaDaily ? <Path d={areaDaily} fill="url(#dailyAreaGrad)" /> : null}

        {/* Target / Pace Reference Line (Dashed) */}
        {line2 ? (
          <Path d={line2} stroke={secondaryColor} strokeWidth="2.2" fill="none" strokeDasharray="5 4" />
        ) : null}

        {/* Daily Spend Line (Up & Down) */}
        {showDaily && lineDaily ? (
          <Path d={lineDaily} stroke={dailyStrokeColor} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        ) : null}

        {/* Cumulative Total Spend Line (Green while within pace, Red above pace/target) */}
        {showTotal && p1Defined.length > 1
          ? p1Defined.slice(0, -1).map((p0, i) => {
              const p1 = p1Defined[i + 1];
              const cx = (p0.x + p1.x) / 2;
              const segD = `M ${p0.x} ${p0.y} C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
              const breached = isPointBreached(p1.idx) || isPointBreached(p0.idx);
              const segColor = breached && breachColor ? breachColor : primaryColor;
              return (
                <Path
                  key={`seg-${p0.idx}-${p1.idx}`}
                  d={segD}
                  stroke={segColor}
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                />
              );
            })
          : showTotal && line1
            ? <Path d={line1} stroke={totalLegendColor} strokeWidth="3" fill="none" strokeLinecap="round" />
            : null}

        <Line
          x1={activeX}
          y1={padTop}
          x2={activeX}
          y2={padTop + plotH}
          stroke={theme.textSubtle}
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />

        {/* Visible Key Dots */}
        {p2Defined
          .filter((pt) => pt.idx === safeIdx || !denseSeries || pt.tickLabel)
          .map((pt) =>
            !showTotal || p1All[pt.idx]?.y === null ? (
              <Circle
                key={`sec-${pt.idx}`}
                cx={pt.x}
                cy={pt.y}
                r={pt.idx === safeIdx ? 4.5 : 2.8}
                fill={pt.idx === safeIdx ? secondaryColor : theme.surface}
                stroke={secondaryColor}
                strokeWidth="2"
              />
            ) : null
          )}

        {pDailyDefined
          .filter((pt) => pt.idx === safeIdx || !denseSeries || pt.val > 0 && pt.idx === safeIdx)
          .map((pt) => (
            <Circle
              key={`daily-${pt.idx}`}
              cx={pt.x}
              cy={pt.y}
              r={pt.idx === safeIdx ? 5 : 3}
              fill={pt.idx === safeIdx ? dailyStrokeColor : theme.surface}
              stroke={dailyStrokeColor}
              strokeWidth="2"
            />
          ))}

        {p1Defined
          .filter((pt) => pt.idx === safeIdx || !denseSeries || pt.tickLabel || pt.idx === p1Defined.length - 1)
          .map((pt) => {
            const dotColor = isPointBreached(pt.idx) && breachColor ? breachColor : primaryColor;
            return (
              <Circle
                key={`pri-${pt.idx}`}
                cx={pt.x}
                cy={pt.y}
                r={pt.idx === safeIdx ? 6 : 3.2}
                fill={pt.idx === safeIdx ? dotColor : theme.surface}
                stroke={dotColor}
                strokeWidth="2.4"
              />
            );
          })}

        {/* Aligned X-Axis Tick Labels */}
        {p1All.map((pt) =>
          pt.tickLabel ? (
            <SvgText
              key={`lbl-${pt.idx}`}
              x={pt.x}
              y={height - 8}
              textAnchor={
                pt.idx === 0
                  ? 'start'
                  : pt.idx === p1All.length - 1
                    ? 'end'
                    : 'middle'
              }
              fontSize="10"
              fontWeight={pt.idx === safeIdx || pt.tickLabel === 'Today' ? '800' : '600'}
              fill={
                pt.idx === safeIdx
                  ? showTotal
                    ? isPointBreached(pt.idx) && breachColor
                      ? breachColor
                      : primaryColor
                    : dailyStrokeColor
                  : theme.textMuted
              }
            >
              {pt.tickLabel}
            </SvgText>
          ) : null
        )}
      </Svg>

      {/* Native Pressable hit columns overlaid cleanly (avoids SVG responder warnings on React 19 Web) */}
      <View
        pointerEvents="box-none"
        style={[
          StyleSheet.absoluteFillObject,
          {
            flexDirection: 'row',
            paddingLeft: showYAxis ? '10%' : '4.5%',
            paddingRight: '5%',
          },
        ]}
      >
        {p1All.map((pt) => (
          <Pressable
            key={`hit-${pt.idx}`}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedIdx(pt.idx);
            }}
            style={[{ flex: 1 }, webCursor]}
          />
        ))}
      </View>
      </View>

      {hasDaily ? (
        <View style={styles.seriesLegend}>
          {showTotal ? (
            <View style={styles.seriesLegendItem}>
              <View style={[styles.legendLine, { backgroundColor: primaryColor }]} />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                Total (Green ≤ Pace, Red &gt; Pace)
              </Text>
            </View>
          ) : null}
          {showDaily ? (
            <View style={styles.seriesLegendItem}>
              <View style={[styles.legendLine, { backgroundColor: dailyStrokeColor }]} />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>Daily Spend</Text>
            </View>
          ) : null}
          {activeSecondaryKey ? (
            <View style={styles.seriesLegendItem}>
              <View style={[styles.legendDash, { borderColor: secondaryColor }]} />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>
                {activeSecondaryKey === 'dailyPace' ? 'Daily Cap' : 'Target Pace'}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  donutCenter: { position: 'absolute', width: 108, alignItems: 'center' },
  legendCol: { flex: 1, minWidth: 150, gap: 6 },
  legendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  legendDot: { width: 8, height: 8, borderRadius: 99 },
  tooltipBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  seriesLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'center',
    marginTop: 4,
  },
  seriesLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendLine: {
    width: 14,
    height: 3,
    borderRadius: 99,
  },
  legendDash: {
    width: 14,
    height: 0,
    borderTopWidth: 2,
    borderStyle: 'dashed',
  },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, marginTop: 4 },
});
