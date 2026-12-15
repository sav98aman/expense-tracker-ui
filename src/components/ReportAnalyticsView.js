import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { CHART_PALETTE, RADII, useResponsive, webCursor } from '../theme';
import { formatMoney, todayIsoDate } from '../utils/format';
import { checkRouteAccess, isPlanInList } from '../utils/planAccess';
import { DonutChart, MonthComparisonChart } from './Charts';
import { AlertBanner, AppButton, Badge, Card, EmptyState, SectionHeader, StatTile } from './ui/AppPrimitives';

const SCOPE_OPTIONS = [
  { key: 'MONTH', label: 'Current Month', pro: false },
  { key: 'YEAR', label: 'Full Year', pro: true },
  { key: 'CUSTOM', label: 'Custom Dates', pro: true },
];

const COMPARE_OPTIONS = [
  { key: 'NONE', label: 'No Compare', pro: false },
  { key: 'PREVIOUS_PERIOD', label: 'Prev Period', pro: true },
  { key: 'PREVIOUS_YEAR', label: 'Prior Year', pro: true },
  { key: 'CUSTOM', label: 'Custom Range', pro: true },
];

/**
 * Interactive in-app view mirroring every analytics table, chart, and ledger
 * included in Finley's PDF and Excel financial reports.
 */
export function ReportAnalyticsView({
  theme,
  monthKey,
  settings,
  stealth,
  subscription,
  onOpenMembership,
}) {
  const todayIso = todayIsoDate();
  const currentYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const currentMonth = todayIso.slice(0, 7);

  const [scope, setScope] = useState('MONTH');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [fromDate, setFromDate] = useState(`${currentMonth}-01`);
  const [toDate, setToDate] = useState(todayIso);
  const [compareMode, setCompareMode] = useState('NONE');
  const [compareFrom, setCompareFrom] = useState('');
  const [compareTo, setCompareTo] = useState('');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloadingFmt, setDownloadingFmt] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showAllTx, setShowAllTx] = useState(false);

  const { isDesktop, isWide, gridGap } = useResponsive();
  const isPro = isPlanInList(subscription, ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY']);
  const yearOptions = useMemo(() => [currentYear, currentYear - 1, currentYear - 2], [currentYear]);

  const queryParams = useMemo(() => {
    const params = { scope, compareMode };
    if (scope === 'MONTH') params.month = monthKey || currentMonth;
    if (scope === 'YEAR') params.year = String(selectedYear);
    if (scope === 'CUSTOM') {
      params.fromDate = fromDate;
      params.toDate = toDate;
    }
    if (compareMode === 'CUSTOM') {
      params.compareFrom = compareFrom;
      params.compareTo = compareTo;
    }
    return params;
  }, [compareFrom, compareMode, compareTo, currentMonth, fromDate, monthKey, scope, selectedYear, toDate]);

  const loadReport = useCallback(async () => {
    const access = checkRouteAccess(subscription, 'reports:advanced', {
      scope,
      monthKey: queryParams.month,
      compareMode,
    });
    if (!access.allowed) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.previewReport(queryParams);
      setReport(res || null);
      setShowAllTx(false);
    } catch (err) {
      if (err?.code === 'PLAN_UPGRADE_REQUIRED') {
        onOpenMembership?.();
      } else {
        setError(err?.message || 'Could not load report analytics.');
      }
    } finally {
      setLoading(false);
    }
  }, [compareMode, onOpenMembership, queryParams, scope, subscription]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleSelectScope(opt) {
    Haptics.selectionAsync().catch(() => {});
    if (opt.pro && !isPro) {
      onOpenMembership?.();
      return;
    }
    setScope(opt.key);
  }

  function handleSelectCompare(opt) {
    Haptics.selectionAsync().catch(() => {});
    if (opt.pro && !isPro) {
      onOpenMembership?.();
      return;
    }
    setCompareMode(opt.key);
  }

  async function handleExport(fmt) {
    Haptics.selectionAsync().catch(() => {});
    setError('');
    setSuccessMsg('');
    const access = checkRouteAccess(subscription, 'reports:advanced', {
      scope,
      monthKey: queryParams.month,
      compareMode,
    });
    if (!access.allowed) {
      onOpenMembership?.();
      return;
    }
    setDownloadingFmt(fmt);
    try {
      const res = await api.downloadReport({ ...queryParams, format: fmt });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSuccessMsg(`Downloaded ${res?.filename || `finley-report.${fmt}`}`);
    } catch (err) {
      if (err?.code === 'PLAN_UPGRADE_REQUIRED') {
        onOpenMembership?.();
      } else {
        setError(err?.message || `Failed to generate ${fmt.toUpperCase()} report.`);
      }
    } finally {
      setDownloadingFmt('');
    }
  }

  const expenseCategories = useMemo(
    () => (report?.categories || []).filter((c) => c.type !== 'Investment' && Number(c.spent) > 0),
    [report]
  );

  const donutItems = useMemo(
    () =>
      expenseCategories.map((c, idx) => ({
        label: c.category,
        value: Number(c.spent || 0),
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      })),
    [expenseCategories]
  );

  const trendChartData = useMemo(
    () =>
      (report?.monthlyTrend || []).map((m) => ({
        monthKey: m.month,
        spent: Number(m.spent || 0),
        invested: Number(m.invested || 0),
      })),
    [report]
  );

  const txList = useMemo(() => {
    const all = Array.isArray(report?.transactions) ? report.transactions : [];
    return showAllTx ? all : all.slice(0, 15);
  }, [report, showAllTx]);

  const alloc = report?.allocation503020 || null;
  const allocSum = alloc ? Math.max(1, Number(alloc.needs || 0) + Number(alloc.wants || 0) + Number(alloc.wealth || 0)) : 1;

  return (
    <View style={{ gap: gridGap }}>
      {error ? <AlertBanner tone="error" text={error} onDismiss={() => setError('')} theme={theme} /> : null}
      {successMsg ? <AlertBanner tone="success" text={successMsg} onDismiss={() => setSuccessMsg('')} theme={theme} /> : null}

      {/* Controls & Quick Export */}
      <Card theme={theme}>
        <View style={styles.topControlHeader}>
          <View style={{ flex: 1, minWidth: 200 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {report?.reportTitle || 'Financial Report Analytics'}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
              {report ? `${report.startDate} to ${report.endDate} • ${report.transactionCount} transactions` : 'Live PDF & Excel analytics studio'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <AppButton
              title={downloadingFmt === 'pdf' ? 'Exporting...' : 'Download PDF'}
              icon="document-text-outline"
              variant="secondary"
              size="sm"
              loading={downloadingFmt === 'pdf'}
              onPress={() => handleExport('pdf')}
              theme={theme}
            />
            <AppButton
              title={downloadingFmt === 'xlsx' ? 'Exporting...' : 'Download Excel'}
              icon="grid-outline"
              variant="primary"
              size="sm"
              loading={downloadingFmt === 'xlsx'}
              onPress={() => handleExport('xlsx')}
              theme={theme}
            />
          </View>
        </View>

        <View style={{ marginTop: 12, gap: 10 }}>
          <View>
            <Text style={[styles.filterKicker, { color: theme.textMuted }]}>TIMEFRAME</Text>
            <View style={styles.pillRow}>
              {SCOPE_OPTIONS.map((opt) => {
                const active = scope === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleSelectScope(opt)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? theme.primary : theme.text }}>
                      {opt.label}
                    </Text>
                    {opt.pro && !isPro ? <Badge label="PRO" tone="primary" theme={theme} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {scope === 'YEAR' && isPro ? (
            <View style={styles.pillRow}>
              {yearOptions.map((yr) => {
                const active = selectedYear === yr;
                return (
                  <Pressable
                    key={yr}
                    onPress={() => setSelectedYear(yr)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.emeraldSoft : theme.surfaceAlt,
                        borderColor: active ? theme.emerald : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? theme.emerald : theme.text }}>
                      {yr}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {scope === 'CUSTOM' && isPro ? (
            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.filterKicker, { color: theme.textMuted }]}>FROM (YYYY-MM-DD)</Text>
                <TextInput
                  value={fromDate}
                  onChangeText={setFromDate}
                  placeholder="2026-01-01"
                  placeholderTextColor={theme.textSubtle}
                  style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.filterKicker, { color: theme.textMuted }]}>TO (YYYY-MM-DD)</Text>
                <TextInput
                  value={toDate}
                  onChangeText={setToDate}
                  placeholder="2026-12-31"
                  placeholderTextColor={theme.textSubtle}
                  style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                />
              </View>
            </View>
          ) : null}

          <View>
            <Text style={[styles.filterKicker, { color: theme.textMuted }]}>COMPARE AGAINST (PRO)</Text>
            <View style={styles.pillRow}>
              {COMPARE_OPTIONS.map((opt) => {
                const active = compareMode === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleSelectCompare(opt)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? theme.primary : theme.text }}>
                      {opt.label}
                    </Text>
                    {opt.pro && !isPro ? <Badge label="PRO" tone="primary" theme={theme} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {compareMode === 'CUSTOM' && isPro ? (
            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.filterKicker, { color: theme.textMuted }]}>COMPARE FROM</Text>
                <TextInput
                  value={compareFrom}
                  onChangeText={setCompareFrom}
                  placeholder="2025-12-01"
                  placeholderTextColor={theme.textSubtle}
                  style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.filterKicker, { color: theme.textMuted }]}>COMPARE TO</Text>
                <TextInput
                  value={compareTo}
                  onChangeText={setCompareTo}
                  placeholder="2025-12-31"
                  placeholderTextColor={theme.textSubtle}
                  style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Card>

      {loading && !report ? (
        <Card theme={theme}>
          <View style={{ paddingVertical: 28, alignItems: 'center', gap: 10 }}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ fontSize: 12.5, color: theme.textMuted, fontWeight: '600' }}>
              Assembling live report analytics...
            </Text>
          </View>
        </Card>
      ) : !report ? null : (
        <>
          {/* 1. Executive Summary KPIs */}
          <View style={{ gap: 10 }}>
            <View style={isWide ? [styles.rowGrid, { gap: 10 }] : { gap: 10 }}>
              <View style={styles.rowPair}>
                <StatTile
                  label="Period Income"
                  value={formatMoney(report.income, settings, stealth)}
                  hint={`${report.monthCount || 1} month(s)`}
                  toneColor={theme.emerald}
                  theme={theme}
                  style={{ flex: 1 }}
                />
                <StatTile
                  label="Total Expenses"
                  value={formatMoney(report.totalSpent, settings, stealth)}
                  hint={`Cap: ${formatMoney(report.totalBudget, settings, stealth)}`}
                  toneColor={theme.rose}
                  theme={theme}
                  style={{ flex: 1 }}
                />
              </View>
              <View style={styles.rowPair}>
                <StatTile
                  label="Total Invested"
                  value={formatMoney(report.totalInvested, settings, stealth)}
                  hint="SIPs & wealth assets"
                  toneColor={theme.indigo}
                  theme={theme}
                  style={{ flex: 1 }}
                />
                <StatTile
                  label="Net Surplus"
                  value={formatMoney(report.surplus, settings, stealth)}
                  hint={`Savings rate ${Number(report.savingsRatePct || 0).toFixed(1)}%`}
                  toneColor={Number(report.surplus) >= 0 ? theme.emerald : theme.rose}
                  theme={theme}
                  style={{ flex: 1 }}
                />
              </View>
            </View>

            <View style={styles.rowPair}>
              <StatTile
                label="Avg Daily Spend"
                value={formatMoney(report.avgDailySpend, settings, stealth)}
                hint={`${report.transactionCount} records`}
                toneColor={theme.amber}
                theme={theme}
                style={{ flex: 1 }}
              />
              <StatTile
                label="Finley Health Score"
                value={report.proUnlocked && report.healthScore != null ? `${report.healthScore}/100` : 'PRO LOCKED'}
                hint={report.proUnlocked ? 'Budget + Savings + SIP mix' : 'Upgrade to unlock'}
                toneColor={theme.primary}
                theme={theme}
                onPress={!report.proUnlocked ? onOpenMembership : undefined}
                style={{ flex: 1 }}
              />
            </View>
          </View>

          {/* Analytical Highlights & 50/30/20 */}
          <Card theme={theme}>
            <SectionHeader
              title="Executive Highlights & 50/30/20 Rule"
              subtitle={report.proUnlocked ? 'Computed directly from your period cashflow' : 'Starter plan preview'}
              theme={theme}
            />
            {alloc ? (
              <View style={{ marginBottom: 12 }}>
                <View style={styles.stackedTrack}>
                  <View style={{ flex: Math.max(2, Number(alloc.needs || 0)), backgroundColor: theme.indigo }} />
                  <View style={{ flex: Math.max(2, Number(alloc.wants || 0)), backgroundColor: theme.amber }} />
                  <View style={{ flex: Math.max(2, Number(alloc.wealth || 0)), backgroundColor: theme.emerald }} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.indigo }}>
                    Needs {Math.round(alloc.needsPct || 0)}% ({formatMoney(alloc.needs, settings, stealth)})
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.amber }}>
                    Wants {Math.round(alloc.wantsPct || 0)}% ({formatMoney(alloc.wants, settings, stealth)})
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.emerald }}>
                    Wealth {Math.round(alloc.wealthPct || 0)}% ({formatMoney(alloc.wealth, settings, stealth)})
                  </Text>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={onOpenMembership}
                style={[styles.lockBanner, { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}35`, marginBottom: 10 }, webCursor]}
              >
                <Ionicons name="lock-closed-outline" size={16} color={theme.primary} />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: theme.primary }}>
                  Upgrade to Pro to unlock 50/30/20 split, Health Score, Multi-Year Ranges & Period Comparisons.
                </Text>
                <Badge label="Unlock" tone="primary" theme={theme} />
              </Pressable>
            )}

            {(report.highlights || []).map((line, i) => (
              <View key={`hl-${i}`} style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'flex-start' }}>
                <View style={{ width: 6, height: 6, borderRadius: 99, backgroundColor: theme.primary, marginTop: 6 }} />
                <Text style={{ flex: 1, fontSize: 12.5, color: theme.textMuted, lineHeight: 18 }}>{line}</Text>
              </View>
            ))}
          </Card>

          {/* 2. Charts: Expense Pie + Monthly Expenses vs Invested */}
          <View style={isDesktop ? [styles.rowGrid, { gap: gridGap, alignItems: 'flex-start' }] : { gap: gridGap }}>
            <Card theme={theme} style={isDesktop ? { flex: 1, minWidth: 0 } : undefined}>
              <SectionHeader
                title="Expense Breakdown (Pie Chart)"
                subtitle="Tap any slice or legend row to inspect"
                theme={theme}
              />
              {donutItems.length === 0 ? (
                <EmptyState
                  icon="pie-chart-outline"
                  title="No expenses in period"
                  subtitle="No debit spending recorded for the selected dates."
                  theme={theme}
                  style={{ borderWidth: 0, paddingVertical: 14 }}
                />
              ) : (
                <DonutChart items={donutItems} settings={settings} stealth={stealth} theme={theme} />
              )}
            </Card>

            <Card theme={theme} style={isDesktop ? { flex: 1, minWidth: 0 } : undefined}>
              <SectionHeader
                title="Expenses vs Invested Trend"
                subtitle="Monthly cashflow distribution"
                theme={theme}
              />
              {trendChartData.length === 0 ? (
                <EmptyState
                  icon="bar-chart-outline"
                  title="No monthly trend data"
                  subtitle="Record transactions to plot monthly bars."
                  theme={theme}
                  style={{ borderWidth: 0, paddingVertical: 14 }}
                />
              ) : (
                <MonthComparisonChart data={trendChartData} settings={settings} stealth={stealth} theme={theme} />
              )}
            </Card>
          </View>

          {/* 3. Period-over-Period Comparison */}
          {report.comparison ? (
            <Card theme={theme}>
              <SectionHeader
                title="Period-over-Period Comparison"
                subtitle={`${report.label} vs ${report.comparison.label} (${report.comparison.startDate} to ${report.comparison.endDate})`}
                theme={theme}
              />
              {[
                {
                  label: 'Period Income',
                  a: formatMoney(report.income, settings, stealth),
                  b: formatMoney(report.comparison.income, settings, stealth),
                  delta: report.income - (report.comparison.income || 0),
                  goodHigh: true,
                },
                {
                  label: 'Total Expenses',
                  a: formatMoney(report.totalSpent, settings, stealth),
                  b: formatMoney(report.comparison.totalSpent, settings, stealth),
                  delta: report.comparison.spentDelta,
                  goodHigh: false,
                },
                {
                  label: 'Total Invested',
                  a: formatMoney(report.totalInvested, settings, stealth),
                  b: formatMoney(report.comparison.totalInvested, settings, stealth),
                  delta: report.comparison.investedDelta,
                  goodHigh: true,
                },
                {
                  label: 'Net Surplus',
                  a: formatMoney(report.surplus, settings, stealth),
                  b: formatMoney(report.comparison.surplus, settings, stealth),
                  delta: report.comparison.surplusDelta,
                  goodHigh: true,
                },
                {
                  label: 'Health Score',
                  a: `${report.healthScore ?? '-'} / 100`,
                  b: `${report.comparison.healthScore ?? '-'} / 100`,
                  delta: report.comparison.healthDelta,
                  isPts: true,
                  goodHigh: true,
                },
              ].map((row, idx) => {
                const positive = row.goodHigh ? Number(row.delta) >= 0 : Number(row.delta) <= 0;
                const sign = Number(row.delta) > 0 ? '+' : '';
                return (
                  <View
                    key={row.label}
                    style={[
                      styles.tableRow,
                      { borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: theme.border },
                    ]}
                  >
                    <Text style={{ flex: 1.2, fontSize: 12.5, fontWeight: '700', color: theme.text }}>{row.label}</Text>
                    <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', color: theme.text, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                      {row.a}
                    </Text>
                    <Text style={{ flex: 1, fontSize: 12, color: theme.textMuted, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                      {row.b}
                    </Text>
                    <Text
                      style={{
                        flex: 0.9,
                        fontSize: 11.5,
                        fontWeight: '800',
                        color: positive ? theme.emerald : theme.rose,
                        textAlign: 'right',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {row.isPts ? `${sign}${row.delta} pts` : `${sign}${formatMoney(row.delta, settings, stealth)}`}
                    </Text>
                  </View>
                );
              })}
            </Card>
          ) : null}

          {/* 4. Category Budget & Spend Analysis Table */}
          <Card theme={theme}>
            <SectionHeader
              title="Category Budget & Spend Analysis"
              subtitle="Budget cap, actual spend, variance & utilization"
              theme={theme}
            />
            {(report.categories || []).length === 0 ? (
              <Text style={{ fontSize: 12, color: theme.textMuted }}>No categories found.</Text>
            ) : (
              (report.categories || []).map((c, idx) => {
                const isOver = c.status === 'Over Budget';
                const isExtraInv = c.status === 'Extra Invested';
                const statusTone = isOver ? 'danger' : isExtraInv || c.type === 'Investment' ? 'success' : 'neutral';
                const pctBar = Math.min(100, Math.max(0, Number(c.percentUsed || 0)));
                return (
                  <View
                    key={c.category}
                    style={{
                      paddingVertical: 10,
                      borderTopWidth: idx === 0 ? 0 : 1,
                      borderTopColor: theme.border,
                      gap: 5,
                    }}
                  >
                    <View style={styles.rowBetween}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>{c.category}</Text>
                        <Badge label={c.status} tone={statusTone} theme={theme} />
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: isOver ? theme.rose : theme.text, fontVariant: ['tabular-nums'] }}>
                        {formatMoney(c.spent, settings, stealth)}
                      </Text>
                    </View>
                    <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${pctBar}%`,
                            backgroundColor: isOver ? theme.rose : c.type === 'Investment' ? theme.emerald : theme.primary,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontSize: 11, color: theme.textMuted }}>
                        Budget: {formatMoney(c.budget, settings, stealth)} • {c.percentUsed}% used
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: Number(c.variance) >= 0 ? theme.emerald : theme.rose }}>
                        {Number(c.variance) >= 0 ? 'Left: ' : 'Over: '}
                        {formatMoney(Math.abs(Number(c.variance || 0)), settings, stealth)}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </Card>

          {/* 5. Pro Deep Telemetry: Payment Channels + Top Merchants */}
          {report.proUnlocked ? (
            <View style={isDesktop ? [styles.rowGrid, { gap: gridGap, alignItems: 'flex-start' }] : { gap: gridGap }}>
              <Card theme={theme} style={isDesktop ? { flex: 1, minWidth: 0 } : undefined}>
                <SectionHeader title="Payment Channels" subtitle="Share by payment mode" theme={theme} />
                {(report.paymentModes || []).length === 0 ? (
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>No payment channels recorded in this range.</Text>
                ) : (
                  (report.paymentModes || []).map((pm) => (
                    <View key={pm.mode} style={{ marginTop: 10 }}>
                      <View style={styles.rowBetween}>
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }}>{pm.mode}</Text>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                          {formatMoney(pm.amount, settings, stealth)} ({Number(pm.sharePct || 0).toFixed(0)}%)
                        </Text>
                      </View>
                      <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                        <View style={[styles.fill, { width: `${Math.min(100, Number(pm.sharePct || 0))}%`, backgroundColor: theme.indigo }]} />
                      </View>
                    </View>
                  ))
                )}
              </Card>

              <Card theme={theme} style={isDesktop ? { flex: 1, minWidth: 0 } : undefined}>
                <SectionHeader title="Top Merchants in Period" subtitle="Highest debit recipients" theme={theme} />
                {(report.topMerchants || []).length === 0 ? (
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>No merchant data in this period.</Text>
                ) : (
                  (report.topMerchants || []).map((m, i) => (
                    <View key={`${m.merchant}-${i}`} style={{ marginTop: 10 }}>
                      <View style={styles.rowBetween}>
                        <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text, flex: 1 }} numberOfLines={1}>
                          {i + 1}. {m.merchant}
                        </Text>
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text, fontVariant: ['tabular-nums'] }}>
                          {formatMoney(m.amount, settings, stealth)} ({Number(m.sharePct || 0).toFixed(0)}%)
                        </Text>
                      </View>
                      <View style={[styles.track, { backgroundColor: theme.surfaceAlt, marginTop: 5 }]}>
                        <View style={[styles.fill, { width: `${Math.min(100, Number(m.sharePct || 0))}%`, backgroundColor: theme.amber }]} />
                      </View>
                    </View>
                  ))
                )}
              </Card>
            </View>
          ) : null}

          {/* 6. Transaction Ledger */}
          <Card theme={theme}>
            <SectionHeader
              title={`Transaction Ledger (${report.transactionCount} records)`}
              subtitle="Same chronological ledger exported to PDF & Excel"
              actionLabel={
                (report.transactions || []).length > 15
                  ? showAllTx
                    ? 'Show top 15'
                    : `Show all (${(report.transactions || []).length})`
                  : undefined
              }
              onAction={() => setShowAllTx((v) => !v)}
              theme={theme}
            />
            {txList.length === 0 ? (
              <Text style={{ fontSize: 12, color: theme.textMuted }}>No transactions in this period.</Text>
            ) : (
              txList.map((tx, idx) => {
                const isInv = tx.type === 'Investment';
                return (
                  <View
                    key={`${tx.id || idx}`}
                    style={[
                      styles.tableRow,
                      { borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: theme.border },
                    ]}
                  >
                    <View style={{ flex: 1.5, minWidth: 0 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                        {tx.merchant || tx.description || tx.category}
                      </Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
                        {tx.date} • {tx.category}{tx.paymentMode ? ` • ${tx.paymentMode}` : ''}
                      </Text>
                    </View>
                    <Badge label={isInv ? 'Invest' : 'Expense'} tone={isInv ? 'success' : 'danger'} theme={theme} />
                    <Text
                      style={{
                        minWidth: 82,
                        textAlign: 'right',
                        fontSize: 13,
                        fontWeight: '800',
                        color: isInv ? theme.emerald : theme.text,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {formatMoney(tx.amount, settings, stealth)}
                    </Text>
                  </View>
                );
              })
            )}
          </Card>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topControlHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  sectionTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
  filterKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, marginBottom: 6 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 7, borderRadius: RADII.pill, borderWidth: 1 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateInput: { borderWidth: 1, borderRadius: RADII.md, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12.5, fontWeight: '700' },
  rowGrid: { flexDirection: 'row' },
  rowPair: { flex: 1, flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  stackedTrack: { height: 12, borderRadius: 99, flexDirection: 'row', overflow: 'hidden', gap: 2 },
  lockBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: RADII.md, borderWidth: 1 },
  track: { height: 7, borderRadius: 99, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 99 },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
});
