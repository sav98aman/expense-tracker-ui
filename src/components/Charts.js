import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { CHART_PALETTE, useResponsive, webCursor } from '../theme';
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
  const compact = size <= 110;
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = r + strokeWidth / 2 + 2;
  const svgHeight = cy + strokeWidth / 2 + 2;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);
  const labelFontSize = compact ? Math.max(14, Math.round(size * 0.27)) : 26;
  const subFontSize = compact ? Math.max(7.5, Math.round(size * 0.115)) : 11;
  const overlapMargin = compact ? -Math.round(size * 0.30) : -size * 0.25;

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={svgHeight}>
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
      <View style={{ marginTop: overlapMargin, alignItems: 'center' }}>
        <Text style={{ fontSize: labelFontSize, lineHeight: labelFontSize + 2, fontWeight: '900', color: textColor, fontVariant: ['tabular-nums'] }}>
          {label}
        </Text>
        {subLabel ? (
          <Text style={{ fontSize: subFontSize, fontWeight: '700', color: mutedColor, marginTop: compact ? 1 : 2, letterSpacing: compact ? 0.4 : 0 }}>
            {subLabel}
          </Text>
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
  const { isWide } = useResponsive();
  const nonZero = items.filter((i) => i.value > 0);
  const total = Math.max(1, nonZero.reduce((s, i) => s + i.value, 0));

  const size = isWide ? 156 : 168;
  const strokeWidth = isWide ? 20 : 22;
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
      <View
        style={[
          styles.donutRow,
          !isWide && { flexDirection: 'column', alignItems: 'center', gap: 18 },
        ]}
      >
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size}>
            <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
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

        <View
          style={[
            styles.legendCol,
            !isWide && { width: '100%', flex: 0, gap: 0, borderTopWidth: 1, borderTopColor: theme.border },
          ]}
        >
          {segments.slice(0, 6).map((seg, rowIdx) => {
            const isSel = selectedIdx === seg.idx;
            return (
              <Pressable
                key={seg.label}
                onPress={() => onSelect(seg.idx)}
                style={({ hovered }) => [
                  isWide ? styles.legendPill : styles.legendListRow,
                  isWide
                    ? {
                        backgroundColor: isSel
                          ? `${seg.color}14`
                          : hovered
                            ? theme.surfaceHover
                            : theme.surfaceAlt,
                        borderColor: isSel ? `${seg.color}4D` : 'transparent',
                      }
                    : {
                        backgroundColor: isSel
                          ? `${seg.color}12`
                          : hovered
                            ? theme.surfaceHover
                            : 'transparent',
                        borderTopWidth: rowIdx > 0 ? 1 : 0,
                        borderTopColor: theme.border,
                      },
                  webCursor,
                ]}
              >
                <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                    {seg.label}
                  </Text>
                  {isWide ? (
                    <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textMuted, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                      {formatMoney(seg.value, settings, stealth)}
                    </Text>
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {!isWide ? (
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
                      {formatMoney(seg.value, settings, stealth)}
                    </Text>
                  ) : null}
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: seg.color, minWidth: 34, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                    {seg.pct === 0 && seg.value > 0 ? '<1%' : `${seg.pct}%`}
                  </Text>
                </View>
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
  const [showTooltip, setShowTooltip] = useState(false);
  const [chartMode, setChartMode] = useState('all'); // 'all' | 'total' | 'daily'
  const [containerW, setContainerW] = useState(0);
  React.useEffect(() => {
    setSelectedIdx(fallbackIdx);
    setShowTooltip(false);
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

  const width = containerW > 120 ? containerW : 420;
  const height = 198;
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
  const preferLeftSide = activeX > padLeft + plotW * 0.58;
  const tooltipPosStyle = preferLeftSide
    ? { right: Math.max(padRight + 6, Math.min(width - padLeft - 140, width - activeX + 10)) }
    : { left: Math.max(padLeft + 8, Math.min(width - padRight - 150, activeX + 10)) };

  return (
    <View>
      {showChartModeToggle && hasDaily ? (
        <View style={[styles.modeRow, { backgroundColor: theme.surfaceAlt }]}>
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
                    backgroundColor: active ? theme.primarySoft : 'transparent',
                    borderColor: 'transparent',
                  },
                  webCursor,
                ]}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: active ? '700' : '600',
                    color: active ? (theme.onPrimarySoft || theme.primary) : theme.textMuted,
                  }}
                >
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View
        style={{ position: 'relative', width: '100%' }}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 120 && Math.abs(w - containerW) > 1) {
            setContainerW(w);
          }
        }}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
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

        {showTooltip ? (
          <Line
            x1={activeX}
            y1={padTop}
            x2={activeX}
            y2={padTop + plotH}
            stroke={theme.textSubtle}
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        ) : null}

        {/* Visible Key Dots */}
        {p2Defined
          .filter((pt) => (showTooltip && pt.idx === safeIdx) || !denseSeries || pt.tickLabel)
          .map((pt) =>
            !showTotal || p1All[pt.idx]?.y === null ? (
              <Circle
                key={`sec-${pt.idx}`}
                cx={pt.x}
                cy={pt.y}
                r={showTooltip && pt.idx === safeIdx ? 4.5 : 2.8}
                fill={showTooltip && pt.idx === safeIdx ? secondaryColor : theme.surface}
                stroke={secondaryColor}
                strokeWidth="2"
              />
            ) : null
          )}

        {pDailyDefined
          .filter((pt) => (showTooltip && pt.idx === safeIdx) || (!denseSeries && pt.val > 0))
          .map((pt) => (
            <Circle
              key={`daily-${pt.idx}`}
              cx={pt.x}
              cy={pt.y}
              r={showTooltip && pt.idx === safeIdx ? 5 : 3}
              fill={showTooltip && pt.idx === safeIdx ? dailyStrokeColor : theme.surface}
              stroke={dailyStrokeColor}
              strokeWidth="2"
            />
          ))}

        {p1Defined
          .filter((pt) => (showTooltip && pt.idx === safeIdx) || !denseSeries || pt.tickLabel || pt.idx === p1Defined.length - 1)
          .map((pt) => {
            const dotColor = isPointBreached(pt.idx) && breachColor ? breachColor : primaryColor;
            const isActiveDot = showTooltip && pt.idx === safeIdx;
            return (
              <Circle
                key={`pri-${pt.idx}`}
                cx={pt.x}
                cy={pt.y}
                r={isActiveDot ? 6 : 3.2}
                fill={isActiveDot ? dotColor : theme.surface}
                stroke={dotColor}
                strokeWidth="2.4"
              />
            );
          })}

        {/* Aligned X-Axis Tick Labels (collision-free on compact viewports) */}
        {(() => {
          const minGapPx = 38;
          const lastX = p1All.length ? p1All[p1All.length - 1].x : 0;
          let prevShownX = -999;
          return p1All.map((pt) => {
            if (!pt.tickLabel) return null;
            const isFirst = pt.idx === 0;
            const isLast = pt.idx === p1All.length - 1;
            if (!isFirst && !isLast) {
              if (pt.x - prevShownX < minGapPx || lastX - pt.x < 44) {
                return null;
              }
            }
            prevShownX = pt.x;
            return (
              <SvgText
                key={`lbl-${pt.idx}`}
                x={pt.x}
                y={height - 8}
                textAnchor={isFirst ? 'start' : isLast ? 'end' : 'middle'}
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
            );
          });
        })()}
      </Svg>

      {/* Native Pressable hit columns overlaid cleanly (avoids SVG responder warnings on React 19 Web) */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: padLeft,
          right: padRight,
          flexDirection: 'row',
        }}
      >
        {p1All.map((pt) => (
          <Pressable
            key={`hit-${pt.idx}`}
            onHoverIn={() => {
              setSelectedIdx(pt.idx);
              setShowTooltip(true);
            }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              if (showTooltip && safeIdx === pt.idx) {
                setShowTooltip(false);
              } else {
                setSelectedIdx(pt.idx);
                setShowTooltip(true);
              }
            }}
            style={[{ flex: 1 }, webCursor]}
          />
        ))}
      </View>

      {showTooltip ? (
        <View
          pointerEvents="none"
          style={[
            styles.floatingTooltip,
            tooltipPosStyle,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong || theme.border,
            },
            theme.shadowStrong || theme.shadow,
          ]}
        >
          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text, marginBottom: 3 }}>
            {activeItem.tooltipLabel || activeItem.monthKey || activeItem.label}
          </Text>
          {showTotal ? (
            <View style={styles.floatingRow}>
              <View
                style={[
                  styles.floatingDot,
                  {
                    backgroundColor:
                      hasActiveActual && isPointBreached(safeIdx) ? breachColor : primaryColor,
                  },
                ]}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '700',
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
            <View style={styles.floatingRow}>
              <View style={[styles.floatingDot, { backgroundColor: dailyStrokeColor }]} />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: dailyStrokeColor, fontVariant: ['tabular-nums'] }}>
                {dailyLabel || 'Daily'}: {hasActiveDaily ? formatMoney(activeDaily, settings, stealth) : '—'}
              </Text>
            </View>
          ) : null}
          {activeSecondaryKey && activeItem[activeSecondaryKey] != null ? (
            <View style={styles.floatingRow}>
              <View style={[styles.floatingDot, { backgroundColor: secondaryColor }]} />
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: secondaryColor, fontVariant: ['tabular-nums'] }}>
                {activeSecondaryKey === 'dailyPace'
                  ? 'Daily Cap'
                  : secondaryLabel || (activeSecondaryKey === 'invested' ? 'Inv' : 'Pace')}
                : {formatMoney(activeItem[activeSecondaryKey], settings, stealth)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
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
  legendDot: { width: 10, height: 10, borderRadius: 99 },
  legendListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 4,
  },
  floatingTooltip: {
    position: 'absolute',
    top: 6,
    zIndex: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 118,
    maxWidth: 185,
  },
  floatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  floatingDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 8,
    padding: 4,
    borderRadius: 999,
  },
  modePill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 0,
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
  monthBarWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    height: 152,
    paddingTop: 12,
    paddingBottom: 4,
  },
  monthCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    borderRadius: 10,
    paddingHorizontal: 3,
    paddingBottom: 2,
  },
  monthBarsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
    height: 118,
    width: '100%',
  },
});

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortMonthName(mk) {
  const parts = String(mk || '').split('-');
  const m = Number(parts[1]);
  if (!m || m < 1 || m > 12) return String(mk || '');
  return MONTH_SHORT[m - 1];
}

/**
 * Modern 6-Month Grouped Bar Chart (Spent vs Invested) with hover-only floating tooltip.
 */
export function MonthComparisonChart({
  data = [],
  theme,
  settings,
  stealth,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  if (!data.length) return null;

  const sym = getCurrencySymbol(settings?.Currency).trim();
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [Number(d.spent || 0), Number(d.invested || 0)])
  );
  const formatShort = (v) => {
    if (stealth) return '••';
    const r = Math.round(v);
    if (r >= 100000) return `${sym}${(r / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (r >= 1000) return `${sym}${(r / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return `${sym}${r}`;
  };

  const activeItem = hoveredIdx !== null ? data[hoveredIdx] : null;
  const activeLeftPct =
    hoveredIdx !== null
      ? Math.max(4, Math.min(54, ((hoveredIdx + 0.5) / data.length) * 100 - 14))
      : 10;

  return (
    <View onMouseLeave={() => setHoveredIdx(null)}>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', position: 'relative' }}>
        {/* Y-Axis */}
        <View style={{ width: 44, justifyContent: 'space-between', paddingTop: 8, paddingBottom: 24 }}>
          {[maxVal, maxVal / 2, 0].map((v, i) => (
            <Text
              key={`my-${i}`}
              style={{ fontSize: 9.5, fontWeight: '700', color: theme.textSubtle, fontVariant: ['tabular-nums'] }}
            >
              {formatShort(v)}
            </Text>
          ))}
        </View>

        {/* Plot */}
        <View style={{ flex: 1, position: 'relative' }}>
          {/* Gridlines */}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFillObject,
              { justifyContent: 'space-between', paddingTop: 12, paddingBottom: 24 },
            ]}
          >
            {[0, 1, 2].map((g) => (
              <View
                key={`mg-${g}`}
                style={{
                  borderTopWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: theme.border,
                }}
              />
            ))}
          </View>

          <View style={styles.monthBarWrap}>
            {data.map((item, idx) => {
              const spent = Number(item.spent || 0);
              const invested = Number(item.invested || 0);
              const spentPct = spent > 0 ? Math.max(8, Math.round((spent / maxVal) * 100)) : 3;
              const invPct = invested > 0 ? Math.max(8, Math.round((invested / maxVal) * 100)) : 3;
              const isActive = hoveredIdx === idx;
              const isLast = idx === data.length - 1;
              return (
                <Pressable
                  key={item.monthKey || idx}
                  onHoverIn={() => setHoveredIdx(idx)}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setHoveredIdx((prev) => (prev === idx ? null : idx));
                  }}
                  style={[
                    styles.monthCol,
                    isActive && { backgroundColor: theme.surfaceAlt },
                    webCursor,
                  ]}
                >
                  <View style={styles.monthBarsPair}>
                    <View
                      style={{
                        width: 11,
                        height: `${spentPct}%`,
                        borderRadius: 6,
                        backgroundColor: spent > 0 ? theme.rose : theme.borderStrong,
                        opacity: isActive || spent > 0 ? 1 : 0.45,
                      }}
                    />
                    <View
                      style={{
                        width: 11,
                        height: `${invPct}%`,
                        borderRadius: 6,
                        backgroundColor: invested > 0 ? theme.emerald : theme.borderStrong,
                        opacity: isActive || invested > 0 ? 1 : 0.45,
                      }}
                    />
                  </View>
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: isActive || isLast ? '800' : '600',
                      color: isActive ? theme.primary : isLast ? theme.text : theme.textMuted,
                      marginTop: 6,
                    }}
                  >
                    {shortMonthName(item.monthKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeItem ? (
            <View
              pointerEvents="none"
              style={[
                styles.floatingTooltip,
                {
                  left: `${activeLeftPct}%`,
                  top: 4,
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong || theme.border,
                },
                theme.shadowStrong || theme.shadow,
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text, marginBottom: 3 }}>
                {activeItem.monthKey}
              </Text>
              <View style={styles.floatingRow}>
                <View style={[styles.floatingDot, { backgroundColor: theme.rose }]} />
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.rose, fontVariant: ['tabular-nums'] }}>
                  Spent: {formatMoney(activeItem.spent, settings, stealth)}
                </Text>
              </View>
              <View style={styles.floatingRow}>
                <View style={[styles.floatingDot, { backgroundColor: theme.emerald }]} />
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.emerald, fontVariant: ['tabular-nums'] }}>
                  Invested: {formatMoney(activeItem.invested, settings, stealth)}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.seriesLegend}>
        <View style={styles.seriesLegendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.rose }]} />
          <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>Monthly Spend</Text>
        </View>
        <View style={styles.seriesLegendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.emerald }]} />
          <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.textMuted }}>Invested</Text>
        </View>
      </View>
    </View>
  );
}
