import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { RADII, useResponsive, webCursor } from '../theme';
import { useWebModalBehavior } from './BottomSheet';
import { formatMoney } from '../utils/format';
import {
  AlertBanner,
  AppButton,
  Badge,
  Card,
  InputField,
  SectionHeader,
} from './ui/AppPrimitives';

/**
 * Dedicated full-screen/modal page for managing Payment Channels, Categories & Envelopes,
 * monthly category budgets, and sub-categories with Back button navigation.
 */
export function CategoriesAndChannelsModal({
  visible,
  onClose,
  theme,
  categories = [],
  paymentMethods = [],
  settings = {},
  onSaveCategory,
  onSavePaymentMethod,
}) {
  const { width, isWide } = useResponsive();
  const isCompactWidth = width < 390;

  const [newPm, setNewPm] = useState('');
  const [selectedCatId, setSelectedCatId] = useState(categories[0]?.id || '');
  const [editCatName, setEditCatName] = useState('');
  const [editCatBudget, setEditCatBudget] = useState('0');
  const [newSub, setNewSub] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('Expense');
  const [metaMsg, setMetaMsg] = useState({ type: 'success', text: '' });
  const [savingMeta, setSavingMeta] = useState(false);

  useEffect(() => {
    const active = categories.find((c) => c.id === selectedCatId) || categories[0];
    if (active) {
      if (!categories.some((c) => c.id === selectedCatId)) setSelectedCatId(active.id);
      setEditCatName(active.category || '');
      setEditCatBudget(String(Number(active.monthlyBudget || 0)));
    }
  }, [categories, selectedCatId]);

  useEffect(() => {
    if (visible) setMetaMsg({ type: 'success', text: '' });
  }, [visible]);

  const activeCat = categories.find((c) => c.id === selectedCatId) || categories[0];
  const activeSubs = activeCat?.subcategories || [];
  const totalExpenseCap = categories
    .filter((c) => c.active !== false && c.type !== 'Investment')
    .reduce((sum, c) => sum + Math.max(0, Number(c.monthlyBudget || 0)), 0);
  const totalInvestTarget = categories
    .filter((c) => c.active !== false && c.type === 'Investment')
    .reduce((sum, c) => sum + Math.max(0, Number(c.monthlyBudget || 0)), 0);
  const monthlyIncome = Math.max(0, Number(settings?.MonthlySalary || 0));
  const capPct = monthlyIncome > 0 ? Math.round((totalExpenseCap / monthlyIncome) * 100) : 0;

  useWebModalBehavior(Boolean(visible), onClose);

  return (
    <Modal visible={visible} transparent={isWide} animationType={isWide ? 'fade' : 'slide'} onRequestClose={onClose}>
      <SafeAreaView
        edges={isWide ? [] : ['top', 'bottom']}
        style={[
          styles.outerWrap,
          !isWide && { backgroundColor: theme.surface },
          isWide && { backgroundColor: theme.overlay, justifyContent: 'center', alignItems: 'center', padding: 24 },
        ]}
      >
        {isWide ? <Pressable style={StyleSheet.absoluteFill} onPress={onClose} /> : null}
        <View
          style={[
            styles.wrap,
            { backgroundColor: theme.bg },
            isWide && {
              maxWidth: 900,
              width: '100%',
              maxHeight: '90%',
              borderRadius: RADII.xl,
              borderWidth: 1,
              borderColor: theme.border,
              overflow: 'hidden',
            },
            isWide ? theme.shadowStrong : null,
          ]}
        >
          {/* Header with Back Button */}
          <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onClose?.();
                }}
                hitSlop={10}
                style={({ hovered }) => [
                  styles.backBtn,
                  {
                    backgroundColor: hovered ? theme.surfaceHover : theme.surfaceAlt,
                    borderColor: theme.border,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="arrow-back" size={18} color={theme.text} />
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
                  Categories &amp; Channels
                </Text>
                <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '500' }} numberOfLines={1}>
                  Manage custom categories, envelopes &amp; payment modes
                </Text>
              </View>
            </View>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, paddingBottom: 38, gap: 14 }}>
            {metaMsg.text ? (
              <AlertBanner
                text={metaMsg.text}
                tone={metaMsg.type}
                onDismiss={() => setMetaMsg({ type: 'success', text: '' })}
                theme={theme}
              />
            ) : null}

            {/* Payment Methods */}
            <Card theme={theme}>
              <SectionHeader
                title="Payment Channels"
                subtitle="Cards, UPI, Cash & Bank accounts used when logging entries"
                theme={theme}
              />
              <View style={styles.chipRow}>
                {paymentMethods.map((pm) => (
                  <View
                    key={pm.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: theme.primarySoft,
                        borderColor: `${theme.primary}35`,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: theme.onPrimarySoft || theme.primary }]}>{pm.name}</Text>
                    {paymentMethods.length > 1 ? (
                      <Pressable
                        onPress={async () => {
                          await onSavePaymentMethod?.({ ...pm, active: false });
                          setMetaMsg({ type: 'success', text: `Removed "${pm.name}"` });
                        }}
                        style={webCursor}
                      >
                        <Ionicons name="close-circle" size={15} color={theme.primary} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center' }}>
                <InputField
                  placeholder="e.g. HDFC Card"
                  value={newPm}
                  onChangeText={setNewPm}
                  theme={theme}
                  style={{ flex: 1, minWidth: 0 }}
                />
                <AppButton
                  title="Add"
                  icon="add"
                  size="md"
                  disabled={savingMeta || !newPm.trim()}
                  onPress={async () => {
                    const name = newPm.trim();
                    if (!name) return;
                    setSavingMeta(true);
                    try {
                      await onSavePaymentMethod?.({ name });
                      setNewPm('');
                      setMetaMsg({ type: 'success', text: `Added payment channel "${name}"` });
                    } catch (err) {
                      setMetaMsg({ type: 'error', text: err?.message || 'Could not add payment channel' });
                    } finally {
                      setSavingMeta(false);
                    }
                  }}
                  theme={theme}
                />
              </View>
            </Card>

            {/* Categories & Envelopes */}
            <Card theme={theme}>
              <SectionHeader
                title="Categories & Budget Envelopes"
                subtitle="Tap any category to rename, adjust budget, or manage sub-categories"
                theme={theme}
              />

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: RADII.md,
                  backgroundColor: theme.surfaceAlt,
                  borderWidth: 1,
                  borderColor: theme.border,
                  marginBottom: 12,
                }}
              >
                <View style={{ minWidth: 0 }}>
                  <Text style={[styles.microLabel, { color: theme.textMuted }]}>TOTAL EXPENSE CAP</Text>
                  <Text style={{ fontSize: 13.5, fontWeight: '800', color: theme.text, marginTop: 2 }}>
                    {formatMoney(totalExpenseCap, settings, false)}
                    {monthlyIncome > 0
                      ? ` / ${formatMoney(monthlyIncome, settings, false)} Income (${capPct}%)`
                      : ''}
                  </Text>
                </View>
                {totalInvestTarget > 0 ? (
                  <Badge
                    label={`Invest Target: ${formatMoney(totalInvestTarget, settings, false)}`}
                    tone="success"
                    theme={theme}
                  />
                ) : null}
              </View>

              <View style={styles.chipRow}>
                {categories.map((c) => {
                  const active = (selectedCatId || categories[0]?.id) === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => setSelectedCatId(c.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={[styles.chipText, { color: active ? '#fff' : theme.text }]}>
                        {c.category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {activeCat ? (
                <View
                  style={[
                    styles.editCatBox,
                    { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                  ]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
                      Edit {activeCat.category}
                    </Text>
                    <Badge label={activeCat.type || 'Expense'} tone="neutral" theme={theme} />
                  </View>

                  <View style={{ flexDirection: isCompactWidth ? 'column' : 'row', gap: 8, marginBottom: 10 }}>
                    <View style={{ flex: 1.3, minWidth: 0 }}>
                      <Text style={[styles.microLabel, { color: theme.textSubtle, marginBottom: 4 }]}>NAME</Text>
                      <TextInput
                        style={[
                          styles.miniInput,
                          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                        ]}
                        placeholder="Category name"
                        placeholderTextColor={theme.textSubtle}
                        value={editCatName}
                        onChangeText={setEditCatName}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.microLabel, { color: theme.textSubtle, marginBottom: 4 }]}>MONTHLY BUDGET</Text>
                      <TextInput
                        style={[
                          styles.miniInput,
                          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                        ]}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={theme.textSubtle}
                        value={editCatBudget}
                        onChangeText={setEditCatBudget}
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                    <AppButton
                      title="Save Name / Budget"
                      size="sm"
                      loading={savingMeta}
                      onPress={async () => {
                        const cleanName = editCatName.trim();
                        const budget = Math.max(0, Number(editCatBudget || 0));
                        if (!cleanName || !Number.isFinite(budget)) return;
                        setSavingMeta(true);
                        try {
                          await onSaveCategory?.({ ...activeCat, category: cleanName, monthlyBudget: budget });
                          setMetaMsg({ type: 'success', text: `Saved "${cleanName}" (Budget: ${budget})` });
                        } catch (err) {
                          setMetaMsg({ type: 'error', text: err?.message || 'Could not update category' });
                        } finally {
                          setSavingMeta(false);
                        }
                      }}
                      theme={theme}
                      style={{ flex: 1 }}
                    />
                    {categories.length > 1 ? (
                      <AppButton
                        title="Remove"
                        size="sm"
                        variant="dangerSoft"
                        onPress={async () => {
                          await onSaveCategory?.({ ...activeCat, active: false });
                          setMetaMsg({ type: 'success', text: `Removed category "${activeCat.category}"` });
                        }}
                        theme={theme}
                      />
                    ) : null}
                  </View>

                  {activeSubs.length > 0 ? (
                    <View style={styles.chipRow}>
                      {activeSubs.map((sc) => (
                        <View
                          key={sc}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.border,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 5,
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>{sc}</Text>
                          <Pressable
                            onPress={async () => {
                              await onSaveCategory?.({
                                ...activeCat,
                                subcategories: activeSubs.filter((x) => x !== sc),
                              });
                              setMetaMsg({ type: 'success', text: `Removed sub-category "${sc}"` });
                            }}
                            style={webCursor}
                          >
                            <Ionicons name="close" size={13} color={theme.textMuted} />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center' }}>
                    <TextInput
                      style={[
                        styles.miniInput,
                        { flex: 1, minWidth: 0, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                      ]}
                      placeholder={`Add sub-category for ${activeCat.category}`}
                      placeholderTextColor={theme.textSubtle}
                      value={newSub}
                      onChangeText={setNewSub}
                    />
                    <AppButton
                      title="+ Sub"
                      size="sm"
                      variant="emerald"
                      disabled={!newSub.trim()}
                      onPress={async () => {
                        const clean = newSub.trim();
                        if (!clean) return;
                        await onSaveCategory?.({ ...activeCat, subcategories: [...activeSubs, clean] });
                        setNewSub('');
                        setMetaMsg({ type: 'success', text: `Added "${clean}" under ${activeCat.category}` });
                      }}
                      theme={theme}
                    />
                  </View>
                </View>
              ) : null}

              <Text style={[styles.label, { color: theme.textMuted, marginTop: 14 }]}>
                Create Custom Category
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <InputField
                  placeholder="e.g. Pets or Travel"
                  value={newCatName}
                  onChangeText={setNewCatName}
                  theme={theme}
                  style={{ flex: 1, minWidth: 140 }}
                />
                <AppButton
                  title={newCatType}
                  size="sm"
                  variant="secondary"
                  onPress={() => setNewCatType((t) => (t === 'Expense' ? 'Investment' : 'Expense'))}
                  theme={theme}
                />
                <AppButton
                  title="Create"
                  size="sm"
                  disabled={!newCatName.trim()}
                  onPress={async () => {
                    const name = newCatName.trim();
                    if (!name) return;
                    const created = await onSaveCategory?.({ category: name, type: newCatType, subcategories: [] });
                    if (created?.id) setSelectedCatId(created.id);
                    setNewCatName('');
                    setMetaMsg({ type: 'success', text: `Created category "${name}"` });
                  }}
                  theme={theme}
                />
              </View>
            </Card>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  outerWrap: { flex: 1 },
  wrap: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  microLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  chipText: { fontWeight: '700', fontSize: 12 },
  editCatBox: {
    marginTop: 8,
    padding: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  miniInput: {
    width: '100%',
    minWidth: 0,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    fontWeight: '600',
    fontSize: 13,
  },
});
