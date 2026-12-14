import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { CategoryBadge } from '../components/CategoryBadge';
import { AreaTrendChart, SemiGauge } from '../components/Charts';
import { FinleyLogo } from '../components/ui/FinleyLogo';
import { buildRichAnalytics } from '../utils/analytics';
import { isNativeSmsSupported } from '../services/smsAutoReader';
import { formatLocalTxTimestamp, formatMoney, formatMonthLabel, getDaysInMonth, getShortMonthName } from '../utils/format';
import { RADII, useResponsive, webCursor } from '../theme';
import { AppButton, Badge, Card, EmptyState, SectionHeader } from '../components/ui/AppPrimitives';

export function HomeScreen({
  theme,
  data,
  monthKey,
  onChangeMonth,
  stealth,
  onToggleStealth,
  refreshing,
  onRefresh,
  onOpenAdd,
  onOpenLedger,
  onOpenInsights,
  onOpenQuickSetup,
  autoSmsEnabled,
  onEnableAutoSms,
  onScanSmsNow,
  onReadClipboardSms,
  onOpenGuide,
  onStartTour,
  onOpenSubscriptions,
  onOpenCategoriesModal,
}) {
  const [filterMode, setFilterMode] = useState('All');
  const [expandedCat, setExpandedCat] = useState(null);
  const [showEmptyCats, setShowEmptyCats] = useState(false);
  const [showSurplusInfo, setShowSurplusInfo] = useState(false);
  const [showHealthInfo, setShowHealthInfo] = useState(false);
  const { isDesktop, isTablet, isWide, padX, gridGap } = useResponsive();

  const { summary, settings, transactions } = data;
  const subCurrent = data.subscription?.current || {};
  const recurringSummary = data.recurringSummary || {};
  const recurringCount = (data.recurringSubscriptions || []).filter((x) => x.active).length;
  const analytics = useMemo(() => buildRichAnalytics(data), [data]);

  const activeTx = useMemo(() => transactions.filter((t) => !t.deleted), [transactions]);
  const totalTxCount = activeTx.length;
  const expenseTxCount = useMemo(() => activeTx.filter((t) => t.type === 'Expense').length, [activeTx]);
  const investTxCount = useMemo(() => activeTx.filter((t) => t.type === 'Investment').length, [activeTx]);

  const statusMeta = (status) => {
    if (status === 'OVER_BUDGET') return { color: theme.rose, bg: theme.roseSoft, tone: 'danger', label: 'Over Budget' };
    if (status === 'NEAR_LIMIT') return { color: theme.amber, bg: theme.amberSoft, tone: 'warning', label: 'Near Limit' };
    if (status === 'BELOW_TARGET') return { color: theme.amber, bg: theme.amberSoft, tone: 'warning', label: 'Pending SIP' };
    if (status === 'TARGET_MET') return { color: theme.emerald, bg: theme.emeraldSoft, tone: 'success', label: 'Target Met' };
    return { color: theme.emerald, bg: theme.emeraldSoft, tone: 'success', label: 'On Track' };
  };

  const matchingTypeCategories = useMemo(() => {
    let list = summary.categories;
    if (filterMode === 'Expense') list = list.filter((c) => c.type === 'Expense');
    else if (filterMode === 'Investment') list = list.filter((c) => c.type === 'Investment');
    else if (filterMode === 'Alert') {
      list = list.filter((c) => c.status === 'OVER_BUDGET' || c.status === 'NEAR_LIMIT');
    }
    return list;
  }, [summary.categories, filterMode]);

  const filteredCategories = useMemo(() => {
    if (!showEmptyCats && filterMode !== 'Alert') {
      return matchingTypeCategories.filter((c) => c.actual > 0 || c.budget > 0);
    }
    return matchingTypeCategories;
  }, [matchingTypeCategories, filterMode, showEmptyCats]);

  const hasHiddenEmptyCats =
    filterMode !== 'Alert' && filteredCategories.length < matchingTypeCategories.length;

  const burnMeta = useMemo(() => {
    const budget = Math.max(0, analytics.totalExpenseBudget || summary.salary);
    const [yr, mo] = String(monthKey || '').split('-').map(Number);
    const daysInMonth = getDaysInMonth(monthKey);
    const shortMonth = getShortMonthName(monthKey);
    const monthPrefix = `${yr}-${String(mo).padStart(2, '0')}-`;
    const now = new Date();
    const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const isCurrentMonth = monthKey === curMonthKey;
    const isFutureMonth = monthKey > curMonthKey;
    const cutoffDay = isCurrentMonth ? now.getDate() : isFutureMonth ? 0 : daysInMonth;

    const dailyBuckets = new Array(daysInMonth + 1).fill(0);
    for (const t of transactions) {
      if (t.deleted || t.type !== 'Expense') continue;
      const dateStr = String(t.date || '');
      if (yr && mo && !dateStr.startsWith(monthPrefix)) continue;
      const dayNum = Number(dateStr.slice(8, 10));
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        dailyBuckets[dayNum] += Number(t.myShareAmount ?? t.amount ?? 0);
      }
    }

    const intermediateTicks = daysInMonth <= 28 ? [5, 10, 15, 20] : [5, 10, 15, 20, 25];
    const tickSet = new Set([1, ...intermediateTicks, daysInMonth]);
    const dailyCap = budget > 0 ? Math.round(budget / daysInMonth) : 0;
    let runningTotal = 0;

    const series = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const hasOccurred = day <= cutoffDay;
      const daySpend = Math.round(dailyBuckets[day]);
      if (hasOccurred) runningTotal += daySpend;

      const isToday = isCurrentMonth && day === cutoffDay;
      const nearToday =
        isCurrentMonth &&
        cutoffDay >= 1 &&
        day !== 1 &&
        day !== daysInMonth &&
        Math.abs(day - cutoffDay) <= 2;

      let tickLabel = '';
      if (isToday) {
        tickLabel = 'Today';
      } else if (tickSet.has(day) && !nearToday) {
        tickLabel = day === 1 || day === daysInMonth ? `${day} ${shortMonth}` : String(day);
      }

      series.push({
        day,
        label: isToday ? 'Today' : `${day} ${shortMonth}`,
        tooltipLabel: isToday ? `${day} ${shortMonth} • Today` : `${day} ${shortMonth}`,
        tickLabel,
        actual: hasOccurred ? runningTotal : null,
        daily: hasOccurred ? daySpend : null,
        pace: Math.round((budget * day) / daysInMonth),
        dailyPace: dailyCap > 0 ? dailyCap : null,
      });
    }

    const latestDefinedIdx = series.reduce((acc, row, idx) => (row.actual !== null ? idx : acc), 0);
    const latestActual = series[latestDefinedIdx]?.actual ?? 0;
    const latestPace = series[latestDefinedIdx]?.pace ?? 0;

    let tone = 'success';
    let color = theme.emerald;
    let statusLabel = 'On track';

    if (budget <= 0) {
      statusLabel = 'No budget target set';
    } else if (latestActual > budget) {
      tone = 'danger';
      color = theme.rose;
      statusLabel = `Over budget by ${formatMoney(latestActual - budget, settings, stealth)}`;
    } else if (latestActual > latestPace) {
      tone = 'warning';
      color = theme.amber;
      statusLabel = `Ahead of pace (+${formatMoney(latestActual - latestPace, settings, stealth)})`;
    } else {
      statusLabel = `${formatMoney(Math.max(0, latestPace - latestActual), settings, stealth)} under pace`;
    }

    return {
      series,
      budget,
      daysInMonth,
      shortMonth,
      defaultIdx: latestDefinedIdx,
      tone,
      color,
      statusLabel,
    };
  }, [transactions, analytics.totalExpenseBudget, summary.salary, monthKey, settings, stealth, theme.emerald, theme.rose, theme.amber]);

  const recentTx = useMemo(
    () =>
      [...activeTx]
        .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 5),
    [activeTx]
  );

  const alertCount = summary.categories.filter(
    (c) => c.status === 'OVER_BUDGET' || c.status === 'NEAR_LIMIT'
  ).length;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingHorizontal: padX, paddingTop: isWide ? 20 : 12, paddingBottom: isWide ? 36 : 96 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
    >
      {/* Mobile Header (hidden on Desktop/Tablet where AppShell provides persistent top bar & sidebar) */}
      {!isWide ? (
        <View style={styles.mobileTopBar}>
          <View style={styles.brandRow}>
            <FinleyLogo size={34} />
            <View>
              <Text style={[styles.brandText, { color: theme.text }]}>Finley</Text>
              <Text style={[styles.subText, { color: theme.textMuted }]}>Home</Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <View style={[styles.monthPill, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChangeMonth(-1);
                }}
                hitSlop={8}
              >
                <Ionicons name="chevron-back" size={15} color={theme.text} />
              </Pressable>
              <Text style={[styles.monthText, { color: theme.text }]}>{formatMonthLabel(monthKey)}</Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChangeMonth(1);
                }}
                hitSlop={8}
              >
                <Ionicons name="chevron-forward" size={15} color={theme.text} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onToggleStealth();
              }}
              style={[styles.iconBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Ionicons name={stealth ? 'eye-off-outline' : 'eye-outline'} size={16} color={theme.text} />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onOpenGuide?.();
              }}
              style={[styles.iconBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
            >
              <Ionicons name="help-circle-outline" size={17} color={theme.primary} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Quick Setup & Live Guided Tour Prompt when user hasn't finished initial setup */}
      {(!data.user?.quickSetupDone || Number(settings?.MonthlySalary || 0) <= 0 || activeTx.length === 0) ? (
        <Card
          theme={theme}
          padding={16}
          style={{
            borderColor: theme.primary,
            backgroundColor: theme.primarySoft,
            marginBottom: gridGap,
          }}
        >
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Badge label="QUICK SETUP & TOUR" tone="primary" icon="flash" theme={theme} style={{ alignSelf: 'flex-start', marginBottom: 6 }} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>
                {Number(settings?.MonthlySalary || 0) <= 0
                  ? 'Set your monthly income & budget targets'
                  : 'Complete your Finley walkthrough'}
              </Text>
              <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 3, lineHeight: 17 }}>
                Takes 30 seconds — follow the live screen-by-screen tour or open setup directly.
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            <Badge
              label={Number(settings?.MonthlySalary || 0) > 0 ? '✓ Income Set' : '1. Set Income'}
              tone={Number(settings?.MonthlySalary || 0) > 0 ? 'success' : 'neutral'}
              theme={theme}
            />
            <Badge
              label={activeTx.length > 0 ? '✓ First Entry' : '2. Add Entry'}
              tone={activeTx.length > 0 ? 'success' : 'neutral'}
              theme={theme}
            />
            <Badge
              label={autoSmsEnabled ? '✓ Auto SMS' : '3. Alerts / SMS'}
              tone={autoSmsEnabled ? 'success' : 'neutral'}
              theme={theme}
            />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {Number(settings?.MonthlySalary || 0) <= 0 || !data.user?.quickSetupDone ? (
              <AppButton
                title="Start Setup"
                icon="flash-outline"
                size="sm"
                onPress={onOpenQuickSetup}
                theme={theme}
              />
            ) : null}
            {onStartTour ? (
              <AppButton
                title="Walk Me Through"
                icon="navigate-outline"
                variant="secondary"
                size="sm"
                onPress={() => onStartTour(Number(settings?.MonthlySalary || 0) <= 0 ? 0 : 1)}
                theme={theme}
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      {/* Native Android Auto-SMS Status Banner (shown only on Android when needed) */}
      {isNativeSmsSupported() ? (
        <View style={[styles.stripGrid, { marginBottom: gridGap }]}>
          <Card
            theme={theme}
            padding={14}
            style={{
              backgroundColor: autoSmsEnabled ? theme.emeraldSoft : theme.surface,
              borderColor: autoSmsEnabled ? theme.emerald : theme.primary,
            }}
          >
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                  {autoSmsEnabled ? 'Auto SMS Capture Active' : 'Enable Automatic SMS Tracking'}
                </Text>
                <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }} numberOfLines={2}>
                  {autoSmsEnabled
                    ? 'Auto-logs debit amounts, merchants, categories & time.'
                    : 'Auto-saves bank/UPI debits or paste copied SMS directly.'}
                </Text>
              </View>
              {autoSmsEnabled ? (
                <AppButton title="Scan" variant="emerald" size="sm" onPress={onScanSmsNow} theme={theme} />
              ) : (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <AppButton title="Clipboard" variant="soft" size="sm" onPress={onReadClipboardSms} theme={theme} />
                  <AppButton title="Enable" variant="primary" size="sm" onPress={onEnableAutoSms} theme={theme} />
                </View>
              )}
            </View>
          </Card>
        </View>
      ) : null}

      {/* Bento Row 1: Safe-to-Spend Hero + Spend Burn Area Chart */}
      <View style={[isDesktop ? styles.bentoRow : undefined, { gap: gridGap, marginBottom: gridGap }]}>
        <Card theme={theme} style={isDesktop ? { flex: 1.02 } : { marginBottom: gridGap }}>
          <View style={styles.heroSplit}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Badge
                label="SAFE TO SPEND TODAY"
                tone="success"
                icon="pulse"
                theme={theme}
                style={{ alignSelf: 'flex-start', marginBottom: 8 }}
              />
              <Text style={[styles.heroValue, { color: theme.text }]}>
                {formatMoney(summary.safeToSpendToday, settings, stealth)}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
                  {summary.daysRemaining} days remaining • Surplus {formatMoney(summary.left, settings, stealth)}
                </Text>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setShowSurplusInfo((v) => !v);
                  }}
                  hitSlop={8}
                  style={webCursor}
                >
                  <Ionicons name="information-circle-outline" size={14} color={theme.textMuted} />
                </Pressable>
              </View>
              {showSurplusInfo ? (
                <Text style={{ fontSize: 11, color: theme.textSubtle, marginTop: 4, lineHeight: 15 }}>
                  Surplus = Income ({formatMoney(summary.salary, settings, stealth)}) − Expenses ({formatMoney(summary.totalSpent, settings, stealth)}) − Invested ({formatMoney(summary.totalInvested, settings, stealth)})
                  {analytics.totalExpenseBudget > 0 && summary.totalSpent > analytics.totalExpenseBudget
                    ? ` • Over envelope cap by ${formatMoney(summary.totalSpent - analytics.totalExpenseBudget, settings, stealth)}`
                    : ''}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setShowHealthInfo((v) => !v);
              }}
              style={webCursor}
            >
              <SemiGauge
                value={analytics.healthScore}
                max={100}
                size={112}
                strokeWidth={10}
                color={analytics.healthScore >= 70 ? theme.emerald : analytics.healthScore >= 45 ? theme.amber : theme.rose}
                trackColor={theme.surfaceAlt}
                label={`${analytics.healthScore}`}
                subLabel="HEALTH ⓘ"
                textColor={theme.text}
                mutedColor={theme.textMuted}
              />
            </Pressable>
          </View>
          {showHealthInfo && analytics.healthBreakdown ? (
            <Text style={{ fontSize: 11, color: theme.textSubtle, marginBottom: 10, lineHeight: 16 }}>
              Health Score: Net Savings {analytics.healthBreakdown.savingsScore}/{analytics.healthBreakdown.savingsMax} • Budget {analytics.healthBreakdown.budgetScore}/{analytics.healthBreakdown.budgetMax} • Investing {analytics.healthBreakdown.investingScore}/{analytics.healthBreakdown.investingMax} • Tracking {analytics.healthBreakdown.trackingScore}/{analytics.healthBreakdown.trackingMax}
            </Text>
          ) : null}

          <View style={[styles.insetBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
            <View style={styles.insetCell}>
              <Text style={[styles.insetLabel, { color: theme.textMuted }]}>MONTHLY INCOME</Text>
              <Text style={[styles.insetVal, { color: theme.text }]}>
                {formatMoney(summary.salary, settings, stealth)}
              </Text>
            </View>
            <View style={styles.insetCell}>
              <Text style={[styles.insetLabel, { color: theme.textMuted }]}>TOTAL EXPENSES</Text>
              <Text style={[styles.insetVal, { color: theme.rose }]}>
                {formatMoney(summary.totalSpent, settings, stealth)} ({summary.spentPercent}%)
              </Text>
            </View>
            <View style={styles.insetCell}>
              <Text style={[styles.insetLabel, { color: theme.textMuted }]}>INVESTED</Text>
              <Text style={[styles.insetVal, { color: theme.emerald }]}>
                {formatMoney(summary.totalInvested, settings, stealth)} ({summary.investedPercent}%)
              </Text>
            </View>
            <View style={styles.insetCell}>
              <Text style={[styles.insetLabel, { color: theme.textMuted }]}>EOM FORECAST</Text>
              <Text style={[styles.insetVal, { color: theme.primary }]}>
                {formatMoney(analytics.projectedMonthSpend, settings, stealth)}
              </Text>
            </View>
          </View>
        </Card>

        <Card theme={theme} style={isDesktop ? { flex: 1.18 } : undefined}>
          <SectionHeader
            title="Spend Pace vs Budget"
            actionLabel="Insights"
            onAction={onOpenInsights}
            theme={theme}
          />
          <View style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <Badge label={burnMeta.statusLabel} tone={burnMeta.tone} theme={theme} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
              1–{burnMeta.daysInMonth} {burnMeta.shortMonth} ({burnMeta.daysInMonth}d)
              {burnMeta.budget > 0 ? ` • Cap ${formatMoney(burnMeta.budget, settings, stealth)}` : ''}
            </Text>
          </View>
          <AreaTrendChart
            data={burnMeta.series}
            primaryKey="actual"
            dailyKey="daily"
            secondaryKey={burnMeta.budget > 0 ? 'pace' : undefined}
            primaryColor={theme.emerald}
            breachColor={burnMeta.budget > 0 ? theme.rose : undefined}
            dailyColor={theme.sky}
            secondaryColor={theme.indigo}
            primaryLabel="Total"
            dailyLabel="Daily"
            secondaryLabel="Pace"
            straightSecondary
            showYAxis
            showChartModeToggle
            defaultSelectedIdx={burnMeta.defaultIdx}
            theme={theme}
            settings={settings}
            stealth={stealth}
          />
        </Card>
      </View>

      {/* Compact Filter Tab Bar */}
      <View
        style={[
          styles.filterTabBar,
          { backgroundColor: theme.surface, borderColor: theme.border, marginBottom: gridGap + 2 },
          theme.shadow,
        ]}
      >
        {[
          {
            key: 'All',
            label: isWide ? 'All Entries' : 'All',
            count: totalTxCount,
            icon: 'layers-outline',
            color: theme.primary,
            soft: theme.primarySoft,
          },
          {
            key: 'Expense',
            label: isWide ? 'Expenses' : 'Expense',
            count: expenseTxCount,
            icon: 'arrow-up-circle-outline',
            color: theme.indigo,
            soft: theme.indigoSoft,
          },
          {
            key: 'Investment',
            label: isWide ? 'Investing' : 'Invest',
            count: investTxCount,
            icon: 'trending-up-outline',
            color: theme.emerald,
            soft: theme.emeraldSoft,
          },
          {
            key: 'Alert',
            label: 'Alerts',
            count: alertCount,
            icon: 'warning-outline',
            color: alertCount > 0 ? theme.rose : theme.textMuted,
            soft: alertCount > 0 ? theme.roseSoft : theme.surfaceAlt,
          },
        ].map((tabItem) => {
          const active = filterMode === tabItem.key;
          return (
            <Pressable
              key={tabItem.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFilterMode(tabItem.key);
              }}
              style={({ hovered }) => [
                styles.filterTabItem,
                {
                  backgroundColor: active
                    ? tabItem.soft
                    : hovered
                      ? theme.surfaceAlt
                      : 'transparent',
                  borderColor: active ? `${tabItem.color}40` : 'transparent',
                  paddingHorizontal: isWide ? 10 : 5,
                },
                webCursor,
              ]}
            >
              {isWide ? (
                <Ionicons
                  name={tabItem.icon}
                  size={15}
                  color={active ? tabItem.color : theme.textMuted}
                />
              ) : null}
              <Text
                style={[
                  styles.filterTabLabel,
                  {
                    color: active ? tabItem.color : theme.textMuted,
                    fontWeight: active ? '800' : '700',
                    fontSize: isWide ? 12.5 : 11.5,
                  },
                ]}
                numberOfLines={1}
              >
                {tabItem.label}
              </Text>
              <View
                style={[
                  styles.filterTabCount,
                  { backgroundColor: active ? tabItem.color : theme.surfaceAlt },
                ]}
              >
                <Text
                  style={[
                    styles.filterTabCountText,
                    { color: active ? '#FFFFFF' : theme.text },
                  ]}
                >
                  {tabItem.count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Quick Manage Pills: Categories & Recurring Bills */}
      {!isWide ? (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: gridGap }}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenCategoriesModal?.();
            }}
            style={({ hovered }) => [
              {
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                paddingHorizontal: 10,
                borderRadius: RADII.md,
                backgroundColor: hovered ? theme.surfaceHover : theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
              },
              webCursor,
            ]}
          >
            <Ionicons name="pricetags-outline" size={14} color={theme.indigo} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }} numberOfLines={1}>
              Categories &amp; Channels
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenSubscriptions?.('recurring');
            }}
            style={({ hovered }) => [
              {
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                paddingHorizontal: 10,
                borderRadius: RADII.md,
                backgroundColor: hovered ? theme.surfaceHover : theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
              },
              webCursor,
            ]}
          >
            <Ionicons name="repeat-outline" size={14} color={theme.emerald} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }} numberOfLines={1}>
              Recurring ({recurringCount})
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Bento Row 2: Active Category Budgets + Recent Ledger Snapshot on Desktop */}
      <View style={[isDesktop ? [styles.bentoRow, { alignItems: 'flex-start' }] : { width: '100%' }, { gap: gridGap }]}>
        <View style={isDesktop ? { flex: 1.55, minWidth: 0 } : { width: '100%' }}>
          <SectionHeader
            title={filterMode === 'All' ? 'Budget Envelopes' : `${filterMode} Envelopes`}
            subtitle="Monthly burn & daily allowance"
            theme={theme}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {hasHiddenEmptyCats || showEmptyCats ? (
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setShowEmptyCats((v) => !v);
                    }}
                    style={webCursor}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                      {showEmptyCats ? 'Hide empty' : `Show all (${matchingTypeCategories.length})`}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={onOpenLedger} style={webCursor}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>View History ›</Text>
                </Pressable>
              </View>
            }
          />

          {filteredCategories.length === 0 ? (
            <EmptyState
              icon={filterMode === 'Alert' ? 'checkmark-done-circle-outline' : 'wallet-outline'}
              title={filterMode === 'Alert' ? 'All budgets are healthy' : 'No matching categories yet'}
              subtitle={
                filterMode === 'Alert'
                  ? 'No category has crossed its warning or limit threshold.'
                  : 'Log your first transaction or switch filters to see activity.'
              }
              actionLabel={filterMode === 'Alert' ? 'Show All Categories' : 'Log Transaction'}
              onAction={() => (filterMode === 'Alert' ? setFilterMode('All') : onOpenAdd())}
              theme={theme}
            />
          ) : (
            <View style={[isWide ? styles.catGridWide : undefined, { gap: gridGap }]}>
              {filteredCategories.map((c) => {
                const meta = statusMeta(c.status);
                const isOpen = expandedCat === c.category;
                const catTxs = transactions.filter((t) => !t.deleted && t.category === c.category).slice(0, 4);
                const dailyAllow = Math.max(0, Math.round(c.remaining / Math.max(1, summary.daysRemaining)));

                return (
                  <Card
                    key={c.category}
                    theme={theme}
                    padding={16}
                    style={isWide ? { width: isDesktop ? '48.6%' : '48.5%', flexGrow: 1 } : { marginBottom: 12 }}
                  >
                    <View style={styles.catHeader}>
                      <CategoryBadge name={c.category} icon={c.icon} size={42} iconSize={19} />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.catName, { color: theme.text }]} numberOfLines={1}>
                          {c.category}
                        </Text>
                        <View style={styles.catMetaRow}>
                          <Badge label={c.type.toUpperCase()} tone="neutral" theme={theme} />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: meta.color }}>
                            {c.percentUsed}% USED
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                          onOpenAdd();
                        }}
                        style={({ hovered }) => [
                          styles.quickAddIcon,
                          { backgroundColor: hovered ? theme.primarySoft : theme.surfaceAlt },
                          webCursor,
                        ]}
                      >
                        <Ionicons name="add" size={18} color={theme.primary} />
                      </Pressable>
                    </View>

                    <View style={[styles.barTrack, { backgroundColor: theme.surfaceAlt }]}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${Math.min(100, c.percentUsed)}%`, backgroundColor: meta.color },
                        ]}
                      />
                    </View>

                    <View style={[styles.insetBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, marginTop: 12 }]}>
                      <View style={styles.insetCell}>
                        <Text style={[styles.insetLabel, { color: theme.textMuted }]}>ACTUAL</Text>
                        <Text style={[styles.insetVal, { color: theme.text }]}>
                          {formatMoney(c.actual, settings, stealth)}
                        </Text>
                      </View>
                      <View style={styles.insetCell}>
                        <Text style={[styles.insetLabel, { color: theme.textMuted }]}>BUDGET</Text>
                        <Text style={[styles.insetVal, { color: theme.text }]}>
                          {formatMoney(c.budget, settings, stealth)}
                        </Text>
                      </View>
                      <View style={styles.insetCell}>
                        <Text style={[styles.insetLabel, { color: theme.textMuted }]}>
                          {c.type === 'Investment'
                            ? c.remaining >= 0
                              ? 'TO TARGET'
                              : 'EXTRA INVESTED'
                            : c.remaining >= 0
                              ? 'REMAINING'
                              : 'OVERSPENT'}
                        </Text>
                        <Text
                          style={[
                            styles.insetVal,
                            {
                              color:
                                c.type === 'Investment'
                                  ? c.remaining >= 0
                                    ? theme.text
                                    : theme.emerald
                                  : c.remaining >= 0
                                    ? theme.emerald
                                    : theme.rose,
                            },
                          ]}
                        >
                          {formatMoney(Math.abs(c.remaining), settings, stealth)}
                        </Text>
                      </View>
                      <View style={styles.insetCell}>
                        <Text style={[styles.insetLabel, { color: theme.textMuted }]}>DAILY PACE</Text>
                        <Text style={[styles.insetVal, { color: theme.text }]}>
                          {formatMoney(dailyAllow, settings, stealth)}/d
                        </Text>
                      </View>
                    </View>

                    <View style={styles.catFooter}>
                      <Badge label={meta.label} tone={meta.tone} theme={theme} />
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setExpandedCat((prev) => (prev === c.category ? null : c.category));
                        }}
                        style={({ hovered }) => [
                          styles.detailsBtn,
                          {
                            backgroundColor: hovered ? theme.surfaceAlt : theme.bg,
                            borderColor: theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={[styles.detailsBtnText, { color: theme.text }]}>
                          {isOpen ? 'Hide Entries' : `Entries (${catTxs.length})`}
                        </Text>
                      </Pressable>
                    </View>

                    {isOpen ? (
                      <View style={[styles.expandBox, { borderTopColor: theme.border }]}>
                        {catTxs.length === 0 ? (
                          <Text style={{ fontSize: 12, color: theme.textMuted }}>No transactions logged yet.</Text>
                        ) : (
                          catTxs.map((tx) => {
                            const isInv =
                              tx.type === 'Investment' ||
                              summary.categories.find((cat) => cat.category === tx.category)?.type === 'Investment';
                            return (
                              <View key={tx.id} style={styles.expandRow}>
                                <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1 }} numberOfLines={1}>
                                  {tx.date} • {tx.merchant || tx.description || tx.paymentMode}
                                </Text>
                                <Text
                                  style={{
                                    fontSize: 12,
                                    fontWeight: '800',
                                    color: isInv ? theme.emerald : theme.text,
                                    fontVariant: ['tabular-nums'],
                                  }}
                                >
                                  {isInv ? '+' : ''}
                                  {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                                </Text>
                              </View>
                            );
                          })
                        )}
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          )}
        </View>

        {/* Recent Activity Rail (Right side on Desktop, bottom on Mobile/Tablet) */}
        <View style={isDesktop ? { flex: 0.72, minWidth: 290 } : { width: '100%', marginTop: isTablet ? 16 : 8 }}>
          <SectionHeader
            title="Recent Activity"
            subtitle="Latest synchronized entries"
            actionLabel="View All"
            onAction={onOpenLedger}
            theme={theme}
          />
          <Card theme={theme} padding={14}>
            {recentTx.length === 0 ? (
              <EmptyState
                icon="receipt-outline"
                title="No transactions yet"
                subtitle="Tap New Transaction to record an expense or investment."
                actionLabel="Add Entry"
                onAction={onOpenAdd}
                theme={theme}
                style={{ borderWidth: 0, paddingVertical: 18 }}
              />
            ) : (
              <View style={{ gap: 2 }}>
                {recentTx.map((tx, idx) => {
                  const isInv =
                    tx.type === 'Investment' ||
                    summary.categories.find((c) => c.category === tx.category)?.type === 'Investment';
                  return (
                  <Pressable
                    key={tx.id}
                    onPress={onOpenLedger}
                    style={({ hovered }) => [
                      styles.recentRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                      hovered && { backgroundColor: theme.surfaceHover },
                      webCursor,
                    ]}
                  >
                    <CategoryBadge
                      name={tx.category}
                      icon={summary.categories.find((c) => c.category === tx.category)?.icon}
                      size={34}
                      iconSize={15}
                    />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                        {tx.merchant || tx.category}
                      </Text>
                      <Text style={{ fontSize: 11, color: theme.textSubtle }} numberOfLines={1}>
                        {tx.category} • {formatLocalTxTimestamp(tx).date}{formatLocalTxTimestamp(tx).time ? ` ${formatLocalTxTimestamp(tx).time}` : ''} • {tx.paymentMode}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '800',
                        color: isInv ? theme.emerald : theme.text,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {isInv ? '+' : ''}
                      {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                    </Text>
                  </Pressable>
                  );
                })}
              </View>
            )}
          </Card>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mobileTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logoDot: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontSize: 17, fontWeight: '900', lineHeight: 19 },
  subText: { fontSize: 10, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
  },
  monthText: { fontSize: 12, fontWeight: '700' },
  iconBtn: { width: 34, height: 34, borderRadius: 99, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  stripGrid: { flexDirection: 'column' },
  stripIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  bentoRow: { flexDirection: 'row', alignItems: 'stretch' },
  heroSplit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  heroValue: { fontSize: 31, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  insetBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 13,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
  },
  insetCell: { width: '50%', paddingRight: 8 },
  insetLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  insetVal: { fontSize: 14, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] },
  filterTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  filterTabItem: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  filterTabLabel: { letterSpacing: -0.1 },
  filterTabCount: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 99,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabCountText: {
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  catGridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  catHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  catName: { fontSize: 15, fontWeight: '800' },
  catMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  quickAddIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  barTrack: { height: 7, borderRadius: 99, overflow: 'hidden' },
  barFill: { height: 7, borderRadius: 99 },
  catFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  detailsBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9, borderWidth: 1 },
  detailsBtnText: { fontSize: 12, fontWeight: '700' },
  expandBox: { borderTopWidth: 1, marginTop: 12, paddingTop: 10, gap: 7 },
  expandRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  recentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 8 },
});
