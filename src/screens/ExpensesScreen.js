import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { CategoryBadge } from '../components/CategoryBadge';
import { formatMoney } from '../utils/format';

export function ExpensesScreen({ theme, transactions, categories, paymentMethods = [], settings, stealth, onUpdate, onDelete }) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [catFilter, setCatFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editMerchant, setEditMerchant] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editSubCat, setEditSubCat] = useState('');
  const [editMode, setEditMode] = useState('');

  const catCounts = useMemo(() => {
    const map = new Map();
    for (const t of transactions) {
      map.set(t.category, (map.get(t.category) || 0) + 1);
    }
    return map;
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((t) => {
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
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, search, typeFilter, catFilter]);

  const totals = useMemo(() => {
    let spent = 0;
    let invested = 0;
    for (const t of filtered) {
      const amt = Number(t.myShareAmount ?? t.amount);
      if (t.type === 'Investment') invested += amt;
      else spent += amt;
    }
    return { spent, invested, count: filtered.length };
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
  }

  async function saveEdit() {
    if (!editing || !(Number(editAmount) > 0)) return;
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
    setEditing(null);
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.text }]}>Ledger</Text>
        <Text style={[styles.countBadge, { color: theme.textMuted }]}>{totals.count} entries</Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={[styles.summaryPill, { backgroundColor: theme.roseSoft }]}>
          <Text style={[styles.summaryLabel, { color: theme.rose }]}>SPENT</Text>
          <Text style={[styles.summaryVal, { color: theme.rose }]}>{formatMoney(totals.spent, settings, stealth)}</Text>
        </View>
        <View style={[styles.summaryPill, { backgroundColor: theme.indigoSoft }]}>
          <Text style={[styles.summaryLabel, { color: theme.indigo }]}>INVESTED</Text>
          <Text style={[styles.summaryVal, { color: theme.indigo }]}>{formatMoney(totals.invested, settings, stealth)}</Text>
        </View>
      </View>

      <View style={[styles.searchWrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Ionicons name="search-outline" size={17} color={theme.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          placeholder="Search category, note, UPI..."
          placeholderTextColor={theme.textSubtle}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Type Filter Chips */}
      <View style={styles.filterBlock}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {['All', 'Expense', 'Investment', 'Regret', 'Split'].map((f) => {
            const active = typeFilter === f;
            return (
              <Pressable
                key={f}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTypeFilter(f);
                  if (f === 'All') setCatFilter('All');
                }}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={[styles.pillText, { color: active ? '#fff' : theme.textMuted }]}>{f}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* All Categories Chips (always visible when browsing) */}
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

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24, paddingTop: 4 }}>
        {grouped.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Ionicons name="receipt-outline" size={30} color={theme.textSubtle} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No matching transactions</Text>
            <Pressable
              onPress={() => {
                setTypeFilter('All');
                setCatFilter('All');
                setSearch('');
              }}
              style={[styles.resetBtn, { backgroundColor: theme.primarySoft }]}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>Show All Categories</Text>
            </Pressable>
          </View>
        ) : (
          grouped.map(([date, rows]) => {
            const dayTotal = rows.reduce((s, r) => s + Number(r.myShareAmount ?? r.amount), 0);
            return (
              <View key={date} style={styles.dayGroup}>
                <View style={styles.dayHeader}>
                  <Text style={[styles.dayDate, { color: theme.textMuted }]}>{date}</Text>
                  <Text style={[styles.dayTotal, { color: theme.text }]}>{formatMoney(dayTotal, settings, stealth)}</Text>
                </View>
                <View style={[styles.dayCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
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
                        size={36}
                        iconSize={17}
                      />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <View style={styles.rowTop}>
                          <Text style={[styles.rowTitle, { color: theme.text }]}>{tx.category}</Text>
                          {tx.moodTag && tx.moodTag !== 'None' ? (
                            <View
                              style={[
                                styles.moodBadge,
                                {
                                  backgroundColor:
                                    tx.moodTag === 'Regret'
                                      ? theme.roseSoft
                                      : tx.moodTag === 'Joy'
                                        ? theme.emeraldSoft
                                        : theme.surfaceAlt,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.moodText,
                                  {
                                    color:
                                      tx.moodTag === 'Regret'
                                        ? theme.rose
                                        : tx.moodTag === 'Joy'
                                          ? theme.emerald
                                          : theme.textMuted,
                                  },
                                ]}
                              >
                                {tx.moodTag}
                              </Text>
                            </View>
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
                            { color: tx.type === 'Investment' ? theme.indigo : theme.text },
                          ]}
                        >
                          {formatMoney(tx.myShareAmount ?? tx.amount, settings, stealth)}
                        </Text>
                        <Ionicons name="chevron-forward" size={13} color={theme.textSubtle} />
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={Boolean(editing)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Entry</Text>
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Amount</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              keyboardType="numeric"
              value={editAmount}
              onChangeText={setEditAmount}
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
                    { backgroundColor: editCat === c.category ? theme.primary : theme.surfaceAlt },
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
                        { backgroundColor: editSubCat === sc ? theme.emerald : theme.surfaceAlt },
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
                    { backgroundColor: editMode === pm ? theme.indigo : theme.surfaceAlt },
                  ]}
                >
                  <Text style={[styles.miniChipText, { color: editMode === pm ? '#fff' : theme.text }]}>
                    {pm}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Where (Merchant / Payee)</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              placeholder="e.g. Swiggy, Amazon, Rajesh..."
              placeholderTextColor={theme.textSubtle}
              value={editMerchant}
              onChangeText={setEditMerchant}
            />
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Why / Description</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              value={editDesc}
              onChangeText={setEditDesc}
            />

            <View style={styles.modalBtns}>
              <Pressable
                style={[styles.delBtn, { backgroundColor: theme.roseSoft }]}
                onPress={() => {
                  const id = editing.id;
                  setEditing(null);
                  onDelete(id);
                }}
              >
                <Ionicons name="trash-outline" size={18} color={theme.rose} />
              </Pressable>
              <Pressable
                style={[styles.cancelBtn, { backgroundColor: theme.surfaceAlt }]}
                onPress={() => setEditing(null)}
              >
                <Text style={[styles.cancelBtnText, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.saveBtn, { backgroundColor: theme.emerald }]} onPress={saveEdit}>
                <Text style={styles.saveBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14, paddingTop: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 22, fontWeight: '800' },
  countBadge: { fontSize: 12, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  summaryPill: { flex: 1, padding: 12, borderRadius: 14 },
  summaryLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  summaryVal: { fontSize: 17, fontWeight: '900', marginTop: 2, fontVariant: ['tabular-nums'] },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, marginBottom: 8 },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14 },
  filterBlock: { gap: 6, marginBottom: 8, flexShrink: 0 },
  filters: { gap: 7, alignItems: 'center' },
  pill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  pillText: { fontSize: 12, fontWeight: '700' },
  catPill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  catPillText: { fontSize: 11, fontWeight: '700' },
  emptyCard: { padding: 28, borderRadius: 16, alignItems: 'center', marginTop: 20, borderWidth: 1, gap: 8 },
  emptyTitle: { fontWeight: '700', fontSize: 15 },
  resetBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99 },
  dayGroup: { marginBottom: 12 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6, paddingHorizontal: 4 },
  dayDate: { fontSize: 12, fontWeight: '700' },
  dayTotal: { fontSize: 12, fontWeight: '800' },
  dayCard: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: { fontWeight: '700', fontSize: 14 },
  moodBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99 },
  moodText: { fontSize: 10, fontWeight: '800' },
  rowSub: { fontSize: 12, marginTop: 2 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowAmt: { fontWeight: '800', fontSize: 15, fontVariant: ['tabular-nums'] },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  modalInput: { padding: 12, borderRadius: 12, borderWidth: 1 },
  modalChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  miniChipText: { fontSize: 12, fontWeight: '600' },
  modalBtns: { flexDirection: 'row', gap: 8, marginTop: 18 },
  delBtn: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center' },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  cancelBtnText: { fontWeight: '700' },
  saveBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '800' },
});
