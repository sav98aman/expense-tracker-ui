import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { CategoryBadge } from '../components/CategoryBadge';
import { AreaTrendChart, SemiGauge } from '../components/Charts';
import { buildRichAnalytics } from '../utils/analytics';
import { isNativeSmsSupported } from '../services/smsAutoReader';
import { formatMoney, formatMonthLabel } from '../utils/format';

export function HomeScreen({
  theme,
  onToggleTheme,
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
  autoSmsEnabled,
  onEnableAutoSms,
  onScanSmsNow,
  onReadClipboardSms,
  onOpenGuide,
}) {
  const [filterMode, setFilterMode] = useState('All');
  const [expandedCat, setExpandedCat] = useState(null);
  const [showEmptyCats, setShowEmptyCats] = useState(false);
  const { summary, settings, transactions } = data;
  const analytics = useMemo(() => buildRichAnalytics(data), [data]);

  const activeTx = useMemo(() => transactions.filter((t) => !t.deleted), [transactions]);
  const totalTxCount = activeTx.length;
  const expenseTxCount = useMemo(() => activeTx.filter((t) => t.type === 'Expense').length, [activeTx]);
  const investTxCount = useMemo(() => activeTx.filter((t) => t.type === 'Investment').length, [activeTx]);

  const statusMeta = (status) => {
    if (status === 'OVER_BUDGET') return { color: theme.rose, bg: theme.roseSoft, label: '✕ Over Budget' };
    if (status === 'NEAR_LIMIT') return { color: theme.amber, bg: theme.amberSoft, label: '! Near Limit' };
    if (status === 'BELOW_TARGET') return { color: theme.amber, bg: theme.amberSoft, label: '• Pending SIP' };
    if (status === 'TARGET_MET') return { color: theme.emerald, bg: theme.emeraldSoft, label: '✓ Target Met' };
    return { color: theme.emerald, bg: theme.emeraldSoft, label: '✓ On Track' };
  };

  const filteredCategories = useMemo(() => {
    let list = summary.categories;
    if (filterMode === 'Expense') list = list.filter((c) => c.type === 'Expense');
    else if (filterMode === 'Investment') list = list.filter((c) => c.type === 'Investment');
    else if (filterMode === 'Alert') {
      list = list.filter((c) => c.status === 'OVER_BUDGET' || c.status === 'NEAR_LIMIT');
    }
    if (!showEmptyCats && filterMode !== 'Alert') {
      list = list.filter((c) => c.actual > 0 || c.budget > 0);
    }
    return list;
  }, [summary.categories, filterMode, showEmptyCats]);

  const burnSeries = useMemo(() => {
    const budget = Math.max(0, analytics.totalExpenseBudget || summary.salary);
    const checkpoints = [5, 10, 15, 20, 25, 30];
    return checkpoints.map((day) => {
      const actual = transactions
        .filter((t) => !t.deleted && t.type === 'Expense' && Number(t.date.slice(8, 10)) <= day)
        .reduce((s, t) => s + Number(t.myShareAmount ?? t.amount), 0);
      return {
        label: `D${day}`,
        actual,
        pace: Math.round((budget * day) / 30),
      };
    });
  }, [transactions, analytics.totalExpenseBudget, summary.salary]);

  const alertCount = summary.categories.filter((c) => c.status === 'OVER_BUDGET' || c.status === 'NEAR_LIMIT').length;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
    >
      {/* Header */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={[styles.logoDot, { backgroundColor: theme.primary }]}>
            <Ionicons name="wallet" size={16} color="#fff" />
          </View>
          <View>
            <Text style={[styles.brandText, { color: theme.text }]}>Finley</Text>
            <Text style={[styles.subText, { color: theme.textMuted }]}>
              {(data.user?.role || 'user').toUpperCase()} • Dashboard
            </Text>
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
              onToggleTheme();
            }}
            style={[styles.iconBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Ionicons
              name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
              size={16}
              color={theme.text}
            />
          </Pressable>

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

      {/* Auto-SMS Quick Status / Activation Banner */}
      {isNativeSmsSupported() ? (
        <View
          style={[
            styles.card,
            {
              backgroundColor: autoSmsEnabled ? theme.emeraldSoft : theme.surface,
              borderColor: autoSmsEnabled ? theme.emerald : theme.primary,
              padding: 12,
              marginBottom: 10,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                {autoSmsEnabled ? 'Auto SMS Tracking Active' : 'Enable Automatic SMS Expense Tracking'}
              </Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2, lineHeight: 15 }}>
                {autoSmsEnabled
                  ? 'Captures amount deducted, where, why & timing from bank alerts.'
                  : 'Auto-saves money deducted, merchant (where), category (why) & time.'}
              </Text>
            </View>
            {autoSmsEnabled ? (
              <Pressable
                onPress={onScanSmsNow}
                style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.emerald }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>Scan</Text>
              </Pressable>
            ) : (
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  onPress={onReadClipboardSms}
                  style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.emeraldSoft, borderWidth: 1, borderColor: theme.emerald }}
                >
                  <Text style={{ color: theme.emerald, fontSize: 11, fontWeight: '800' }}>Clipboard</Text>
                </Pressable>
                <Pressable
                  onPress={onEnableAutoSms}
                  style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: theme.primary }}
                >
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>Enable</Text>
                </Pressable>
              </View>
            )}
          </View>
          {!autoSmsEnabled ? (
            <Text style={{ fontSize: 10, color: theme.textMuted, marginTop: 6 }}>
              Blocked by Android? Share any bank SMS to Finley or copy it &amp; tap Clipboard!
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Primary Cashflow Overview Card (paper-trade Card + Inset 2x2 Grid) */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
        <View style={styles.heroSplit}>
          <View style={{ flex: 1 }}>
            <View style={[styles.livePill, { backgroundColor: theme.emeraldSoft }]}>
              <View style={[styles.pulseDot, { backgroundColor: theme.emerald }]} />
              <Text style={[styles.liveText, { color: theme.emerald }]}>SAFE TO SPEND TODAY</Text>
            </View>
            <Text style={[styles.heroValue, { color: theme.text }]}>
              {formatMoney(summary.safeToSpendToday, settings, stealth)}
            </Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
              {summary.daysRemaining} days left • Surplus {formatMoney(summary.left, settings, stealth)}
            </Text>
          </View>

          <SemiGauge
            value={analytics.healthScore}
            max={100}
            size={104}
            strokeWidth={9}
            color={theme.primary}
            trackColor={theme.surfaceAlt}
            label={`${analytics.healthScore}`}
            subLabel="HEALTH"
            textColor={theme.text}
            mutedColor={theme.textMuted}
          />
        </View>

        <View style={[styles.insetBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <View style={styles.insetCell}>
            <Text style={[styles.insetLabel, { color: theme.textMuted }]}>INCOME</Text>
            <Text style={[styles.insetVal, { color: theme.text }]}>
              {formatMoney(summary.salary, settings, stealth)}
            </Text>
          </View>
          <View style={styles.insetCell}>
            <Text style={[styles.insetLabel, { color: theme.textMuted }]}>EXPENSES</Text>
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
      </View>

      {/* Interactive StatCard Strip (actual logged transaction counts) */}
      <View style={styles.statGrid}>
        {[
          { key: 'All', label: 'ALL ENTRIES', value: totalTxCount, tone: 'neutral' },
          { key: 'Expense', label: 'EXPENSES', value: expenseTxCount, tone: 'neutral' },
          { key: 'Investment', label: 'INVESTING', value: investTxCount, tone: 'up' },
          { key: 'Alert', label: 'ALERTS', value: alertCount, tone: alertCount > 0 ? 'warn' : 'neutral' },
        ].map((st) => {
          const active = filterMode === st.key;
          const isUp = st.tone === 'up';
          return (
            <Pressable
              key={st.key}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setFilterMode(st.key);
              }}
              style={[
                styles.statCard,
                {
                  backgroundColor: active ? theme.primarySoft : isUp ? theme.emeraldSoft : theme.surface,
                  borderColor: active ? theme.primary : isUp ? `${theme.emerald}45` : theme.border,
                },
              ]}
            >
              <View style={styles.statTop}>
                <Text style={[styles.statLabel, { color: theme.textMuted }]} numberOfLines={1}>
                  {st.label}
                </Text>
                {isUp ? <View style={[styles.pulseDot, { backgroundColor: theme.emerald }]} /> : null}
              </View>
              <Text
                style={[
                  styles.statVal,
                  { color: active ? theme.primary : isUp ? theme.emerald : st.tone === 'warn' ? theme.rose : theme.text },
                ]}
              >
                {st.value}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Burn Pace Interactive Chart */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={[styles.cardTitle, { color: theme.text }]}>Spend Pace vs Budget</Text>
            <Text style={{ fontSize: 11, color: theme.textMuted }}>Tap points to inspect cumulative burn</Text>
          </View>
          <Pressable
            onPress={onOpenInsights}
            style={[styles.detailsBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>Studio ›</Text>
          </Pressable>
        </View>
        <AreaTrendChart
          data={burnSeries}
          primaryKey="actual"
          secondaryKey="pace"
          primaryColor={theme.primary}
          secondaryColor={theme.indigo}
          theme={theme}
          settings={settings}
          stealth={stealth}
        />
      </View>

      {/* IPOCard-Style Category Cards */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {filterMode === 'All' ? 'Active Categories' : `${filterMode} Categories`}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setShowEmptyCats((v) => !v);
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
              {showEmptyCats ? 'Hide empty' : `All ${summary.categories.length}`}
            </Text>
          </Pressable>
          <Pressable onPress={onOpenLedger}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}>Full Ledger ›</Text>
          </Pressable>
        </View>
      </View>

      {filteredCategories.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, alignItems: 'center', paddingVertical: 22 }]}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.textMuted }}>
            {filterMode === 'Alert' ? 'No budget alerts right now.' : 'No entries logged here yet — tap + to add.'}
          </Text>
        </View>
      ) : null}

      {filteredCategories.map((c) => {
        const meta = statusMeta(c.status);
        const isOpen = expandedCat === c.category;
        const catTxs = transactions.filter((t) => t.category === c.category).slice(0, 3);
        const dailyAllow = Math.max(0, Math.round(c.remaining / Math.max(1, summary.daysRemaining)));

        return (
          <View
            key={c.category}
            style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}
          >
            {/* Card Header */}
            <View style={styles.catHeader}>
              <CategoryBadge name={c.category} icon={c.icon} size={42} iconSize={19} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.catName, { color: theme.text }]}>{c.category}</Text>
                <View style={styles.catMetaRow}>
                  <View style={[styles.boardTag, { backgroundColor: theme.surfaceAlt }]}>
                    <Text style={[styles.boardTagText, { color: theme.textMuted }]}>
                      {c.type.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>•</Text>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: meta.color }}>
                    {c.percentUsed}% USED
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  onOpenAdd();
                }}
                style={[styles.quickAddIcon, { backgroundColor: theme.surfaceAlt }]}
              >
                <Ionicons name="add" size={18} color={theme.primary} />
              </Pressable>
            </View>

            {/* Progress Track */}
            <View style={[styles.barTrack, { backgroundColor: theme.surfaceAlt }]}>
              <View
                style={[styles.barFill, { width: `${Math.min(100, c.percentUsed)}%`, backgroundColor: meta.color }]}
              />
            </View>

            {/* 2x2 Inset Metrics Box */}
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
                  {c.remaining >= 0 ? 'REMAINING' : 'OVERSPENT'}
                </Text>
                <Text style={[styles.insetVal, { color: c.remaining >= 0 ? theme.emerald : theme.rose }]}>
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

            {/* Card Footer: VerdictBadge + Details */}
            <View style={styles.catFooter}>
              <View style={[styles.verdictBadge, { backgroundColor: meta.bg, borderColor: `${meta.color}40` }]}>
                <Text style={[styles.verdictText, { color: meta.color }]}>{meta.label}</Text>
              </View>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setExpandedCat((prev) => (prev === c.category ? null : c.category));
                }}
                style={[styles.detailsBtn, { backgroundColor: theme.bg, borderColor: theme.border }]}
              >
                <Text style={[styles.detailsBtnText, { color: theme.text }]}>
                  {isOpen ? 'Hide' : 'Details'}
                </Text>
              </Pressable>
            </View>

            {isOpen ? (
              <View style={[styles.expandBox, { borderTopColor: theme.border }]}>
                {catTxs.length === 0 ? (
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>No transactions logged yet.</Text>
                ) : (
                  catTxs.map((tx) => (
                    <View key={tx.id} style={styles.expandRow}>
                      <Text style={{ fontSize: 12, color: theme.textMuted }}>
                        {tx.date} • {tx.description || tx.paymentMode}
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                        {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14, paddingTop: 12 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logoDot: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontSize: 17, fontWeight: '800', lineHeight: 19 },
  subText: { fontSize: 10, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  monthText: { fontSize: 12, fontWeight: '700' },
  iconBtn: { width: 34, height: 34, borderRadius: 99, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  card: { borderRadius: 16, padding: 15, borderWidth: 1, marginBottom: 12 },
  heroSplit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  livePill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, marginBottom: 6 },
  pulseDot: { width: 6, height: 6, borderRadius: 99 },
  liveText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  heroValue: { fontSize: 28, fontWeight: '900', fontVariant: ['tabular-nums'] },
  insetBox: { borderRadius: 12, borderWidth: 1, padding: 12, flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  insetCell: { width: '50%' },
  insetLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  insetVal: { fontSize: 13, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  statGrid: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statCard: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 10 },
  statTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  statVal: { fontSize: 18, fontWeight: '900', marginTop: 4, fontVariant: ['tabular-nums'] },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  catHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  catName: { fontSize: 15, fontWeight: '700' },
  catMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  boardTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  boardTagText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  quickAddIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  barTrack: { height: 6, borderRadius: 99, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 99 },
  catFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  verdictBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1 },
  verdictText: { fontSize: 11, fontWeight: '700' },
  detailsBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  detailsBtnText: { fontSize: 12, fontWeight: '700' },
  expandBox: { borderTopWidth: 1, marginTop: 12, paddingTop: 10, gap: 6 },
  expandRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
