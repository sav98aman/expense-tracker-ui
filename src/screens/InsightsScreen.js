import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AreaTrendChart, DonutChart, SemiGauge } from '../components/Charts';
import { api } from '../services/api';
import { CHART_PALETTE, RADII, useResponsive, webCursor } from '../theme';
import { buildRichAnalytics } from '../utils/analytics';
import { formatMoney } from '../utils/format';
import { checkRouteAccess } from '../utils/planAccess';
import { Badge, Card, EmptyState, SectionHeader, SegmentedControl, StatTile } from '../components/ui/AppPrimitives';

const LEVELS = [
  { key: 'beginner', label: 'Overview', icon: 'pie-chart-outline' },
  { key: 'intermediate', label: 'Week & Month', icon: 'calendar-outline' },
  { key: 'advanced', label: 'Pro AI', icon: 'flash-outline' },
];

export function InsightsScreen({ theme, monthKey, settings, stealth, fullData, onOpenMembership }) {
  const [level, setLevel] = useState('intermediate');
  const [serverInsights, setServerInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cutPct, setCutPct] = useState(20);
  const [simYears, setSimYears] = useState(5);
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedWeek, setSelectedWeek] = useState(null);

  const { isDesktop, isWide, padX, gridGap } = useResponsive();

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

  const activeDayList = Array.from(analytics.dailyMap.keys()).sort((a, b) => b - a);
  const activeDay = selectedDay || activeDayList[0] || 1;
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
    analytics.weeklyBreakdown[analytics.weeklyBreakdown.length - 1];
  const maxWeekVal = Math.max(1, ...analytics.weeklyBreakdown.map((w) => w.spent + w.invested));

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingHorizontal: padX, paddingTop: isWide ? 20 : 12, paddingBottom: 34 }}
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
            style={{ width: 420 }}
          />
        )}

        <Badge
          label={`Health Score ${analytics.healthScore}/100`}
          tone={analytics.healthScore >= 70 ? 'success' : analytics.healthScore >= 45 ? 'warning' : 'danger'}
          icon="shield-checkmark"
          theme={theme}
        />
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
        <View style={[isDesktop ? styles.bentoRow : undefined, { gap: gridGap, alignItems: 'flex-start' }]}>
          <View style={isDesktop ? { flex: 1.15, gap: gridGap } : { gap: gridGap }}>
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
                      <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 6 }]}>
                        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: theme.primary }]} />
                      </View>
                    </View>
                  );
                })
              )}
            </Card>
          </View>

          <View style={isDesktop ? { flex: 0.9, gap: gridGap } : { gap: gridGap, marginTop: gridGap }}>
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
                  <View style={[styles.insetMini, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                    <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted }}>SURPLUS LEFT</Text>
                    <Text style={{ fontSize: 16, fontWeight: '900', color: theme.emerald, marginTop: 2, fontVariant: ['tabular-nums'] }}>
                      {formatMoney(summary.left, settings, stealth)}
                    </Text>
                  </View>
                </View>
                <SemiGauge
                  value={analytics.healthScore}
                  max={100}
                  size={118}
                  strokeWidth={10}
                  color={theme.primary}
                  trackColor={theme.surfaceAlt}
                  label={`${analytics.healthScore}`}
                  subLabel="SCORE"
                  textColor={theme.text}
                  mutedColor={theme.textMuted}
                />
              </View>
            </Card>

            {(analytics.topMerchants?.length > 0 || analytics.subCategoryBreakdown?.length > 0) ? (
              <Card theme={theme}>
                <SectionHeader title="Where & Why Breakdown" subtitle="Top merchants and granular sub-categories" theme={theme} />
                {analytics.topMerchants?.length > 0 ? (
                  <>
                    <Text style={[styles.kicker, { color: theme.textMuted, marginTop: 2 }]}>TOP PLACES (WHERE)</Text>
                    {analytics.topMerchants.map((m) => (
                      <View key={m.merchant} style={[styles.rowBetween, { marginTop: 9 }]}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                          {m.merchant} <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({m.count})</Text>
                        </Text>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.primary, fontVariant: ['tabular-nums'] }}>
                          {formatMoney(m.amount, settings, stealth)}
                        </Text>
                      </View>
                    ))}
                  </>
                ) : null}
                {analytics.subCategoryBreakdown?.length > 0 ? (
                  <>
                    <Text style={[styles.kicker, { color: theme.textMuted, marginTop: 16 }]}>SUB-CATEGORIES (WHY)</Text>
                    {analytics.subCategoryBreakdown.map((sc) => (
                      <View key={`${sc.category}-${sc.subCategory}`} style={[styles.rowBetween, { marginTop: 9 }]}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                          {sc.category} › {sc.subCategory}{' '}
                          <Text style={{ color: theme.textMuted, fontWeight: '600' }}>({sc.count})</Text>
                        </Text>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.emerald, fontVariant: ['tabular-nums'] }}>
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
          <View style={[isDesktop ? styles.bentoRow : undefined, { gap: gridGap, alignItems: 'stretch' }]}>
            <Card theme={theme} style={isDesktop ? { flex: 1.15 } : { marginBottom: gridGap }}>
              <SectionHeader
                title="Daily Expense Heatmap"
                subtitle="Tap any day to inspect transactions"
                theme={theme}
                right={<Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>Green = Low • Red = High</Text>}
              />

              <View style={[styles.dayHeadBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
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
                        webCursor,
                      ]}
                    >
                      <Text style={[styles.heatDay, { color: intensity === 0 ? theme.emerald : '#fff' }]}>{day}</Text>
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
                  const pct = Math.round(((w.spent + w.invested) / maxWeekVal) * 100);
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
                            height: `${Math.max(10, pct)}%`,
                            backgroundColor: w.spent > 10000 ? theme.rose : theme.primary,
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

              <View style={[styles.insetMini, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, width: '100%', marginTop: 14 }]}>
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
                <Text style={[styles.kicker, { color: theme.textMuted, marginBottom: 4 }]}>50 / 30 / 20 ALLOCATION</Text>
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
            </Card>
          </View>

          <Card theme={theme}>
            <SectionHeader
              title="Month-Wise Trend (6 Months)"
              subtitle="Click points to inspect historical spent vs invested trajectory"
              theme={theme}
            />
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
          <View style={[styles.statStrip, { flexDirection: isWide ? 'row' : 'column', gap: gridGap }]}>
            <StatTile
              label="MONTH-END FORECAST"
              value={formatMoney(analytics.projectedMonthSpend, settings, stealth)}
              hint={
                analytics.projectedMonthSpend <= analytics.totalExpenseBudget
                  ? `Under ${formatMoney(analytics.totalExpenseBudget, settings, stealth)} budget target`
                  : `Projected +${formatMoney(analytics.projectedMonthSpend - analytics.totalExpenseBudget, settings, stealth)} over budget`
              }
              icon="analytics-outline"
              toneColor={analytics.projectedMonthSpend <= analytics.totalExpenseBudget ? theme.emerald : theme.rose}
              theme={theme}
            />
            <StatTile
              label="PAYDAY SPIKE (D1–7)"
              value={`${analytics.paydayBurnPct}%`}
              hint="First-week burn share"
              icon="flame-outline"
              toneColor={theme.indigo}
              theme={theme}
            />
            <StatTile
              label="MICRO-LEAKS (<500)"
              value={formatMoney(analytics.microLeakTotal, settings, stealth)}
              hint="Small impulse transactions"
              icon="water-outline"
              toneColor={theme.rose}
              theme={theme}
            />
          </View>

          <View style={[isDesktop ? styles.bentoRow : undefined, { gap: gridGap, alignItems: 'stretch' }]}>
            <Card theme={theme} style={isDesktop ? { flex: 1 } : { marginBottom: gridGap }}>
              <SectionHeader title="Happiness ROI (Worth It?)" subtitle="Spend categorized by emotional value" theme={theme} />
              {[
                { label: 'Essential', val: analytics.moodTotals.Essential, color: theme.indigo },
                { label: 'Joy', val: analytics.moodTotals.Joy, color: theme.emerald },
                { label: 'Impulse / Regret', val: analytics.moodTotals.Regret, color: theme.rose },
              ].map((m) => (
                <View key={m.label} style={{ marginTop: 12 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.itemName, { color: theme.text }]}>{m.label}</Text>
                    <Text style={[styles.itemVal, { color: theme.text }]}>{formatMoney(m.val, settings, stealth)}</Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 6 }]}>
                    <View style={[styles.fill, { width: `${Math.round((m.val / moodSum) * 100)}%`, backgroundColor: m.color }]} />
                  </View>
                </View>
              ))}
            </Card>

            <Card theme={theme} style={isDesktop ? { flex: 1 } : undefined}>
              <SectionHeader title="Goal-Tradeoff XIRR Simulator" subtitle="Model 12% XIRR wealth compounding" theme={theme} />
              <Text style={[styles.itemSub, { color: theme.textMuted, lineHeight: 20 }]}>
                Cut <Text style={{ fontWeight: '800', color: theme.text }}>{topCat.category}</Text> by {cutPct}% → invest{' '}
                <Text style={{ fontWeight: '800', color: theme.emerald }}>{formatMoney(monthlySaved, settings, stealth)}/mo</Text>{' '}
                at 12% XIRR:
              </Text>

              <View style={styles.simBtns}>
                {[10, 20, 30].map((pct) => (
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
                <Text style={[styles.itemName, { color: theme.emerald }]}>{simYears}-Year Projected Wealth</Text>
                <Text style={[styles.bigNum, { color: theme.emerald }]}>
                  {formatMoney(compoundedWealth, settings, stealth)}
                </Text>
              </View>
            </Card>
          </View>
        </View>
        );
      })()}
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
  simResult: { padding: 15, borderRadius: RADII.md, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
