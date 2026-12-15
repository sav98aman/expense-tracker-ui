import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../components/BottomSheet';
import { CategoryBadge } from '../components/CategoryBadge';
import { OptionDropdown } from '../components/OptionDropdown';
import { buildSubCategoryOptions } from '../utils/categoryHelpers';
import { formatLocalTxTimestamp, formatMoney } from '../utils/format';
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
  onSavePaymentMethod,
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
    let expenseCount = 0;
    let investCount = 0;
    let smsCount = 0;
    for (const t of filtered) {
      const amt = Number(t.myShareAmount ?? t.amount);
      const isInv =
        t.type === 'Investment' ||
        categories.find((c) => c.category === t.category)?.type === 'Investment';
      if (isInv) {
        invested += amt;
        investCount += 1;
      } else {
        spent += amt;
        expenseCount += 1;
      }
      if (isSmsTx(t)) smsCount += 1;
    }
    return { spent, invested, expenseCount, investCount, smsCount, count: filtered.length };
  }, [filtered, categories]);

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
      const targetCatObj = categories.find((c) => c.category === editCat);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await onUpdate(editing.id, {
        amount: Number(editAmount),
        myShareAmount: Number(editAmount),
        merchant: editMerchant,
        description: editDesc,
        category: editCat,
        subCategory: editSubCat,
        type: targetCatObj?.type || editing.type,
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
      {/* Unified History Summary Card */}
      <Card theme={theme} padding={16} style={{ marginBottom: gridGap }}>
        <View style={[styles.headerRow, { marginBottom: 12 }]}>
          <Text style={[styles.title, { color: theme.text }]}>History</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {totals.smsCount > 0 ? (
              <Badge label={`${totals.smsCount} auto SMS`} tone="success" theme={theme} />
            ) : null}
            <Badge label={`${totals.count} entries`} tone="neutral" theme={theme} />
          </View>
        </View>

        <View style={[styles.summaryRow, { gap: isWide ? 14 : 10 }]}>
          <View style={{ flex: 1, minWidth: 0, backgroundColor: theme.surfaceAlt, borderRadius: RADII.md, padding: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted, letterSpacing: 0.6 }}>FILTERED SPENT</Text>
              <Ionicons name="arrow-up" size={14} color={theme.rose} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 4, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
              {formatMoney(totals.spent, settings, stealth)}
            </Text>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
              {totals.expenseCount} expense {totals.expenseCount === 1 ? 'record' : 'records'}
            </Text>
          </View>

          <View style={{ flex: 1, minWidth: 0, backgroundColor: theme.surfaceAlt, borderRadius: RADII.md, padding: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted, letterSpacing: 0.6 }}>INVESTED</Text>
              <Ionicons name="trending-up" size={14} color={theme.primary} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '800', color: theme.primary, marginTop: 4, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
              {formatMoney(totals.invested, settings, stealth)}
            </Text>
            <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>
              {totals.investCount > 0 ? `${totals.investCount} investment ${totals.investCount === 1 ? 'record' : 'records'}` : 'Wealth allocation'}
            </Text>
          </View>
        </View>
      </Card>

      {/* Search + Sort Row (Side-by-Side like Stitch 06) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <InputField
          placeholder="Search merchant, category, or UPI..."
          icon="search-outline"
          value={search}
          onChangeText={setSearch}
          theme={theme}
          style={{ flex: 1, minWidth: 0 }}
          right={
            search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8} style={webCursor}>
                <Ionicons name="close-circle" size={17} color={theme.textSubtle} />
              </Pressable>
            ) : null
          }
        />
        <Pressable
          onPress={() => {
            const idx = SORT_MODES.findIndex((m) => m.key === sortBy);
            setSortBy(SORT_MODES[(idx + 1) % SORT_MODES.length].key);
          }}
          style={({ hovered }) => [
            styles.sortChip,
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              height: 44,
              backgroundColor: hovered ? theme.surfaceHover : theme.surface,
              borderColor: theme.border,
            },
            webCursor,
          ]}
        >
          <Ionicons name="swap-vertical" size={15} color={theme.primary} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>
            {(SORT_MODES.find((m) => m.key === sortBy) || SORT_MODES[0]).label}
          </Text>
        </Pressable>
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
                    backgroundColor: active ? theme.primarySoft : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text style={[styles.catPillText, { color: active ? (theme.onPrimarySoft || theme.primary) : theme.textMuted }]}>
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
                    <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>
                      {formatLocalTxTimestamp(tx).date}
                    </Text>
                    <Text style={{ fontSize: 11, color: theme.textSubtle }}>
                      {formatLocalTxTimestamp(tx).time || '—'}
                    </Text>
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
                          {formatLocalTxTimestamp(tx).time ? `${formatLocalTxTimestamp(tx).time} • ` : ''}
                          {tx.paymentMode}
                          {tx.description ? ` • ${tx.description}` : ''}
                        </Text>
                      </View>
                      <View style={styles.rowRight}>
                        {(() => {
                          const isInv =
                            tx.type === 'Investment' ||
                            categories.find((c) => c.category === tx.category)?.type === 'Investment';
                          return (
                            <Text
                              style={[
                                styles.rowAmt,
                                { color: isInv ? theme.emerald : theme.text },
                              ]}
                            >
                              {isInv ? '+' : ''}
                              {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                            </Text>
                          );
                        })()}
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

      {/* Edit / Inspect Entry BottomSheet */}
      <BottomSheet
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Transaction"
        theme={theme}
        maxWidth={520}
        footer={
          <View style={[styles.modalBtns, { marginTop: 0 }]}>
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
        }
      >
        <InputField
          label="Amount"
          keyboardType="numeric"
          value={editAmount}
          onChangeText={setEditAmount}
          theme={theme}
          style={{ marginBottom: 12 }}
        />

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <OptionDropdown
            inline
            label="Category"
            kind="category"
            value={editCat}
            placeholder="Select category"
            options={categories.map((c) => ({
              key: c.category,
              label: c.category,
              icon: c.icon,
              badgeLabel: c.type === 'Investment' ? 'Invest' : 'Debit',
              badgeTone: c.type === 'Investment' ? 'success' : 'neutral',
            }))}
            onSelect={(val) => {
              setEditCat(val);
              setEditSubCat('');
            }}
            onCreateCustom={
              onSaveCategory
                ? async ({ category: catName, type: catType, subcategories: subs = [] }) => {
                    const saved = await onSaveCategory({
                      category: catName,
                      type: catType,
                      subcategories: subs,
                    });
                    setEditCat(saved.category);
                    setEditSubCat(subs[0] || '');
                    return saved.category;
                  }
                : undefined
            }
            theme={theme}
            style={{ flex: 1.15, minWidth: 0 }}
          />

          <OptionDropdown
            inline
            label="Sub-Category"
            kind="subcategory"
            value={editSubCat}
            placeholder="Optional"
            allowClear
            options={buildSubCategoryOptions(categories.find((c) => c.category === editCat))}
            onSelect={(val) => setEditSubCat(val)}
            onCreateCustom={
              onSaveCategory && categories.find((c) => c.category === editCat)
                ? async ({ name, names }) => {
                    const targetCat = categories.find((c) => c.category === editCat);
                    const toAdd = Array.isArray(names) && names.length ? names : [name];
                    const updatedSubs = Array.from(
                      new Set([...(targetCat.subcategories || []), ...toAdd].filter(Boolean))
                    );
                    await onSaveCategory({ ...targetCat, subcategories: updatedSubs });
                    const picked = toAdd[0] || name;
                    setEditSubCat(picked);
                    return picked;
                  }
                : undefined
            }
            theme={theme}
            style={{ flex: 1, minWidth: 0 }}
          />
        </View>

        <OptionDropdown
          inline
          label="Payment Type"
          kind="payment"
          value={editMode}
          placeholder="Select payment mode"
          options={(paymentMethods.length ? paymentMethods.map((p) => p.name) : ['UPI', 'Card', 'Cash', 'NetBanking']).map((pm) => ({
            key: pm,
            label: pm,
          }))}
          onSelect={(val) => setEditMode(val)}
          onCreateCustom={
            onSavePaymentMethod
              ? async ({ name }) => {
                  const saved = await onSavePaymentMethod({ name });
                  setEditMode(saved.name);
                  return saved.name;
                }
              : undefined
          }
          theme={theme}
        />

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
      </BottomSheet>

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
  sortChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: RADII.pill, borderWidth: 1 },
  filterBlock: { gap: 8, marginBottom: 10, flexShrink: 0 },
  filters: { gap: 7, alignItems: 'center' },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADII.pill, borderWidth: 1 },
  pillText: { fontSize: 12, fontWeight: '700' },
  catPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADII.pill, borderWidth: 1 },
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
