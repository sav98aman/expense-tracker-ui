import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AreaTrendChart, DonutChart, SemiGauge } from '../components/Charts';
import { api } from '../services/api';
import { CHART_PALETTE } from '../theme';
import { buildRichAnalytics } from '../utils/analytics';
import { formatMoney } from '../utils/format';

const LEVELS = [
  { key: 'beginner', label: 'Overview', icon: 'pie-chart-outline' },
  { key: 'intermediate', label: 'Week & Month', icon: 'calendar-outline' },
  { key: 'advanced', label: 'Pro AI', icon: 'flash-outline' },
];

export function InsightsScreen({ theme, monthKey, settings, stealth, fullData }) {
  const [level, setLevel] = useState('intermediate');
  const [serverInsights, setServerInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cutPct, setCutPct] = useState(20);
  const [simYears, setSimYears] = useState(5);
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedWeek, setSelectedWeek] = useState(null);

  useEffect(() => {
    if (!fullData) return;
    let active = true;
    setLoading(true);
    api
      .analytics(monthKey)
      .then((res) => {
        if (active) setServerInsights(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [monthKey, fullData]);

  const analytics = useMemo(() => {
    const base = buildRichAnalytics(fullData);
    if (serverInsights) {
      return {
        ...base,
        projectedMonthSpend: serverInsights.projectedMonthSpend ?? base.projectedMonthSpend,
        microLeakTotal: serverInsights.microLeakTotal ?? base.microLeakTotal,
        paydayBurnPct: serverInsights.paydayBurnPct ?? base.paydayBurnPct,
        moodTotals: serverInsights.moodTotals ?? base.moodTotals,
        momComparison: serverInsights.momComparison ?? base.momComparison,
        topMerchants: serverInsights.topMerchants ?? base.topMerchants,
        subCategoryBreakdown: serverInsights.subCategoryBreakdown ?? base.subCategoryBreakdown,
        sixMonthTrend: serverInsights.sixMonthTrend?.length ? serverInsights.sixMonthTrend : base.sixMonthTrend,
      };
    }
    return base;
  }, [fullData, serverInsights]);

  const [mYear, mNum] = monthKey.split('-').map(Number);
  const daysInMonth = mYear && mNum ? new Date(mYear, mNum, 0).getDate() : 30;

  if (loading && !analytics) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.emerald} />
      </View>
    );
  }

  const { summary } = fullData;
  const donutItems = analytics.momComparison
    .filter((c) => c.current > 0)
    .map((c, idx) => ({
      label: c.category,
      value: c.current,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));

  const topCat = analytics.momComparison.find((c) => c.current > 0) || { category: 'Food & Dining', current: 5000 };
  const monthlySaved = Math.round((topCat.current * cutPct) / 100);
  const r = 0.12 / 12;
  const compoundedWealth = Math.round(monthlySaved * ((Math.pow(1 + r, simYears * 12) - 1) / r) * (1 + r));
  const moodSum = Math.max(1, analytics.moodTotals.Essential + analytics.moodTotals.Joy + analytics.moodTotals.Regret);
  const maxHeat = Math.max(1, ...Array.from(analytics.dailyMap.values()));
  const totalModeAmt = Math.max(1, analytics.paymentModes.reduce((s, m) => s + m.amount, 0));

  // Default selected day on heatmap: latest active day or Day 1
  const activeDayList = Array.from(analytics.dailyMap.keys()).sort((a, b) => b - a);
  const activeDay = selectedDay || activeDayList[0] || 1;
  const activeDaySpent = analytics.dailyMap.get(activeDay) || 0;
  const activeDayInv = analytics.dailyInvMap.get(activeDay) || 0;
  const activeDayTxs = analytics.dailyTxMap.get(activeDay) || [];
  const activeRatio = activeDaySpent / maxHeat;
  const dayStatus =
    activeDaySpent === 0
      ? { label: 'Zero Spend', color: theme.emerald, bg: theme.emeraldSoft }
      : activeRatio > 0.5
        ? { label: 'High Spend Day', color: theme.rose, bg: theme.roseSoft }
        : activeRatio > 0.2
          ? { label: 'Moderate Day', color: theme.amber, bg: theme.amberSoft }
          : { label: 'Low Spend Day', color: theme.emerald, bg: theme.emeraldSoft };

  const activeWeek =
    analytics.weeklyBreakdown.find((w) => w.key === selectedWeek) ||
    analytics.weeklyBreakdown[analytics.weeklyBreakdown.length - 1];
  const maxWeekVal = Math.max(1, ...analytics.weeklyBreakdown.map((w) => w.spent + w.invested));

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: theme.text }]}>Analytics Studio</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted }}>Month-wise, Week-wise &amp; Daily Heatmap</Text>
        </View>
        <View style={[styles.scoreBadge, { backgroundColor: theme.emeraldSoft }]}>
          <Ionicons name="shield-checkmark" size={14} color={theme.emerald} />
          <Text style={[styles.scoreText, { color: theme.emerald }]}>{analytics.healthScore}/100</Text>
        </View>
      </View>

      {/* Segmented Studio Level Switcher */}
      <View style={[styles.segmentBar, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
        {LEVELS.map((lv) => {
          const active = level === lv.key;
          return (
            <Pressable
              key={lv.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setLevel(lv.key);
              }}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: theme.surface },
                active && theme.shadow,
              ]}
            >
              <Ionicons name={lv.icon} size={14} color={active ? theme.primary : theme.textMuted} />
              <Text style={[styles.segmentText, { color: active ? theme.text : theme.textMuted }]}>{lv.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* ==================== OVERVIEW (BEGINNER) ==================== */}
      {level === 'beginner' && (
        <>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Category Spend Breakdown</Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted }}>Tap slice or pill</Text>
            </View>
            <DonutChart items={donutItems} settings={settings} stealth={stealth} theme={theme} />
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <View style={styles.heroGaugeRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.kicker, { color: theme.emerald }]}>FINANCIAL HEALTH</Text>
                <Text style={[styles.heroSub, { color: theme.text }]}>
                  {analytics.healthScore >= 75
                    ? 'Strong savings & SIP discipline'
                    : analytics.healthScore >= 50
                      ? 'Balanced — trim variable leaks'
                      : 'High spend ratio — tighten budget'}
                </Text>
                <View style={[styles.insetMini, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>SURPLUS LEFT</Text>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: theme.emerald, marginTop: 2 }}>
                    {formatMoney(summary.left, settings, stealth)}
                  </Text>
                </View>
              </View>
              <SemiGauge
                value={analytics.healthScore}
                max={100}
                size={112}
                strokeWidth={10}
                color={theme.primary}
                trackColor={theme.surfaceAlt}
                label={`${analytics.healthScore}`}
                subLabel="SCORE"
                textColor={theme.text}
                mutedColor={theme.textMuted}
              />
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Payment Channels</Text>
            {analytics.paymentModes.map((pm) => {
              const pct = Math.round((pm.amount / totalModeAmt) * 100);
              return (
                <View key={pm.mode} style={{ marginTop: 10 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.itemName, { color: theme.text }]}>
                      {pm.mode} <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({pm.count})</Text>
                    </Text>
                    <Text style={[styles.itemVal, { color: theme.text }]}>
                      {formatMoney(pm.amount, settings, stealth)} • {pct}%
                    </Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                    <View style={[styles.fill, { width: `${pct}%`, backgroundColor: theme.primary }]} />
                  </View>
                </View>
              );
            })}
          </View>

          {(analytics.topMerchants?.length > 0 || analytics.subCategoryBreakdown?.length > 0) ? (
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Where &amp; Why Breakdown</Text>
              {analytics.topMerchants?.length > 0 ? (
                <>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, marginTop: 4 }}>TOP PLACES (WHERE)</Text>
                  {analytics.topMerchants.map((m) => (
                    <View key={m.merchant} style={[styles.rowBetween, { marginTop: 8 }]}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                        {m.merchant} <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({m.count})</Text>
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.primary }}>
                        {formatMoney(m.amount, settings, stealth)}
                      </Text>
                    </View>
                  ))}
                </>
              ) : null}
              {analytics.subCategoryBreakdown?.length > 0 ? (
                <>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted, marginTop: 12 }}>SUB-CATEGORIES (WHY)</Text>
                  {analytics.subCategoryBreakdown.map((sc) => (
                    <View key={`${sc.category}-${sc.subCategory}`} style={[styles.rowBetween, { marginTop: 8 }]}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                        {sc.category} › {sc.subCategory} <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({sc.count})</Text>
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.emerald }}>
                        {formatMoney(sc.amount, settings, stealth)}
                      </Text>
                    </View>
                  ))}
                </>
              ) : null}
            </View>
          ) : null}
        </>
      )}

      {/* ==================== WEEK & MONTH + EXPENSE HEATMAP ==================== */}
      {level === 'intermediate' && (
        <>
          {/* Interactive Daily Expense Heatmap with Top Day Header Callout */}
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Daily Expense Heatmap</Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>Green = Low • Red = High</Text>
            </View>

            {/* Head Banner showing selected date's exact expense & items */}
            <View style={[styles.dayHeadBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted }}>
                    {monthKey}-{String(activeDay).padStart(2, '0')}
                  </Text>
                  <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, marginTop: 2, fontVariant: ['tabular-nums'] }}>
                    Spent {formatMoney(activeDaySpent, settings, stealth)}
                  </Text>
                  {activeDayInv > 0 ? (
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.indigo, marginTop: 2 }}>
                      Invested {formatMoney(activeDayInv, settings, stealth)}
                    </Text>
                  ) : null}
                </View>
                <View style={[styles.dayStatusPill, { backgroundColor: dayStatus.bg, borderColor: `${dayStatus.color}40` }]}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: dayStatus.color }}>{dayStatus.label}</Text>
                </View>
              </View>

              {activeDayTxs.length > 0 ? (
                <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.border, gap: 4 }}>
                  {activeDayTxs.map((tx) => (
                    <View key={tx.id} style={styles.rowBetween}>
                      <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
                        {tx.category} • {tx.description || tx.paymentMode}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: tx.type === 'Investment' ? theme.indigo : theme.text }}>
                        {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 6 }}>No expenses on Day {activeDay}.</Text>
              )}
            </View>

            {/* Tap any date 1..daysInMonth */}
            <View style={styles.heatGrid}>
              {Array.from({ length: daysInMonth }, (_, idx) => {
                const day = idx + 1;
                const amt = analytics.dailyMap.get(day) || 0;
                const intensity = amt === 0 ? 0 : amt / maxHeat;
                const bg =
                  intensity === 0
                    ? theme.emeraldSoft
                    : intensity > 0.5
                      ? theme.rose
                      : intensity > 0.2
                        ? theme.amber
                        : theme.emerald;
                const isSel = activeDay === day;
                return (
                  <Pressable
                    key={day}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedDay(day);
                    }}
                    style={[
                      styles.heatCell,
                      {
                        backgroundColor: bg,
                        borderWidth: isSel ? 2.5 : 1,
                        borderColor: isSel ? theme.text : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.heatDay, { color: intensity === 0 ? theme.emerald : '#fff' }]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Week-wise Analysis */}
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Week-Wise Analysis</Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>Tap W1–W4</Text>
            </View>

            <View style={styles.weekBarRow}>
              {analytics.weeklyBreakdown.map((w) => {
                const isSel = activeWeek?.key === w.key;
                const pct = Math.round(((w.spent + w.invested) / maxWeekVal) * 100);
                return (
                  <Pressable
                    key={w.key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedWeek(w.key);
                    }}
                    style={[
                      styles.weekCol,
                      {
                        backgroundColor: isSel ? theme.primarySoft : theme.surfaceAlt,
                        borderColor: isSel ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.weekTrack}>
                      <View
                        style={{
                          width: '100%',
                          height: `${Math.max(8, pct)}%`,
                          backgroundColor: w.spent > 10000 ? theme.rose : theme.primary,
                          borderRadius: 6,
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: isSel ? theme.primary : theme.text, marginTop: 6 }}>
                      {w.key}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={[styles.insetMini, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, width: '100%', marginTop: 10 }]}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>{activeWeek.label}</Text>
              <View style={[styles.rowBetween, { width: '100%', marginTop: 4 }]}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.rose }}>
                  Spent {formatMoney(activeWeek.spent, settings, stealth)}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.indigo }}>
                  Invested {formatMoney(activeWeek.invested, settings, stealth)}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                  {activeWeek.count} tx
                </Text>
              </View>
            </View>
          </View>

          {/* Month-wise 6-Month Trend */}
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Month-Wise Trend (6 Months)</Text>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>Tap points</Text>
            </View>
            <AreaTrendChart
              data={analytics.sixMonthTrend}
              primaryKey="spent"
              secondaryKey="invested"
              primaryColor={theme.rose}
              secondaryColor={theme.primary}
              theme={theme}
              settings={settings}
              stealth={stealth}
            />
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>50 / 30 / 20 Allocation</Text>
            <View style={styles.stackedTrack}>
              <View style={{ flex: Math.max(1, analytics.needsPct), backgroundColor: theme.indigo }} />
              <View style={{ flex: Math.max(1, analytics.wantsPct), backgroundColor: theme.amber }} />
              <View style={{ flex: Math.max(1, analytics.wealthPct), backgroundColor: theme.emerald }} />
            </View>
            <View style={styles.rowBetween}>
              <Text style={[styles.itemSub, { color: theme.indigo }]}>Needs {analytics.needsPct}%</Text>
              <Text style={[styles.itemSub, { color: theme.amber }]}>Wants {analytics.wantsPct}%</Text>
              <Text style={[styles.itemSub, { color: theme.emerald }]}>Wealth {analytics.wealthPct}%</Text>
            </View>
          </View>
        </>
      )}

      {/* ==================== PRO AI (ADVANCED) ==================== */}
      {level === 'advanced' && (
        <>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <Text style={[styles.kicker, { color: theme.primary }]}>MONTH-END FORECAST</Text>
            <Text style={[styles.bigNum, { color: theme.text, fontSize: 30, marginTop: 4 }]}>
              {formatMoney(analytics.projectedMonthSpend, settings, stealth)}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 4 }}>
              {analytics.projectedMonthSpend <= analytics.totalExpenseBudget
                ? `Safe: under ${formatMoney(analytics.totalExpenseBudget, settings, stealth)} budget target.`
                : `Warning: projected +${formatMoney(analytics.projectedMonthSpend - analytics.totalExpenseBudget, settings, stealth)} above budget.`}
            </Text>
          </View>

          <View style={styles.twoCol}>
            <View style={[styles.halfCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
              <Text style={[styles.itemSub, { color: theme.textMuted }]}>Payday Spike (D1–7)</Text>
              <Text style={[styles.bigNum, { color: theme.indigo }]}>{analytics.paydayBurnPct}%</Text>
            </View>
            <View style={[styles.halfCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
              <Text style={[styles.itemSub, { color: theme.textMuted }]}>Micro-Leaks (&lt;500)</Text>
              <Text style={[styles.bigNum, { color: theme.rose }]}>
                {formatMoney(analytics.microLeakTotal, settings, stealth)}
              </Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Happiness ROI (Worth It?)</Text>
            {[
              { label: 'Essential', val: analytics.moodTotals.Essential, color: theme.indigo },
              { label: 'Joy', val: analytics.moodTotals.Joy, color: theme.emerald },
              { label: 'Impulse / Regret', val: analytics.moodTotals.Regret, color: theme.rose },
            ].map((m) => (
              <View key={m.label} style={{ marginTop: 10 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.itemName, { color: theme.text }]}>{m.label}</Text>
                  <Text style={[styles.itemVal, { color: theme.text }]}>{formatMoney(m.val, settings, stealth)}</Text>
                </View>
                <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                  <View style={[styles.fill, { width: `${Math.round((m.val / moodSum) * 100)}%`, backgroundColor: m.color }]} />
                </View>
              </View>
            ))}
          </View>

          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Goal-Tradeoff XIRR Simulator</Text>
            <Text style={[styles.itemSub, { color: theme.textMuted, lineHeight: 19 }]}>
              Cut <Text style={{ fontWeight: '800', color: theme.text }}>{topCat.category}</Text> by {cutPct}% → invest{' '}
              <Text style={{ fontWeight: '800', color: theme.emerald }}>{formatMoney(monthlySaved, settings, stealth)}/mo</Text> at 12% XIRR:
            </Text>

            <View style={styles.simBtns}>
              {[10, 20, 30].map((pct) => (
                <Pressable
                  key={pct}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setCutPct(pct);
                  }}
                  style={[styles.simPill, { backgroundColor: cutPct === pct ? theme.primary : theme.surfaceAlt }]}
                >
                  <Text style={{ color: cutPct === pct ? '#fff' : theme.text, fontWeight: '800', fontSize: 12 }}>
                    -{pct}%
                  </Text>
                </Pressable>
              ))}
              {[3, 5, 10].map((yr) => (
                <Pressable
                  key={yr}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setSimYears(yr);
                  }}
                  style={[styles.simPill, { backgroundColor: simYears === yr ? theme.emerald : theme.surfaceAlt }]}
                >
                  <Text style={{ color: simYears === yr ? '#fff' : theme.text, fontWeight: '800', fontSize: 12 }}>
                    {yr}Y
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={[styles.simResult, { backgroundColor: theme.emeraldSoft }]}>
              <Text style={[styles.itemName, { color: theme.emerald }]}>{simYears}-Year Projected Wealth</Text>
              <Text style={[styles.bigNum, { color: theme.emerald }]}>
                {formatMoney(compoundedWealth, settings, stealth)}
              </Text>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14, paddingTop: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  scoreBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  scoreText: { fontSize: 12, fontWeight: '800' },
  segmentBar: { flexDirection: 'row', padding: 4, borderRadius: 14, borderWidth: 1, marginBottom: 14 },
  segmentBtn: { flex: 1, flexDirection: 'row', gap: 5, paddingVertical: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 12, fontWeight: '700' },
  card: { borderRadius: 16, padding: 15, borderWidth: 1, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  heroGaugeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  heroSub: { fontSize: 15, fontWeight: '800', marginTop: 4, lineHeight: 21 },
  insetMini: { marginTop: 10, padding: 10, borderRadius: 10, borderWidth: 1, alignSelf: 'flex-start' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 7, borderRadius: 99, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 99 },
  itemName: { fontSize: 13, fontWeight: '700' },
  itemVal: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  itemSub: { fontSize: 12, fontWeight: '600' },
  dayHeadBox: { borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 12 },
  dayStatusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1 },
  heatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heatCell: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  heatDay: { fontSize: 11, fontWeight: '800' },
  weekBarRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  weekCol: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 8, alignItems: 'center' },
  weekTrack: { width: 18, height: 64, justifyContent: 'flex-end', overflow: 'hidden' },
  stackedTrack: { height: 12, borderRadius: 99, flexDirection: 'row', overflow: 'hidden', gap: 2, marginVertical: 10 },
  twoCol: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  halfCard: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1 },
  bigNum: { fontSize: 21, fontWeight: '900', marginTop: 4, fontVariant: ['tabular-nums'] },
  simBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  simPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99 },
  simResult: { padding: 14, borderRadius: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
