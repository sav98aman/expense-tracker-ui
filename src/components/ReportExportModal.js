import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { RADII, webCursor } from '../theme';
import { formatMoney, todayIsoDate } from '../utils/format';
import { checkRouteAccess, isPlanInList } from '../utils/planAccess';
import { BottomSheet } from './BottomSheet';
import { AlertBanner, AppButton, Badge, SectionHeader } from './ui/AppPrimitives';

const SCOPE_OPTIONS = [
  { key: 'MONTH', label: 'Month', pro: false },
  { key: 'YEAR', label: 'Full Year', pro: true },
  { key: 'CUSTOM', label: 'Custom Dates', pro: true },
];

const COMPARE_OPTIONS = [
  { key: 'NONE', label: 'No Compare', pro: false },
  { key: 'PREVIOUS_PERIOD', label: 'Prev Period', pro: true },
  { key: 'PREVIOUS_YEAR', label: 'Prior Year', pro: true },
  { key: 'CUSTOM', label: 'Custom Range', pro: true },
];

export function ReportExportModal({
  visible,
  onClose,
  theme,
  monthKey,
  settings,
  stealth,
  subscription,
  onOpenMembership,
  onOpenLiveReport,
}) {
  const todayIso = todayIsoDate();
  const currentYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const currentMonth = todayIso.slice(0, 7);

  const [format, setFormat] = useState('pdf');
  const [scope, setScope] = useState('MONTH');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [fromDate, setFromDate] = useState(`${currentMonth}-01`);
  const [toDate, setToDate] = useState(todayIso);
  const [compareMode, setCompareMode] = useState('NONE');
  const [compareFrom, setCompareFrom] = useState('');
  const [compareTo, setCompareTo] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isPro = isPlanInList(subscription, ['PRO_MONTHLY', 'PRO_YEARLY', 'FAMILY_YEARLY']);
  const yearOptions = useMemo(() => [currentYear, currentYear - 1, currentYear - 2], [currentYear]);

  const queryParams = useMemo(() => {
    const p = {
      format,
      scope,
      compareMode,
    };
    if (scope === 'MONTH') p.month = monthKey || currentMonth;
    if (scope === 'YEAR') p.year = String(selectedYear);
    if (scope === 'CUSTOM') {
      p.fromDate = fromDate;
      p.toDate = toDate;
    }
    if (compareMode === 'CUSTOM') {
      p.compareFrom = compareFrom;
      p.compareTo = compareTo;
    }
    return p;
  }, [compareFrom, compareMode, compareTo, currentMonth, format, fromDate, monthKey, scope, selectedYear, toDate]);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    setError('');
    setSuccessMsg('');
    const access = checkRouteAccess(subscription, 'reports:advanced', {
      scope,
      monthKey: queryParams.month,
      compareMode,
    });
    if (!access.allowed) {
      setPreview(null);
      return () => {
        active = false;
      };
    }
    setPreviewLoading(true);
    api
      .previewReport(queryParams)
      .then((res) => {
        if (active) setPreview(res || null);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load report summary');
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [compareMode, queryParams, scope, subscription, visible]);

  const gateCheck = checkRouteAccess(subscription, 'reports:advanced', {
    scope,
    monthKey: queryParams.month,
    compareMode,
  });

  const handleSelectScope = (opt) => {
    Haptics.selectionAsync().catch(() => {});
    setError('');
    setSuccessMsg('');
    if (opt.pro && !isPro) {
      onClose();
      onOpenMembership?.();
      return;
    }
    setScope(opt.key);
  };

  const handleSelectCompare = (opt) => {
    Haptics.selectionAsync().catch(() => {});
    setError('');
    setSuccessMsg('');
    if (opt.pro && !isPro) {
      onClose();
      onOpenMembership?.();
      return;
    }
    setCompareMode(opt.key);
  };

  const handleDownload = async () => {
    setError('');
    setSuccessMsg('');
    if (!gateCheck.allowed) {
      onClose();
      onOpenMembership?.();
      return;
    }
    setDownloading(true);
    try {
      const res = await api.downloadReport(queryParams);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSuccessMsg(`Ready: ${res?.filename || `finley-report.${format}`}`);
    } catch (err) {
      if (err?.code === 'PLAN_UPGRADE_REQUIRED') {
        onClose();
        onOpenMembership?.();
        return;
      }
      setError(err?.message || 'Could not export report.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={visible}
      onClose={onClose}
      title="Export Financial Report"
      subtitle="PDF charts & formula-free protected Excel workbooks"
      theme={theme}
      maxWidth={560}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {onOpenLiveReport ? (
            <AppButton title="View Live Screen" icon="analytics-outline" variant="secondary" onPress={onOpenLiveReport} theme={theme} style={{ flex: 1.2 }} />
          ) : (
            <AppButton title="Close" variant="secondary" onPress={onClose} theme={theme} style={{ flex: 1 }} />
          )}
          <AppButton
            title={downloading ? 'Generating...' : format === 'xlsx' ? 'Download Excel (.xlsx)' : 'Download PDF Report'}
            icon={format === 'xlsx' ? 'grid-outline' : 'document-text-outline'}
            variant="primary"
            loading={downloading}
            onPress={handleDownload}
            theme={theme}
            style={{ flex: 1.8 }}
          />
        </View>
      }
    >
      {error ? <AlertBanner tone="error" text={error} onDismiss={() => setError('')} theme={theme} style={{ marginBottom: 10 }} /> : null}
      {successMsg ? <AlertBanner tone="success" text={successMsg} onDismiss={() => setSuccessMsg('')} theme={theme} style={{ marginBottom: 10 }} /> : null}

      {!isPro ? (
        <View
          style={[
            styles.proBanner,
            { backgroundColor: theme.primarySoft, borderColor: `${theme.primary}35` },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>
              Starter Plan: Current Month Preview Only
            </Text>
            <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2, lineHeight: 16 }}>
              Upgrade to Pro for Full-Year, Custom Dates, Period Comparisons &amp; Deep Telemetry exports.
            </Text>
          </View>
          <AppButton
            title="Upgrade"
            size="sm"
            onPress={() => {
              onClose();
              onOpenMembership?.();
            }}
            theme={theme}
          />
        </View>
      ) : null}

      <SectionHeader title="1. Export Format" theme={theme} />
      <View style={styles.pillRow}>
        {[
          { key: 'pdf', label: 'PDF Report', sub: 'Charts & summary', icon: 'document-text-outline' },
          { key: 'xlsx', label: 'Excel .xlsx', sub: 'Protected sheets', icon: 'grid-outline' },
        ].map((f) => {
          const active = format === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFormat(f.key)}
              style={[
                styles.choiceCard,
                {
                  backgroundColor: active ? theme.primarySoft : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                  borderWidth: active ? 2 : 1,
                },
                webCursor,
              ]}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: active ? theme.primary : theme.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={f.icon} size={17} color={active ? '#FFFFFF' : theme.textMuted} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? (theme.onPrimarySoft || theme.primary) : theme.text }} numberOfLines={1}>
                  {f.label}
                </Text>
                <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textMuted }} numberOfLines={1}>
                  {f.sub}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title="2. Report Timeframe" theme={theme} style={{ marginTop: 14 }} />
      <View style={styles.pillRow}>
        {SCOPE_OPTIONS.map((opt) => {
          const active = scope === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => handleSelectScope(opt)}
              style={[
                styles.smallPill,
                {
                  backgroundColor: active ? theme.primarySoft : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                },
                webCursor,
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? (theme.onPrimarySoft || theme.primary) : theme.text }}>
                {opt.label}
              </Text>
              {opt.pro && !isPro ? <Badge label="PRO" tone="primary" theme={theme} /> : null}
            </Pressable>
          );
        })}
      </View>

      {scope === 'YEAR' ? (
        <View style={[styles.pillRow, { marginTop: 8 }]}>
          {yearOptions.map((yr) => {
            const active = selectedYear === yr;
            return (
              <Pressable
                key={yr}
                onPress={() => setSelectedYear(yr)}
                style={[
                  styles.smallPill,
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

      {scope === 'CUSTOM' ? (
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>From Date (YYYY-MM-DD)</Text>
            <TextInput
              value={fromDate}
              onChangeText={setFromDate}
              placeholder="2026-01-01"
              style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>To Date (YYYY-MM-DD)</Text>
            <TextInput
              value={toDate}
              onChangeText={setToDate}
              placeholder="2026-12-31"
              style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            />
          </View>
        </View>
      ) : null}

      <SectionHeader title="3. Compare Timeframe (Pro)" theme={theme} style={{ marginTop: 14 }} />
      <View style={styles.pillRow}>
        {COMPARE_OPTIONS.map((opt) => {
          const active = compareMode === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => handleSelectCompare(opt)}
              style={[
                styles.smallPill,
                {
                  backgroundColor: active ? theme.primarySoft : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                },
                webCursor,
              ]}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? (theme.onPrimarySoft || theme.primary) : theme.text }}>
                {opt.label}
              </Text>
              {opt.pro && !isPro ? <Badge label="PRO" tone="primary" theme={theme} /> : null}
            </Pressable>
          );
        })}
      </View>

      {compareMode === 'CUSTOM' && isPro ? (
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>Compare From</Text>
            <TextInput
              value={compareFrom}
              onChangeText={setCompareFrom}
              placeholder="2025-12-01"
              style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>Compare To</Text>
            <TextInput
              value={compareTo}
              onChangeText={setCompareTo}
              placeholder="2025-12-31"
              style={[styles.dateInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
            />
          </View>
        </View>
      ) : null}

      {/* Live Preview */}
      <View style={[styles.previewCard, { backgroundColor: theme.surfaceAlt, borderColor: 'transparent', borderWidth: 0 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: theme.textMuted }}>REPORT PREVIEW</Text>
          {previewLoading ? <ActivityIndicator size="small" color={theme.primary} /> : null}
        </View>
        {preview ? (
          <View style={{ gap: 6, marginTop: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
              {preview.startDate} → {preview.endDate} ({preview.transactionCount} txns)
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.rose }}>
                Spent: {formatMoney(preview.totalSpent, settings, stealth)}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.indigo }}>
                Invested: {formatMoney(preview.totalInvested, settings, stealth)}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: preview.surplus >= 0 ? theme.emerald : theme.rose }}>
                Surplus: {formatMoney(preview.surplus, settings, stealth)}
              </Text>
            </View>
            {preview.comparison ? (
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.primary }}>
                vs {preview.comparison.label}: {preview.comparison.spentDelta >= 0 ? '+' : ''}
                {formatMoney(preview.comparison.spentDelta, settings, stealth)} ({preview.comparison.spentDeltaPct}%)
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 6 }}>
            Static computed figures + charts included; spreadsheet formulas are never exposed.
          </Text>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  proBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  choiceCard: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1.5,
  },
  smallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  dateRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  inputLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  dateInput: { borderWidth: 1, borderRadius: RADII.sm, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12.5 },
  previewCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
});
