import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { DonutChart, MonthComparisonChart, SemiGauge } from '../components/Charts';
import { ReportAnalyticsView } from '../components/ReportAnalyticsView';
import { ReportExportModal } from '../components/ReportExportModal';
import { api } from '../services/api';
import { CHART_PALETTE, RADII, useResponsive, webCursor } from '../theme';
import { buildRichAnalytics } from '../utils/analytics';
import { formatMoney, todayIsoDate } from '../utils/format';
import { checkRouteAccess } from '../utils/planAccess';
import { AppButton, Badge, Card, EmptyState, SectionHeader, SegmentedControl, StatTile } from '../components/ui/AppPrimitives';

const LEVELS = [
  { key: 'beginner', label: 'Overview', icon: 'pie-chart-outline' },
  { key: 'intermediate', label: 'Week & Mo', icon: 'calendar-outline' },
  { key: 'advanced', label: 'Pro AI', icon: 'flash-outline' },
  { key: 'report', label: 'Report', icon: 'document-text-outline' },
];

export function InsightsScreen({ theme, monthKey, settings, stealth, fullData, onOpenMembership }) {
  const [level, setLevel] = useState('intermediate');
  const [serverInsights, setServerInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cutPct, setCutPct] = useState(20);
  const [simYears, setSimYears] = useState(5);
  const [simCategory, setSimCategory] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedWeek, setSelectedWeek] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);

  const { isDesktop, isWide, padX, gridGap } = useResponsive();

  useEffect(() => {
    setSelectedDay(null);
    setSelectedWeek(null);
    setSimCategory(null);
  }, [monthKey]);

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
    if (!serverInsights) {
      return {
        ...base,
        microLeakThreshold: 500,
        defaultActiveDay: null,
        defaultActiveWeek: null,
      };
    }

    const dailyMap = new Map(base.dailyMap);
    const dailyInvMap = new Map(base.dailyInvMap);
    if (Array.isArray(serverInsights.dailyHeatmap) && serverInsights.dailyHeatmap.length > 0) {
      dailyMap.clear();
      dailyInvMap.clear();
      for (const cell of serverInsights.dailyHeatmap) {
        const d = Number(cell.day);
        if (Number(cell.spent) > 0) dailyMap.set(d, Number(cell.spent));
        if (Number(cell.invested) > 0) dailyInvMap.set(d, Number(cell.invested));
      }
    }

    const alloc = serverInsights.allocation503020 || {};
    // Ensure 6 continuous months ending at monthKey even if backend returned sparse rollup months
    const rawTrend = Array.isArray(serverInsights.sixMonthTrend) && serverInsights.sixMonthTrend.length
      ? serverInsights.sixMonthTrend
      : base.sixMonthTrend;
    const trendLookup = new Map(rawTrend.map((r) => [r.monthKey, r]));
    const normalizedTrend = base.sixMonthTrend.map((slot) => trendLookup.get(slot.monthKey) || slot);

    return {
      ...base,
      healthScore: serverInsights.healthScore ?? base.healthScore,
      healthBreakdown: serverInsights.healthBreakdown ?? base.healthBreakdown,
      totalExpenseBudget: serverInsights.totalExpenseBudget ?? base.totalExpenseBudget,
      microLeakThreshold: Number(serverInsights.microLeakThreshold || 500),
      microLeakCount: serverInsights.microLeakCount ?? base.microLeakCount,
      avgDailySpend: serverInsights.avgDailySpend ?? base.avgDailySpend,
      recommendedDailyCap: serverInsights.recommendedDailyCap ?? base.recommendedDailyCap,
      weekdayAvg: serverInsights.weekdayAvg ?? base.weekdayAvg,
      weekendAvg: serverInsights.weekendAvg ?? base.weekendAvg,
      needs: alloc.needs ?? base.needs,
      wants: alloc.wants ?? base.wants,
      wealth: alloc.wealth ?? base.wealth,
      needsPct: alloc.needsPct ?? base.needsPct,
      wantsPct: alloc.wantsPct ?? base.wantsPct,
      wealthPct: alloc.wealthPct ?? base.wealthPct,
      paymentModes: Array.isArray(serverInsights.paymentModes) ? serverInsights.paymentModes : base.paymentModes,
      dailyMap,
      dailyInvMap,
      defaultActiveDay: serverInsights.defaultActiveDay ?? null,
      weeklyBreakdown: Array.isArray(serverInsights.weeklyBreakdown) && serverInsights.weeklyBreakdown.length
        ? serverInsights.weeklyBreakdown
        : base.weeklyBreakdown,
      defaultActiveWeek: serverInsights.defaultActiveWeek ?? null,
      projectedMonthSpend: serverInsights.projectedMonthSpend ?? base.projectedMonthSpend,
      microLeakTotal: serverInsights.microLeakTotal ?? base.microLeakTotal,
      paydayBurnPct: serverInsights.paydayBurnPct ?? base.paydayBurnPct,
      moodTotals: serverInsights.moodTotals ?? base.moodTotals,
      momComparison: serverInsights.momComparison ?? base.momComparison,
      paretoTop: Array.isArray(serverInsights.paretoTop) && serverInsights.paretoTop.length
        ? serverInsights.paretoTop
        : base.paretoTop,
      ticketDistribution: Array.isArray(serverInsights.ticketDistribution) && serverInsights.ticketDistribution.length
        ? serverInsights.ticketDistribution
        : base.ticketDistribution,
      dayOfWeekSpend: Array.isArray(serverInsights.dayOfWeekSpend) && serverInsights.dayOfWeekSpend.length
        ? serverInsights.dayOfWeekSpend
        : base.dayOfWeekSpend,
      aiFindings: Array.isArray(serverInsights.aiFindings) ? serverInsights.aiFindings : base.aiFindings,
      topMerchants: serverInsights.topMerchants ?? base.topMerchants,
      subCategoryBreakdown: serverInsights.subCategoryBreakdown ?? base.subCategoryBreakdown,
      sixMonthTrend: normalizedTrend,
    };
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

  const summary = serverInsights?.summary || fullData.summary;
  const donutItems = analytics.momComparison
    .filter((c) => c.current > 0)
    .map((c, idx) => ({
      label: c.category,
      value: c.current,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));

  const topSpendCats = analytics.momComparison.filter((c) => c.current > 0).slice(0, 3);
  const topCat = topSpendCats.find((c) => c.category === simCategory) || topSpendCats[0] || null;
  const monthlySaved = topCat ? Math.round((topCat.current * cutPct) / 100) : 0;
  const r = 0.12 / 12;
  const totalMonthsSim = simYears * 12;
  const compoundedWealth = Math.round(monthlySaved * ((Math.pow(1 + r, totalMonthsSim) - 1) / r) * (1 + r));
  const simPrincipal = monthlySaved * totalMonthsSim;
  const simGain = Math.max(0, compoundedWealth - simPrincipal);
  const moodTaggedSum =
    Number(analytics.moodTotals.Essential || 0) +
    Number(analytics.moodTotals.Joy || 0) +
    Number(analytics.moodTotals.Regret || 0);
  const moodUntagged = Number(analytics.moodTotals.None || 0);
  const moodSum = Math.max(1, moodTaggedSum + moodUntagged);
  const maxDowAmt = Math.max(1, ...(analytics.dayOfWeekSpend || []).map((d) => Number(d.amount || 0)));
  const maxHeat = Math.max(1, ...Array.from(analytics.dailyMap.values()));
  const totalModeAmt = Math.max(1, analytics.paymentModes.reduce((s, m) => s + m.amount, 0));

  const todayIso = todayIsoDate();
  const todayDayInMonth = todayIso.slice(0, 7) === monthKey ? Number(todayIso.slice(8, 10)) : null;
  const activeDayList = Array.from(analytics.dailyMap.keys()).sort((a, b) => b - a);
  const activeDay = selectedDay ?? todayDayInMonth ?? analytics.defaultActiveDay ?? activeDayList[0] ?? 1;
  const activeDaySpent = analytics.dailyMap.get(activeDay) || 0;
  const activeDayInv = analytics.dailyInvMap.get(activeDay) || 0;
  const activeDayTxs = analytics.dailyTxMap.get(activeDay) || [];
  const activeRatio = activeDaySpent / maxHeat;
  const dayStatus =
    activeDaySpent === 0
      ? { label: 'Zero Spend', tone: 'success' }
      : activeRatio > 0.5
        ? { label: 'High Spend Day', tone: 'danger' }
        : activeRatio > 0.2
          ? { label: 'Moderate Day', tone: 'warning' }
          : { label: 'Low Spend Day', tone: 'success' };

  const activeWeek =
    analytics.weeklyBreakdown.find((w) => w.key === selectedWeek) ||
    analytics.weeklyBreakdown.find((w) => w.key === analytics.defaultActiveWeek) ||
    analytics.weeklyBreakdown[0];
  const maxWeekVal = Math.max(1, ...analytics.weeklyBreakdown.map((w) => Number(w.spent || 0) + Number(w.invested || 0)));
  const allocTotal = Math.max(1, Number(analytics.needs || 0) + Number(analytics.wants || 0) + Number(analytics.wealth || 0));

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingHorizontal: padX, paddingTop: isWide ? 20 : 12, paddingBottom: isWide ? 40 : 104 }}
    >
      {/* Header Row */}
      <View style={[styles.headerRow, { marginBottom: 14 }]}>
        {!isWide ? (
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Analytics Studio</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted }}>Month-wise, Week-wise &amp; Daily Heatmap</Text>
          </View>
        ) : (
          <SegmentedControl
            options={LEVELS}
            value={level}
            onChange={(val) => {
              Haptics.selectionAsync().catch(() => {});
              setLevel(val);
            }}
            theme={theme}
            style={{ width: 500 }}
          />
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {loading ? <ActivityIndicator size="small" color={theme.primary} /> : null}
          <AppButton
            title="Export PDF / Excel"
            icon="download-outline"
            variant="secondary"
            size="sm"
            onPress={() => setExportOpen(true)}
            theme={theme}
          />
          <Badge
            label={`Health Score ${analytics.healthScore}/100`}
            tone={analytics.healthScore >= 70 ? 'success' : analytics.healthScore >= 45 ? 'warning' : 'danger'}
            icon="shield-checkmark"
            theme={theme}
          />
        </View>
      </View>

      {!isWide ? (
        <SegmentedControl
          options={LEVELS}
          value={level}
          onChange={(val) => {
            Haptics.selectionAsync().catch(() => {});
            setLevel(val);
          }}
          theme={theme}
          style={{ marginBottom: 14 }}
        />
      ) : null}

      {/* ==================== OVERVIEW (BEGINNER) ==================== */}
      {level === 'beginner' && (
        <View style={[isDesktop ? [styles.bentoRow, { alignItems: 'flex-start' }] : { width: '100%' }, { gap: gridGap }]}>
          <View style={isDesktop ? { flex: 1.15, minWidth: 0, gap: gridGap } : { width: '100%', gap: gridGap }}>
            <Card theme={theme}>
              <SectionHeader
                title="Category Spend Breakdown"
                subtitle="Click any slice or legend item to isolate spend"
                theme={theme}
              />
              {donutItems.length === 0 ? (
                <EmptyState
                  icon="pie-chart-outline"
                  title="No category spend yet"
                  subtitle="Log an expense to visualize category distribution."
                  theme={theme}
                  style={{ borderWidth: 0, paddingVertical: 16 }}
                />
              ) : (
                <DonutChart items={donutItems} settings={settings} stealth={stealth} theme={theme} />
              )}
            </Card>

            <Card theme={theme}>
              <SectionHeader title="Payment Channels" subtitle="Usage distribution across payment modes" theme={theme} />
              {analytics.paymentModes.length === 0 ? (
                <Text style={{ fontSize: 12, color: theme.textMuted }}>No payment channel activity recorded yet.</Text>
              ) : (
                analytics.paymentModes.map((pm) => {
                  const pct = pm.percent != null ? pm.percent : Math.round((pm.amount / totalModeAmt) * 100);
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
                      <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 6 }]}>
                        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: theme.primary }]} />
                      </View>
                    </View>
                  );
                })
              )}
            </Card>
          </View>

          <View style={isDesktop ? { flex: 0.9, minWidth: 0, gap: gridGap } : { width: '100%', gap: gridGap }}>
            <Card theme={theme}>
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
                  <View style={[styles.insetMini, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent', borderWidth: 0 }]}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted }}>SURPLUS LEFT</Text>
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: '900',
                        color: Number(summary.left) >= 0 ? theme.emerald : theme.rose,
                        marginTop: 2,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {formatMoney(summary.left, settings, stealth)}
                    </Text>
                  </View>
                </View>
                <SemiGauge
                  value={analytics.healthScore}
                  max={100}
                  size={118}
                  strokeWidth={10}
                  color={analytics.healthScore >= 70 ? theme.emerald : analytics.healthScore >= 45 ? theme.amber : theme.rose}
                  trackColor={theme.surfaceAlt}
                  label={`${analytics.healthScore}`}
                  subLabel="SCORE"
                  textColor={theme.text}
                  mutedColor={theme.textMuted}
                />
              </View>

              {analytics.healthBreakdown ? (
                <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.border, gap: 8 }}>
                  {[
                    {
                      label: 'Savings & Surplus',
                      score: analytics.healthBreakdown.savingsScore || 0,
                      max: analytics.healthBreakdown.savingsMax || 35,
                      color: theme.emerald,
                    },
                    {
                      label: 'Budget Discipline',
                      score: analytics.healthBreakdown.budgetScore || 0,
                      max: analytics.healthBreakdown.budgetMax || 35,
                      color: theme.primary,
                    },
                    {
                      label: 'Investing Target',
                      score: analytics.healthBreakdown.investingScore || 0,
                      max: analytics.healthBreakdown.investingMax || 20,
                      color: theme.indigo,
                    },
                  ].map((factor) => {
                    const pct = Math.round((factor.score / Math.max(1, factor.max)) * 100);
                    return (
                      <View key={factor.label}>
                        <View style={styles.rowBetween}>
                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.textMuted }}>{factor.label}</Text>
                          <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                            {factor.score}/{factor.max}
                          </Text>
                        </View>
                        <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 4 }]}>
                          <View style={[styles.fill, { width: `${Math.max(4, pct)}%`, backgroundColor: factor.color }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </Card>

            {(analytics.topMerchants?.length > 0 || analytics.subCategoryBreakdown?.length > 0) ? (
              <Card theme={theme}>
                <SectionHeader title="Where & Why Breakdown" subtitle="Top merchants and granular sub-categories" theme={theme} />
                {analytics.topMerchants?.length > 0 ? (
                  <>
                    <Text style={[styles.kicker, { color: theme.textMuted, marginTop: 2 }]}>TOP PLACES (WHERE)</Text>
                    {analytics.topMerchants.map((m, idx) => {
                      const topMVal = Math.max(1, Number(analytics.topMerchants[0]?.amount || 1));
                      const barPct = Math.max(6, Math.round((Number(m.amount || 0) / topMVal) * 100));
                      return (
                        <View key={m.merchant} style={{ marginTop: 10 }}>
                          <View style={styles.rowBetween}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, minWidth: 0 }}>
                              <View style={[styles.rankPill, { backgroundColor: theme.primarySoft }]}>
                                <Text style={{ fontSize: 10, fontWeight: '900', color: theme.primary }}>#{idx + 1}</Text>
                              </View>
                              <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                                {m.merchant} <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({m.count})</Text>
                              </Text>
                            </View>
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.primary, fontVariant: ['tabular-nums'] }}>
                              {formatMoney(m.amount, settings, stealth)}
                            </Text>
                          </View>
                          <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                            <View style={[styles.fill, { width: `${barPct}%`, backgroundColor: theme.primary }]} />
                          </View>
                        </View>
                      );
                    })}
                  </>
                ) : null}
                {analytics.subCategoryBreakdown?.length > 0 ? (
                  <>
                    <Text style={[styles.kicker, { color: theme.textMuted, marginTop: 16 }]}>SUB-CATEGORIES (WHY)</Text>
                    {analytics.subCategoryBreakdown.map((sc) => (
                      <View key={`${sc.category}-${sc.subCategory}`} style={[styles.rowBetween, { marginTop: 9 }]}>
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                          {sc.category} › {sc.subCategory}{' '}
                          <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({sc.count})</Text>
                        </Text>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.emerald, fontVariant: ['tabular-nums'] }}>
                          {formatMoney(sc.amount, settings, stealth)}
                        </Text>
                      </View>
                    ))}
                  </>
                ) : null}
              </Card>
            ) : null}
          </View>
        </View>
      )}

      {/* ==================== WEEK & MONTH + EXPENSE HEATMAP ==================== */}
      {level === 'intermediate' && (
        <View style={{ gap: gridGap }}>
          <View style={[isDesktop ? [styles.bentoRow, { alignItems: 'stretch' }] : { width: '100%' }, { gap: gridGap }]}>
            <Card theme={theme} style={isDesktop ? { flex: 1.15, minWidth: 0 } : { width: '100%' }}>
              <SectionHeader
                title="Daily Expense Heatmap"
                subtitle="Tap any day to inspect transactions"
                theme={theme}
                right={<Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>Green = Low • Red = High</Text>}
              />

              <View style={[styles.dayHeadBox, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent', borderWidth: 0 }]}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>
                      {monthKey}-{String(activeDay).padStart(2, '0')}
                    </Text>
                    <Text style={{ fontSize: 21, fontWeight: '900', color: theme.text, marginTop: 2, fontVariant: ['tabular-nums'] }}>
                      Spent {formatMoney(activeDaySpent, settings, stealth)}
                    </Text>
                    {activeDayInv > 0 ? (
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.indigo, marginTop: 2 }}>
                        Invested {formatMoney(activeDayInv, settings, stealth)}
                      </Text>
                    ) : null}
                  </View>
                  <Badge label={dayStatus.label} tone={dayStatus.tone} theme={theme} />
                </View>

                {activeDayTxs.length > 0 ? (
                  <View style={{ marginTop: 9, paddingTop: 9, borderTopWidth: 1, borderTopColor: theme.border, gap: 5 }}>
                    {activeDayTxs.map((tx) => (
                      <View key={tx.id} style={styles.rowBetween}>
                        <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1 }} numberOfLines={1}>
                          {tx.category} • {tx.merchant || tx.description || tx.paymentMode}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: tx.type === 'Investment' ? theme.indigo : theme.text, fontVariant: ['tabular-nums'] }}>
                          {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 6 }}>No expenses on Day {activeDay}.</Text>
                )}
              </View>

              <View style={styles.heatGrid}>
                {Array.from({ length: daysInMonth }, (_, idx) => {
                  const day = idx + 1;
                  const amt = analytics.dailyMap.get(day) || 0;
                  const intensity = amt === 0 ? 0 : amt / maxHeat;
                  const bg =
                    intensity === 0
                      ? theme.surface
                      : intensity > 0.55
                        ? theme.rose
                        : intensity > 0.25
                          ? theme.amber
                          : theme.emerald;
                  const isToday = todayDayInMonth === day;
                  const isSel = activeDay === day;
                  const borderColor = isToday ? theme.text : isSel ? theme.primary : intensity === 0 ? theme.border : 'transparent';
                  const borderWidth = isToday || isSel ? 2 : 1;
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
                          borderWidth,
                          borderColor,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={[styles.heatDay, { color: intensity === 0 ? theme.textMuted : '#FFFFFF' }]}>{day}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            <Card theme={theme} style={isDesktop ? { flex: 0.9 } : undefined}>
              <SectionHeader
                title="Week-Wise Analysis"
                subtitle="Tap W1–W4 to inspect weekly cashflow"
                theme={theme}
              />

              <View style={styles.weekBarRow}>
                {analytics.weeklyBreakdown.map((w) => {
                  const isSel = activeWeek?.key === w.key;
                  const totalWk = Number(w.spent || 0) + Number(w.invested || 0);
                  const pct = Math.round((totalWk / maxWeekVal) * 100);
                  const barHeightPct = totalWk === 0 ? 4 : Math.max(12, pct);
                  const barColor = w.overTarget
                    ? theme.rose
                    : totalWk === 0
                      ? theme.borderStrong
                      : theme.primary;
                  return (
                    <Pressable
                      key={w.key}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedWeek(w.key);
                      }}
                      style={({ hovered }) => [
                        styles.weekCol,
                        {
                          backgroundColor: isSel
                            ? theme.primarySoft
                            : hovered
                              ? theme.surfaceHover
                              : theme.surfaceAlt,
                          borderColor: isSel ? theme.primary : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <View style={styles.weekTrack}>
                        <View
                          style={{
                            width: '100%',
                            height: `${barHeightPct}%`,
                            backgroundColor: barColor,
                            borderRadius: 7,
                          }}
                        />
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: isSel ? theme.primary : theme.text, marginTop: 8 }}>
                        {w.key}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.insetMini, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent', borderWidth: 0, width: '100%', marginTop: 14 }]}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.textMuted }}>{activeWeek.label}</Text>
                <View style={[styles.rowBetween, { width: '100%', marginTop: 6, flexWrap: 'wrap', gap: 8 }]}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: theme.rose, fontVariant: ['tabular-nums'] }}>
                    Spent {formatMoney(activeWeek.spent, settings, stealth)}
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: theme.indigo, fontVariant: ['tabular-nums'] }}>
                    Invested {formatMoney(activeWeek.invested, settings, stealth)}
                  </Text>
                  <Badge label={`${activeWeek.count} tx`} tone="neutral" theme={theme} />
                </View>
              </View>

              <View style={{ marginTop: 18 }}>
                <Text style={[styles.kicker, { color: theme.textMuted, marginBottom: 4 }]}>50 / 30 / 20 ALLOCATION (VS SALARY)</Text>
                <View style={styles.stackedTrack}>
                  <View style={{ flex: Math.max(0.02, Number(analytics.needs || 0) / allocTotal), backgroundColor: theme.indigo }} />
                  <View style={{ flex: Math.max(0.02, Number(analytics.wants || 0) / allocTotal), backgroundColor: theme.amber }} />
                  <View style={{ flex: Math.max(0.02, Number(analytics.wealth || 0) / allocTotal), backgroundColor: theme.emerald }} />
                </View>
                <View style={[styles.rowBetween, { flexWrap: 'wrap', gap: 6 }]}>
                  <Text style={[styles.itemSub, { color: theme.indigo }]}>
                    Needs {formatMoney(analytics.needs, settings, stealth)} ({analytics.needsPct}%)
                  </Text>
                  <Text style={[styles.itemSub, { color: theme.amber }]}>
                    Wants {formatMoney(analytics.wants, settings, stealth)} ({analytics.wantsPct}%)
                  </Text>
                  <Text style={[styles.itemSub, { color: theme.emerald }]}>
                    Wealth {formatMoney(analytics.wealth, settings, stealth)} ({analytics.wealthPct}%)
                  </Text>
                </View>
              </View>
            </Card>
          </View>

          <Card theme={theme}>
            <SectionHeader
              title="Month-Wise Trend (6 Months)"
              subtitle="Hover or tap any month to compare spent vs invested"
              theme={theme}
            />
            <MonthComparisonChart
              data={analytics.sixMonthTrend}
              theme={theme}
              settings={settings}
              stealth={stealth}
            />
          </Card>
        </View>
      )}

      {/* ==================== PRO AI (ADVANCED) ==================== */}
      {level === 'advanced' && (() => {
        const proAccess = checkRouteAccess(fullData?.subscription, 'insights:advanced');
        if (!proAccess.allowed) {
          return (
            <Card theme={theme}>
              <EmptyState
                icon="diamond-outline"
                title={proAccess.title || 'Pro AI Forecast & Wealth Simulator'}
                subtitle={proAccess.message}
                actionLabel="Upgrade Plan to Unlock"
                onAction={onOpenMembership}
                theme={theme}
                style={{ borderWidth: 0 }}
              />
            </Card>
          );
        }
        return (
        <View style={{ gap: gridGap }}>
          {/* AI Spend Diagnosis & Key Takeaways */}
          <Card
            theme={theme}
            style={{
              borderColor:
                analytics.projectedMonthSpend > analytics.totalExpenseBudget && analytics.totalExpenseBudget > 0
                  ? `${theme.rose}45`
                  : `${theme.primary}40`,
            }}
          >
            <SectionHeader
              title="AI Spend Intelligence"
              subtitle="Live diagnosis & behavioral triggers from this month's ledger"
              theme={theme}
              right={
                <Badge
                  label={
                    analytics.projectedMonthSpend > analytics.totalExpenseBudget && analytics.totalExpenseBudget > 0
                      ? 'HIGH BURN'
                      : analytics.healthScore >= 70
                        ? 'ON TRACK'
                        : 'WATCH'
                  }
                  tone={
                    analytics.projectedMonthSpend > analytics.totalExpenseBudget && analytics.totalExpenseBudget > 0
                      ? 'danger'
                      : analytics.healthScore >= 70
                        ? 'success'
                        : 'warning'
                  }
                  icon="flash"
                  theme={theme}
                />
              }
            />

            {analytics.aiFindings?.length > 0 ? (
              <View style={{ gap: 8 }}>
                {analytics.aiFindings.map((finding, idx) => {
                  const toneColor =
                    finding.tone === 'danger'
                      ? theme.rose
                      : finding.tone === 'warning'
                        ? theme.amber
                        : finding.tone === 'primary'
                          ? theme.primary
                          : theme.indigo;
                  return (
                    <View
                      key={`${finding.title}-${idx}`}
                      style={[
                        styles.findingRow,
                        { backgroundColor: theme.surfaceAlt, borderColor: 'transparent', borderWidth: 0 },
                      ]}
                    >
                      <View style={[styles.findingDot, { backgroundColor: toneColor }]} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                          {finding.title}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2, lineHeight: 16 }}>
                          {finding.detail}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text style={{ fontSize: 12.5, color: theme.textMuted }}>
                Log expenses across categories this month to unlock personalized burn triggers and pacing alerts.
              </Text>
            )}
          </Card>

          {/* 2x2 Deep Telemetry Strip */}
          <View style={styles.telemetryGrid}>
            <View style={[styles.telemetryHalf, { minWidth: isWide ? '23%' : '47%' }]}>
              <StatTile
                label="MONTH-END FORECAST"
                value={formatMoney(analytics.projectedMonthSpend, settings, stealth)}
                hint={
                  analytics.totalExpenseBudget > 0
                    ? analytics.projectedMonthSpend <= analytics.totalExpenseBudget
                      ? `Under ${formatMoney(analytics.totalExpenseBudget, settings, stealth)} budget`
                      : `+${formatMoney(analytics.projectedMonthSpend - analytics.totalExpenseBudget, settings, stealth)} over budget`
                    : `${formatMoney(analytics.avgDailySpend, settings, stealth)}/day pace`
                }
                icon="analytics-outline"
                toneColor={analytics.totalExpenseBudget > 0 && analytics.projectedMonthSpend > analytics.totalExpenseBudget ? theme.rose : theme.emerald}
                theme={theme}
              />
            </View>
            <View style={[styles.telemetryHalf, { minWidth: isWide ? '23%' : '47%' }]}>
              <StatTile
                label="PAYDAY SPIKE (D1–7)"
                value={`${analytics.paydayBurnPct}%`}
                hint={analytics.paydayBurnPct >= 50 ? 'Heavy early-month burn' : 'Steady month pacing'}
                icon="flame-outline"
                toneColor={analytics.paydayBurnPct >= 50 ? theme.rose : theme.indigo}
                theme={theme}
              />
            </View>
            <View style={[styles.telemetryHalf, { minWidth: isWide ? '23%' : '47%' }]}>
              <StatTile
                label="WEEKDAY VS WEEKEND"
                value={`${formatMoney(analytics.weekdayAvg, settings, stealth)}/d`}
                hint={`Weekend avg: ${formatMoney(analytics.weekendAvg, settings, stealth)}/d`}
                icon="calendar-number-outline"
                toneColor={theme.primary}
                theme={theme}
              />
            </View>
            <View style={[styles.telemetryHalf, { minWidth: isWide ? '23%' : '47%' }]}>
              <StatTile
                label={`MICRO-LEAKS (<${formatMoney(analytics.microLeakThreshold, settings, false)})`}
                value={formatMoney(analytics.microLeakTotal, settings, stealth)}
                hint={`${analytics.microLeakCount || 0} small transactions`}
                icon="water-outline"
                toneColor={theme.amber}
                theme={theme}
              />
            </View>
          </View>

          {/* Deep Analysis Row 1: Day-of-Week Pattern + Pareto 80/20 Concentration */}
          <View style={[isDesktop ? [styles.bentoRow, { alignItems: 'stretch' }] : { width: '100%' }, { gap: gridGap }]}>
            <Card theme={theme} style={isDesktop ? { flex: 1, minWidth: 0 } : { width: '100%' }}>
              <SectionHeader
                title="Day-of-Week Burn Pattern"
                subtitle="Which days of the week drive your spending"
                theme={theme}
              />
              <View style={styles.dowRow}>
                {(analytics.dayOfWeekSpend || []).map((d) => {
                  const pct = d.amount > 0 ? Math.max(12, Math.round((Number(d.amount) / maxDowAmt) * 100)) : 4;
                  const isPeak = Number(d.amount) === maxDowAmt && maxDowAmt > 1;
                  return (
                    <View key={d.day} style={styles.dowCol}>
                      <Text style={{ fontSize: 9.5, fontWeight: '700', color: isPeak ? theme.rose : theme.textMuted, marginBottom: 4 }}>
                        {d.count > 0 ? `${d.count}` : ''}
                      </Text>
                      <View style={[styles.dowTrack, { backgroundColor: theme.surfaceAlt }]}>
                        <View
                          style={{
                            width: '100%',
                            height: `${pct}%`,
                            borderRadius: 99,
                            backgroundColor: isPeak ? theme.rose : d.amount > 0 ? theme.primary : theme.borderStrong,
                          }}
                        />
                      </View>
                      <Text style={{ fontSize: 10.5, fontWeight: isPeak ? '900' : '700', color: isPeak ? theme.rose : theme.textMuted, marginTop: 6 }}>
                        {d.day}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>

            <Card theme={theme} style={isDesktop ? { flex: 1 } : undefined}>
              <SectionHeader
                title="80/20 Pareto Drivers"
                subtitle="Categories responsible for ~80%+ of total burn"
                theme={theme}
              />
              {analytics.paretoTop?.length > 0 ? (
                <View style={{ gap: 10 }}>
                  {analytics.paretoTop.map((p, idx) => (
                    <View key={p.category}>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.itemName, { color: theme.text }]}>
                          #{idx + 1} {p.category}
                        </Text>
                        <Text style={[styles.itemVal, { color: theme.text }]}>
                          {formatMoney(p.amount, settings, stealth)} • {p.sharePct}%
                        </Text>
                      </View>
                      <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                        <View
                          style={[
                            styles.fill,
                            {
                              width: `${Math.min(100, Math.max(4, Number(p.sharePct || 0)))}%`,
                              backgroundColor: idx === 0 ? theme.rose : theme.amber,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{ fontSize: 12, color: theme.textMuted }}>No spend concentration data yet.</Text>
              )}

              {/* Ticket Size Tiers */}
              <Text style={[styles.kicker, { color: theme.textMuted, marginTop: 16, marginBottom: 8 }]}>
                TRANSACTION TICKET MIX
              </Text>
              <View style={{ gap: 7 }}>
                {(analytics.ticketDistribution || []).map((tier) => (
                  <View key={tier.key} style={[styles.ticketRow, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent', borderWidth: 0 }]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                        {tier.label} <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({tier.range})</Text>
                      </Text>
                      <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                        {tier.count} {tier.count === 1 ? 'entry' : 'entries'}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                        {formatMoney(tier.amount, settings, stealth)}
                      </Text>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: theme.primary }}>
                        {tier.sharePct}% share
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          {/* Deep Analysis Row 2: Happiness ROI (with Untagged clarity) + Wealth XIRR Simulator */}
          <View style={[isDesktop ? [styles.bentoRow, { alignItems: 'stretch' }] : { width: '100%' }, { gap: gridGap }]}>
            <Card theme={theme} style={isDesktop ? { flex: 1, minWidth: 0 } : { width: '100%' }}>
              <SectionHeader title="Happiness ROI (Worth It?)" subtitle="Spend categorized by emotional tag" theme={theme} />
              {[
                { label: 'Essential', val: analytics.moodTotals.Essential, color: theme.indigo },
                { label: 'Joy', val: analytics.moodTotals.Joy, color: theme.emerald },
                { label: 'Impulse / Regret', val: analytics.moodTotals.Regret, color: theme.rose },
                ...(moodUntagged > 0 ? [{ label: 'Untagged (Auto / Quick)', val: moodUntagged, color: theme.textSubtle }] : []),
              ].map((m) => (
                <View key={m.label} style={{ marginTop: 11 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.itemName, { color: theme.text }]}>{m.label}</Text>
                    <Text style={[styles.itemVal, { color: theme.text }]}>{formatMoney(m.val, settings, stealth)}</Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                    <View style={[styles.fill, { width: `${Math.round((Number(m.val || 0) / moodSum) * 100)}%`, backgroundColor: m.color }]} />
                  </View>
                </View>
              ))}
              {moodTaggedSum === 0 && moodUntagged > 0 ? (
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 10, lineHeight: 16 }}>
                  Tip: Tag transactions as Essential, Joy, or Regret in History/Add to separate mindful spending from impulse regret.
                </Text>
              ) : null}
            </Card>

            <Card theme={theme} style={isDesktop ? { flex: 1 } : undefined}>
              <SectionHeader title="Goal-Tradeoff XIRR Simulator" subtitle="Pick a category to redirect at 12% XIRR" theme={theme} />
              {topCat ? (
                <>
                  {topSpendCats.length > 1 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                      {topSpendCats.map((c) => {
                        const sel = topCat.category === c.category;
                        return (
                          <Pressable
                            key={c.category}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              setSimCategory(c.category);
                            }}
                            style={[
                              styles.simPill,
                              {
                                backgroundColor: sel ? theme.primarySoft : theme.surfaceAlt,
                                borderColor: sel ? theme.primary : theme.border,
                              },
                              webCursor,
                            ]}
                          >
                            <Text style={{ color: sel ? (theme.onPrimarySoft || theme.primary) : theme.text, fontWeight: '700', fontSize: 11.5 }}>
                              {c.category}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}

                  <Text style={[styles.itemSub, { color: theme.textMuted, lineHeight: 20 }]}>
                    Cut <Text style={{ fontWeight: '800', color: theme.text }}>{topCat.category}</Text> by {cutPct}% → invest{' '}
                    <Text style={{ fontWeight: '800', color: theme.emerald }}>{formatMoney(monthlySaved, settings, stealth)}/mo</Text>{' '}
                    at 12% XIRR:
                  </Text>

                  <View style={styles.simBtns}>
                    {[10, 20, 30, 50].map((pct) => (
                      <Pressable
                        key={pct}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setCutPct(pct);
                        }}
                        style={[
                          styles.simPill,
                          {
                            backgroundColor: cutPct === pct ? theme.primary : theme.surfaceAlt,
                            borderColor: cutPct === pct ? theme.primary : theme.border,
                          },
                          webCursor,
                        ]}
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
                        style={[
                          styles.simPill,
                          {
                            backgroundColor: simYears === yr ? theme.emerald : theme.surfaceAlt,
                            borderColor: simYears === yr ? theme.emerald : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ color: simYears === yr ? '#fff' : theme.text, fontWeight: '800', fontSize: 12 }}>
                          {yr}Y
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View style={[styles.simResult, { backgroundColor: theme.emeraldSoft, borderColor: `${theme.emerald}35` }]}>
                    <View>
                      <Text style={[styles.itemName, { color: theme.emerald }]}>{simYears}-Year Projected Wealth</Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                        Invested {formatMoney(simPrincipal, settings, stealth)} + {formatMoney(simGain, settings, stealth)} gains
                      </Text>
                    </View>
                    <Text style={[styles.bigNum, { color: theme.emerald }]}>
                      {formatMoney(compoundedWealth, settings, stealth)}
                    </Text>
                  </View>
                </>
              ) : (
                <Text style={{ fontSize: 12.5, color: theme.textMuted, lineHeight: 19 }}>
                  Add an expense in this month to simulate savings compounding from your top category.
                </Text>
              )}
            </Card>
          </View>
        </View>
        );
      })()}

      {level === 'report' && (
        <ReportAnalyticsView
          theme={theme}
          monthKey={monthKey}
          settings={settings}
          stealth={stealth}
          subscription={fullData?.subscription}
          onOpenMembership={onOpenMembership}
        />
      )}

      <ReportExportModal
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        theme={theme}
        monthKey={monthKey}
        settings={settings}
        stealth={stealth}
        subscription={fullData?.subscription}
        onOpenMembership={onOpenMembership}
        onOpenLiveReport={() => {
          setExportOpen(false);
          setLevel('report');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  title: { fontSize: 22, fontWeight: '800' },
  bentoRow: { flexDirection: 'row' },
  heroGaugeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.9 },
  heroSub: { fontSize: 15, fontWeight: '800', marginTop: 4, lineHeight: 22 },
  insetMini: { marginTop: 12, padding: 12, borderRadius: RADII.md, borderWidth: 1, alignSelf: 'flex-start' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 7, borderRadius: 99, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 99 },
  itemName: { fontSize: 13, fontWeight: '700' },
  itemVal: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  itemSub: { fontSize: 12, fontWeight: '600' },
  dayHeadBox: { borderRadius: RADII.md, borderWidth: 1, padding: 13, marginBottom: 12 },
  heatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  heatCell: { width: 35, height: 35, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  heatDay: { fontSize: 11, fontWeight: '800' },
  weekBarRow: { flexDirection: 'row', gap: 9, marginTop: 6 },
  weekCol: { flex: 1, borderRadius: RADII.md, borderWidth: 1, padding: 10, alignItems: 'center' },
  weekTrack: { width: 20, height: 74, justifyContent: 'flex-end', overflow: 'hidden' },
  stackedTrack: { height: 12, borderRadius: 99, flexDirection: 'row', overflow: 'hidden', gap: 2, marginVertical: 10 },
  statStrip: { width: '100%' },
  bigNum: { fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  simBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 14 },
  simPill: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  simResult: { padding: 15, borderRadius: RADII.md, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rankPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  findingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 11, borderRadius: RADII.md, borderWidth: 1 },
  findingDot: { width: 8, height: 8, borderRadius: 99, marginTop: 5 },
  telemetryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  telemetryHalf: { flex: 1 },
  dowRow: { flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'flex-end' },
  dowCol: { flex: 1, alignItems: 'center' },
  dowTrack: { width: '100%', maxWidth: 22, height: 86, borderRadius: 99, justifyContent: 'flex-end', overflow: 'hidden' },
  ticketRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 11, paddingVertical: 9, borderRadius: RADII.md, borderWidth: 1 },
});
