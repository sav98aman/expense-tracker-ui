import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { CategoryBadge } from '../components/CategoryBadge';
import { formatMoney } from '../utils/format';
import { RADII, useResponsive, webCursor } from '../theme';
import {
  AppButton,
  Badge,
  Card,
  ConfirmModal,
  EmptyState,
  InputField,
  StatTile,
} from '../components/ui/AppPrimitives';

const FILTER_TABS = ['All', 'Expense', 'Investment', 'Auto SMS', 'Regret', 'Split'];
const SORT_MODES = [
  { key: 'date_desc', label: 'Newest' },
  { key: 'amount_desc', label: 'Highest ₹' },
  { key: 'amount_asc', label: 'Lowest ₹' },
];

export function ExpensesScreen({
  theme,
  transactions,
  categories,
  paymentMethods = [],
  settings,
  stealth,
  onUpdate,
  onDelete,
  onSaveCategory,
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');
  const [editing, setEditing] = useState(null);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [editAmount, setEditAmount] = useState('');
  const [editMerchant, setEditMerchant] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editSubCat, setEditSubCat] = useState('');
  const [editMode, setEditMode] = useState('');
  const [rememberSmsMapping, setRememberSmsMapping] = useState(false);

  const { isDesktop, isWide, padX, gridGap } = useResponsive();

  const catCounts = useMemo(() => {
    const map = new Map();
    for (const t of transactions) {
      map.set(t.category, (map.get(t.category) || 0) + 1);
    }
    return map;
  }, [transactions]);

  const isSmsTx = (t) =>
    String(t.id || '').startsWith('sms_') || String(t.description || '').startsWith('Auto SMS:');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (typeFilter === 'Auto SMS') return isSmsTx(t);
        if (typeFilter === 'Regret') return t.moodTag === 'Regret';
        if (typeFilter === 'Split') return Number(t.myShareAmount ?? t.amount) < Number(t.amount);
        return typeFilter === 'All' ? true : t.type === typeFilter;
      })
      .filter((t) => (catFilter === 'All' ? true : t.category === catFilter))
      .filter(
        (t) =>
          !q ||
          t.category.toLowerCase().includes(q) ||
          (t.subCategory || '').toLowerCase().includes(q) ||
          (t.merchant || '').toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          (t.paymentMode || '').toLowerCase().includes(q) ||
          (t.txTime || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'amount_desc') {
          return Number(b.myShareAmount ?? b.amount) - Number(a.myShareAmount ?? a.amount);
        }
        if (sortBy === 'amount_asc') {
          return Number(a.myShareAmount ?? a.amount) - Number(b.myShareAmount ?? b.amount);
        }
        return (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [transactions, search, typeFilter, catFilter, sortBy]);

  const totals = useMemo(() => {
    let spent = 0;
    let invested = 0;
    let smsCount = 0;
    for (const t of filtered) {
      const amt = Number(t.myShareAmount ?? t.amount);
      if (t.type === 'Investment') invested += amt;
      else spent += amt;
      if (isSmsTx(t)) smsCount += 1;
    }
    return { spent, invested, smsCount, count: filtered.length };
  }, [filtered]);

  const grouped = useMemo(() => {
    const map = new Map();
    for (const tx of filtered) {
      const list = map.get(tx.date) || [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  function openEdit(tx) {
    Haptics.selectionAsync().catch(() => {});
    setEditing(tx);
    setEditAmount(String(tx.myShareAmount ?? tx.amount));
    setEditMerchant(tx.merchant || '');
    setEditDesc(tx.description || '');
    setEditCat(tx.category);
    setEditSubCat(tx.subCategory || '');
    setEditMode(tx.paymentMode || 'UPI');
    setRememberSmsMapping(false);
  }

  async function saveEdit() {
    if (!editing || !(Number(editAmount) > 0)) return;
    setSavingEdit(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await onUpdate(editing.id, {
        amount: Number(editAmount),
        myShareAmount: Number(editAmount),
        merchant: editMerchant,
        description: editDesc,
        category: editCat,
        subCategory: editSubCat,
        paymentMode: editMode,
        expectedUpdatedAt: editing.updatedAt,
      });

      const cleanMerchant = String(editMerchant || '').trim();
      if (
        rememberSmsMapping &&
        onSaveCategory &&
        cleanMerchant.length >= 3 &&
        !/^(bank \/ upi merchant|yourself|other)$/i.test(cleanMerchant)
      ) {
        const targetCatObj = categories.find((c) => c.category === editCat);
        if (targetCatObj) {
          const existingSubs = targetCatObj.subcategories || [];
          if (!existingSubs.some((s) => s.toLowerCase() === cleanMerchant.toLowerCase())) {
            await onSaveCategory({
              ...targetCatObj,
              subcategories: [...existingSubs, cleanMerchant],
            }).catch(() => {});
          }
        }
      }
      setEditing(null);
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg, paddingHorizontal: padX, paddingTop: isWide ? 20 : 12 }]}>
      {/* Mobile Header Title */}
      {!isWide ? (
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: theme.text }]}>History</Text>
          <Badge label={`${totals.count} entries`} tone="neutral" theme={theme} />
        </View>
      ) : null}

      {/* Top KPI Summary Strip */}
      <View style={[styles.summaryRow, { gap: isWide ? 14 : 10, marginBottom: gridGap }]}>
        <StatTile
          label="FILTERED SPENT"
          value={formatMoney(totals.spent, settings, stealth)}
          hint={`${totals.count} matching records`}
          icon="arrow-up-circle-outline"
          toneColor={theme.rose}
          theme={theme}
        />
        <StatTile
          label="INVESTED"
          value={formatMoney(totals.invested, settings, stealth)}
          hint={totals.smsCount > 0 ? `${totals.smsCount} auto-captured via SMS` : 'Wealth allocation'}
          icon="trending-up-outline"
          toneColor={theme.emerald}
          theme={theme}
        />
        {isWide ? (
          <StatTile
            label="NET OUTFLOW"
            value={formatMoney(totals.spent + totals.invested, settings, stealth)}
            hint="Combined tracked cashflow"
            icon="wallet-outline"
            toneColor={theme.primary}
            theme={theme}
          />
        ) : null}
      </View>

      {/* Search + Sort Bar */}
      <View style={[isWide ? styles.toolbarWide : undefined, { gap: 10, marginBottom: 10 }]}>
        <InputField
          placeholder="Search category, merchant (where), note (why), UPI..."
          icon="search-outline"
          value={search}
          onChangeText={setSearch}
          theme={theme}
          style={isWide ? { flex: 1 } : { marginBottom: 8 }}
          right={
            search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8} style={webCursor}>
                <Ionicons name="close-circle" size={17} color={theme.textSubtle} />
              </Pressable>
            ) : null
          }
        />
        <View style={styles.sortRow}>
          {SORT_MODES.map((m) => {
            const active = sortBy === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => setSortBy(m.key)}
                style={[
                  styles.sortChip,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: active ? '800' : '600', color: active ? theme.primary : theme.textMuted }}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Type & Category Filter Strips */}
      <View style={styles.filterBlock}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTER_TABS.map((f) => {
            const active = typeFilter === f;
            return (
              <Pressable
                key={f}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTypeFilter(f);
                  if (f === 'All') setCatFilter('All');
                }}
                style={({ hovered }) => [
                  styles.pill,
                  {
                    backgroundColor: active ? theme.primary : hovered ? theme.surfaceHover : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text style={[styles.pillText, { color: active ? '#fff' : theme.textMuted }]}>{f}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setCatFilter('All');
            }}
            style={[
              styles.catPill,
              {
                backgroundColor: catFilter === 'All' ? theme.primarySoft : theme.surfaceAlt,
                borderColor: catFilter === 'All' ? theme.primary : theme.border,
              },
              webCursor,
            ]}
          >
            <Text style={[styles.catPillText, { color: catFilter === 'All' ? theme.primary : theme.textMuted }]}>
              All Categories
            </Text>
          </Pressable>
          {categories.map((c) => {
            const active = catFilter === c.category;
            const count = catCounts.get(c.category) || 0;
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setCatFilter(active ? 'All' : c.category);
                }}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                    borderColor: active ? theme.primary : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text style={[styles.catPillText, { color: active ? theme.primary : theme.text }]}>
                  {c.category} ({count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Transactions List (Desktop SaaS Table vs Mobile Grouped Day Cards) */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 32, paddingTop: 6 }}>
        {filtered.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No matching transactions"
            subtitle="Try clearing your search or switching category filters."
            actionLabel="Reset All Filters"
            onAction={() => {
              setTypeFilter('All');
              setCatFilter('All');
              setSearch('');
            }}
            theme={theme}
          />
        ) : isDesktop ? (
          <Card theme={theme} padding={0} style={{ overflow: 'hidden' }}>
            {/* Desktop Table Header */}
            <View
              style={[
                styles.tableHeader,
                { backgroundColor: theme.surfaceAlt, borderBottomColor: theme.border },
              ]}
            >
              <Text style={[styles.th, { width: 120, color: theme.textMuted }]}>DATE / TIME</Text>
              <Text style={[styles.th, { flex: 1.1, color: theme.textMuted }]}>CATEGORY</Text>
              <Text style={[styles.th, { flex: 1.5, color: theme.textMuted }]}>WHERE &amp; WHY</Text>
              <Text style={[styles.th, { width: 110, color: theme.textMuted }]}>CHANNEL</Text>
              <Text style={[styles.th, { width: 100, color: theme.textMuted }]}>TAGS</Text>
              <Text style={[styles.th, { width: 120, textAlign: 'right', color: theme.textMuted }]}>AMOUNT</Text>
              <Text style={[styles.th, { width: 84, textAlign: 'right', color: theme.textMuted }]}>ACTIONS</Text>
            </View>

            {filtered.map((tx, idx) => {
              const sms = isSmsTx(tx);
              const catMeta = categories.find((c) => c.category === tx.category);
              return (
                <Pressable
                  key={tx.id}
                  onPress={() => openEdit(tx)}
                  style={({ hovered }) => [
                    styles.tableRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                    hovered && { backgroundColor: theme.surfaceHover },
                    webCursor,
                  ]}
                >
                  <View style={{ width: 120 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{tx.date}</Text>
                    <Text style={{ fontSize: 11, color: theme.textSubtle }}>{tx.txTime || '—'}</Text>
                  </View>

                  <View style={{ flex: 1.1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 }}>
                    <CategoryBadge name={tx.category} icon={catMeta?.icon} size={32} iconSize={15} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                        {tx.category}
                      </Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
                        {tx.subCategory || tx.type}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flex: 1.5, paddingRight: 10 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                      {tx.merchant || '—'}
                    </Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted }} numberOfLines={1}>
                      {tx.description || 'No description'}
                    </Text>
                  </View>

                  <View style={{ width: 110 }}>
                    <Badge label={tx.paymentMode || 'UPI'} tone="neutral" theme={theme} style={{ alignSelf: 'flex-start' }} />
                  </View>

                  <View style={{ width: 100, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {sms ? <Badge label="SMS" tone="success" theme={theme} /> : null}
                    {tx.moodTag && tx.moodTag !== 'None' ? (
                      <Badge
                        label={tx.moodTag}
                        tone={tx.moodTag === 'Regret' ? 'danger' : tx.moodTag === 'Joy' ? 'success' : 'indigo'}
                        theme={theme}
                      />
                    ) : !sms ? (
                      <Text style={{ fontSize: 11, color: theme.textSubtle }}>—</Text>
                    ) : null}
                  </View>

                  <Text
                    style={{
                      width: 120,
                      textAlign: 'right',
                      fontSize: 14,
                      fontWeight: '900',
                      color: tx.type === 'Investment' ? theme.emerald : theme.text,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {tx.type === 'Investment' ? '+' : ''}
                    {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                  </Text>

                  <View style={{ width: 84, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
                    <Pressable
                      onPress={() => openEdit(tx)}
                      style={[styles.iconActionBtn, { backgroundColor: theme.surfaceAlt }, webCursor]}
                    >
                      <Ionicons name="create-outline" size={15} color={theme.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => setConfirmDeleteTx(tx)}
                      style={[styles.iconActionBtn, { backgroundColor: theme.roseSoft }, webCursor]}
                    >
                      <Ionicons name="trash-outline" size={15} color={theme.rose} />
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </Card>
        ) : (
          grouped.map(([date, rows]) => {
            const dayTotal = rows.reduce((s, r) => s + Number(r.myShareAmount ?? r.amount), 0);
            return (
              <View key={date} style={styles.dayGroup}>
                <View style={styles.dayHeader}>
                  <Text style={[styles.dayDate, { color: theme.textMuted }]}>{date}</Text>
                  <Text style={[styles.dayTotal, { color: theme.text, fontVariant: ['tabular-nums'] }]}>
                    {formatMoney(dayTotal, settings, stealth)}
                  </Text>
                </View>
                <Card theme={theme} padding={0} style={{ paddingHorizontal: 13 }}>
                  {rows.map((tx, idx) => (
                    <Pressable
                      key={tx.id}
                      onPress={() => openEdit(tx)}
                      style={[
                        styles.row,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                      ]}
                    >
                      <CategoryBadge
                        name={tx.category}
                        icon={categories.find((c) => c.category === tx.category)?.icon}
                        size={38}
                        iconSize={17}
                      />
                      <View style={{ flex: 1, marginLeft: 11 }}>
                        <View style={styles.rowTop}>
                          <Text style={[styles.rowTitle, { color: theme.text }]}>{tx.category}</Text>
                          {isSmsTx(tx) ? <Badge label="SMS" tone="success" theme={theme} /> : null}
                          {tx.moodTag && tx.moodTag !== 'None' ? (
                            <Badge
                              label={tx.moodTag}
                              tone={tx.moodTag === 'Regret' ? 'danger' : tx.moodTag === 'Joy' ? 'success' : 'neutral'}
                              theme={theme}
                            />
                          ) : null}
                        </View>
                        <Text style={[styles.rowSub, { color: theme.textMuted }]} numberOfLines={2}>
                          {tx.merchant ? `${tx.merchant} • ` : ''}
                          {tx.subCategory ? `${tx.subCategory} • ` : ''}
                          {tx.txTime ? `${tx.txTime} • ` : ''}
                          {tx.paymentMode}
                          {tx.description ? ` • ${tx.description}` : ''}
                        </Text>
                      </View>
                      <View style={styles.rowRight}>
                        <Text
                          style={[
                            styles.rowAmt,
                            { color: tx.type === 'Investment' ? theme.emerald : theme.text },
                          ]}
                        >
                          {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                        </Text>
                        <Ionicons name="chevron-forward" size={13} color={theme.textSubtle} />
                      </View>
                    </Pressable>
                  ))}
                </Card>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Edit / Inspect Entry Modal */}
      <Modal visible={Boolean(editing)} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay, justifyContent: isWide ? 'center' : 'flex-end', padding: isWide ? 24 : 0 }]}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: isWide ? RADII.xl : 0,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                maxWidth: 520,
                width: '100%',
                alignSelf: 'center',
              },
              theme.shadowStrong,
            ]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Text style={[styles.modalTitle, { color: theme.text, marginBottom: 0 }]}>Edit Transaction</Text>
              <Pressable onPress={() => setEditing(null)} hitSlop={8} style={webCursor}>
                <Ionicons name="close-circle" size={24} color={theme.textMuted} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              <InputField
                label="Amount"
                keyboardType="numeric"
                value={editAmount}
                onChangeText={setEditAmount}
                theme={theme}
                style={{ marginBottom: 12 }}
              />

              <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Category</Text>
              <View style={styles.modalChips}>
                {categories.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      setEditCat(c.category);
                      setEditSubCat('');
                    }}
                    style={[
                      styles.miniChip,
                      {
                        backgroundColor: editCat === c.category ? theme.primary : theme.surfaceAlt,
                        borderColor: editCat === c.category ? theme.primary : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={[styles.miniChipText, { color: editCat === c.category ? '#fff' : theme.text }]}>
                      {c.category}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {(categories.find((c) => c.category === editCat)?.subcategories || []).length > 0 ? (
                <>
                  <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Sub-Category</Text>
                  <View style={styles.modalChips}>
                    {(categories.find((c) => c.category === editCat)?.subcategories || []).map((sc) => (
                      <Pressable
                        key={sc}
                        onPress={() => setEditSubCat((prev) => (prev === sc ? '' : sc))}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: editSubCat === sc ? theme.emerald : theme.surfaceAlt,
                            borderColor: editSubCat === sc ? theme.emerald : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={[styles.miniChipText, { color: editSubCat === sc ? '#fff' : theme.text }]}>
                          {sc}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}

              <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Payment Type</Text>
              <View style={styles.modalChips}>
                {(paymentMethods.length ? paymentMethods.map((p) => p.name) : ['UPI', 'Card', 'Cash', 'NetBanking']).map((pm) => (
                  <Pressable
                    key={pm}
                    onPress={() => setEditMode(pm)}
                    style={[
                      styles.miniChip,
                      {
                        backgroundColor: editMode === pm ? theme.indigo : theme.surfaceAlt,
                        borderColor: editMode === pm ? theme.indigo : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={[styles.miniChipText, { color: editMode === pm ? '#fff' : theme.text }]}>
                      {pm}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <InputField
                label="Where (Merchant / Payee)"
                placeholder="e.g. Swiggy, Amazon, Rajesh..."
                value={editMerchant}
                onChangeText={setEditMerchant}
                theme={theme}
                style={{ marginTop: 12 }}
              />
              <InputField
                label="Why / Description"
                placeholder="Optional note"
                value={editDesc}
                onChangeText={setEditDesc}
                theme={theme}
                style={{ marginTop: 10 }}
              />

              {onSaveCategory &&
              String(editMerchant || '').trim().length >= 3 &&
              !/^(bank \/ upi merchant|yourself|other)$/i.test(String(editMerchant || '').trim()) ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginTop: 12,
                    padding: 11,
                    borderRadius: RADII.md,
                    borderWidth: 1,
                    borderColor: theme.border,
                    backgroundColor: theme.surfaceAlt,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                      Auto-map future SMS from &ldquo;{editMerchant.trim()}&rdquo;
                    </Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 1 }}>
                      Saves keyword under {editCat} for automatic SMS matching
                    </Text>
                  </View>
                  <Switch
                    value={rememberSmsMapping}
                    onValueChange={setRememberSmsMapping}
                    trackColor={{ false: theme.borderStrong, true: theme.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.modalBtns}>
              <AppButton
                icon="trash-outline"
                variant="dangerSoft"
                onPress={() => {
                  const target = editing;
                  setEditing(null);
                  setConfirmDeleteTx(target);
                }}
                theme={theme}
              />
              <AppButton
                title="Cancel"
                variant="secondary"
                onPress={() => setEditing(null)}
                theme={theme}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Save Changes"
                variant="emerald"
                loading={savingEdit}
                onPress={saveEdit}
                theme={theme}
                style={{ flex: 1.4 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmModal
        visible={Boolean(confirmDeleteTx)}
        title="Delete transaction?"
        message={
          confirmDeleteTx
            ? `Remove ${formatMoney(confirmDeleteTx.myShareAmount ?? confirmDeleteTx.amount, settings, false)} (${confirmDeleteTx.category})? You can immediately undo from the bottom banner.`
            : ''
        }
        confirmLabel="Delete Entry"
        destructive
        onCancel={() => setConfirmDeleteTx(null)}
        onConfirm={() => {
          const id = confirmDeleteTx?.id;
          setConfirmDeleteTx(null);
          if (id) onDelete(id);
        }}
        theme={theme}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 22, fontWeight: '800' },
  summaryRow: { flexDirection: 'row' },
  toolbarWide: { flexDirection: 'row', alignItems: 'center' },
  sortRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  sortChip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: RADII.md, borderWidth: 1 },
  filterBlock: { gap: 7, marginBottom: 8, flexShrink: 0 },
  filters: { gap: 7, alignItems: 'center' },
  pill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  pillText: { fontSize: 12, fontWeight: '700' },
  catPill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  catPillText: { fontSize: 11, fontWeight: '700' },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  th: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayGroup: { marginBottom: 12 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, paddingHorizontal: 4 },
  dayDate: { fontSize: 12, fontWeight: '700' },
  dayTotal: { fontSize: 12, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  rowTitle: { fontWeight: '800', fontSize: 14 },
  rowSub: { fontSize: 12, marginTop: 2 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowAmt: { fontWeight: '900', fontSize: 15, fontVariant: ['tabular-nums'] },
  modalOverlay: { flex: 1 },
  modalCard: { borderWidth: 1, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  modalChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  miniChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  miniChipText: { fontSize: 12, fontWeight: '700' },
  modalBtns: { flexDirection: 'row', gap: 8, marginTop: 18 },
});
