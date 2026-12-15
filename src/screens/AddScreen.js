import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../components/BottomSheet';
import { CategoryBadge } from '../components/CategoryBadge';
import { buildOccurredAtIso, generateUuid, getClientTimeZone, getCurrencySymbol, todayIsoDate } from '../utils/format';
import { ENV_CONFIG } from '../config/env';
import { parseQuickEntry } from '../utils/nlParser';
import { formatTime12h, parseBankSmsClient } from '../utils/smsParser';
import { RADII, useResponsive, webCursor } from '../theme';
import {
  AlertBanner,
  AppButton,
  Badge,
  Card,
  InputField,
  SegmentedControl,
} from '../components/ui/AppPrimitives';

const FALLBACK_MODES = ['UPI', 'Card', 'Cash', 'NetBanking'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'];

export function AddScreen({
  theme,
  categories,
  paymentMethods = [],
  settings,
  onSubmit,
  onSaveSettings,
  onSaveCategory,
  onSavePaymentMethod,
  onReadClipboard,
}) {
  const [entryType, setEntryType] = useState('All');
  const [amountStr, setAmountStr] = useState('0');
  const [amountFocused, setAmountFocused] = useState(false);
  const amountInputRef = useRef(null);
  const [category, setCategory] = useState(categories[0]?.category || ENV_CONFIG.defaultCategoryName);
  const [subCategory, setSubCategory] = useState('');
  const [paymentMode, setPaymentMode] = useState(paymentMethods[0]?.name || ENV_CONFIG.defaultPaymentMode);
  const [moodTag, setMoodTag] = useState('None');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [myShare, setMyShare] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [incomeMode, setIncomeMode] = useState('add'); // 'add' | 'set'
  const [incomeInput, setIncomeInput] = useState('');
  const [smsText, setSmsText] = useState('');
  const [quickText, setQuickText] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ type: '', text: '' });

  // Custom Category / Sub-category / Payment Type modal state
  const [customModal, setCustomModal] = useState(''); // 'category' | 'subcategory' | 'payment' | ''
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('Expense');
  const [newCatSubs, setNewCatSubs] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newPmName, setNewPmName] = useState('');

  const { isDesktop, isWide, padX, gridGap } = useResponsive();

  const currencySymbol = getCurrencySymbol(settings?.Currency);
  const currentSalary = Number(settings?.MonthlySalary || 0);

  const visibleCategories = useMemo(
    () => (entryType === 'All' ? categories : categories.filter((c) => c.type === entryType)),
    [categories, entryType]
  );

  const selectedCatObj = useMemo(
    () => categories.find((c) => c.category === category) || visibleCategories[0] || null,
    [categories, visibleCategories, category]
  );

  const activeEntryRecordType = selectedCatObj?.type === 'Investment' ? 'Investment' : 'Expense';
  const isInvestmentEntry = activeEntryRecordType === 'Investment';

  const subCategories = useMemo(
    () => (Array.isArray(selectedCatObj?.subcategories) ? selectedCatObj.subcategories : []),
    [selectedCatObj]
  );

  const modeList = useMemo(() => {
    const names = (paymentMethods || []).filter((p) => p.active !== false).map((p) => p.name);
    return names.length ? names : FALLBACK_MODES;
  }, [paymentMethods]);

  useEffect(() => {
    if (visibleCategories.length && !visibleCategories.some((c) => c.category === category)) {
      setCategory(visibleCategories[0].category);
      setSubCategory('');
    }
  }, [visibleCategories, category]);

  useEffect(() => {
    if (modeList.length && !modeList.includes(paymentMode)) {
      setPaymentMode(modeList[0]);
    }
  }, [modeList, paymentMode]);

  function showNotice(type, text) {
    setToast({ type, text });
    if (type === 'success') {
      setTimeout(() => setToast((curr) => (curr.text === text ? { type: '', text: '' } : curr)), 2800);
    }
  }

  function onKeyPress(key) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setAmountStr((prev) => {
      if (key === 'BACK') return prev.length <= 1 ? '0' : prev.slice(0, -1);
      if (key === '.') return prev.includes('.') ? prev : `${prev}.`;
      if (prev === '0') return key;
      if (prev.length >= 8) return prev;
      return `${prev}${key}`;
    });
  }

  function handleDirectAmountChange(raw) {
    const cleaned = String(raw || '').replace(/[^0-9.]/g, '');
    if (!cleaned) {
      setAmountStr('0');
      return;
    }
    const parts = cleaned.split('.');
    let normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    if (normalized.startsWith('.')) {
      normalized = `0${normalized}`;
    } else {
      normalized = normalized.replace(/^0+(?=\d)/, '');
    }
    setAmountStr((normalized || '0').slice(0, 9));
  }

  function applyQuickText(text) {
    setQuickText(text);
    const parsed = parseQuickEntry(text, categories);
    if (parsed.amount) setAmountStr(parsed.amount);
    if (parsed.paymentMode) setPaymentMode(parsed.paymentMode);
    if (parsed.category) setCategory(parsed.category);
    if (parsed.description) setDescription(parsed.description);
  }

  async function handleSave() {
    const num = Number(amountStr);
    if (!(num > 0)) {
      showNotice('error', 'Enter an amount above 0 before saving.');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaving(true);
    setToast({ type: '', text: '' });
    try {
      await onSubmit({
        id: generateUuid(),
        date,
        txTime: formatTime12h(),
        occurredAt: buildOccurredAtIso(date),
        txTimezone: getClientTimeZone(),
        category,
        subCategory,
        merchant: merchant.trim(),
        amount: num,
        myShareAmount: myShare ? Number(myShare) : num,
        paymentMode,
        moodTag,
        description: description.trim(),
      });
      setAmountStr('0');
      setSubCategory('');
      setMerchant('');
      setDescription('');
      setMyShare('');
      setQuickText('');
      setMoodTag('None');
      showNotice('success', 'Entry saved to your Ledger.');
    } catch (err) {
      showNotice('error', err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCategory() {
    const clean = newCatName.trim();
    if (!clean || !onSaveCategory) return;
    setSaving(true);
    try {
      const subs = newCatSubs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const saved = await onSaveCategory({
        category: clean,
        type: newCatType,
        subcategories: subs,
      });
      setCategory(saved.category);
      setSubCategory(subs[0] || '');
      setNewCatName('');
      setNewCatSubs('');
      setCustomModal('');
    } catch (err) {
      showNotice('error', err.message || 'Could not create category');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateSubCategory() {
    const clean = newSubName.trim();
    if (!clean || !selectedCatObj || !onSaveCategory) return;
    setSaving(true);
    try {
      const updatedSubs = Array.from(new Set([...(selectedCatObj.subcategories || []), clean]));
      await onSaveCategory({
        ...selectedCatObj,
        subcategories: updatedSubs,
      });
      setSubCategory(clean);
      setNewSubName('');
      setCustomModal('');
    } catch (err) {
      showNotice('error', err.message || 'Could not add sub-category');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreatePaymentMethod() {
    const clean = newPmName.trim();
    if (!clean || !onSavePaymentMethod) return;
    setSaving(true);
    try {
      const saved = await onSavePaymentMethod({ name: clean });
      setPaymentMode(saved.name);
      setNewPmName('');
      setCustomModal('');
    } catch (err) {
      showNotice('error', err.message || 'Could not add payment type');
    } finally {
      setSaving(false);
    }
  }

  const parsedSmsList = useMemo(() => {
    const blocks = smsText
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean);
    return blocks.map((raw) => ({ raw, ...parseBankSmsClient(raw, categories) }));
  }, [smsText, categories]);

  async function handleSaveIncome() {
    const val = Number(incomeInput);
    if (!Number.isFinite(val) || val <= 0) {
      showNotice('error', 'Enter an income amount above 0.');
      return;
    }
    if (!onSaveSettings) return;
    setSaving(true);
    try {
      const nextSalary = incomeMode === 'add' ? currentSalary + val : val;
      await onSaveSettings({ MonthlySalary: nextSalary, QuickSetupDone: true });
      setIncomeInput('');
      setIncomeOpen(false);
      showNotice('success', `Monthly income updated to ${currencySymbol}${nextSalary.toLocaleString('en-IN')}!`);
    } catch (err) {
      showNotice('error', err?.message || 'Could not update income');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveParsedSms() {
    const valid = parsedSmsList.filter((item) => !item.ignored);
    if (!valid.length) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaving(true);
    try {
      for (const item of valid) {
        await onSubmit(item.transaction);
      }
      setSmsText('');
      setSmsOpen(false);
      showNotice('success', `${valid.length} SMS ${valid.length === 1 ? 'entry' : 'entries'} auto-logged!`);
    } catch (err) {
      showNotice('error', err.message || 'SMS import failed');
    } finally {
      setSaving(false);
    }
  }

  const modalBoxStyle = {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderRadius: isWide ? RADII.xl : 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: padX,
          paddingTop: isWide ? 20 : 10,
          paddingBottom: 28,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Filter & Smart Actions */}
        <View
          style={[
            styles.topRow,
            {
              flexDirection: isWide ? 'row' : 'column',
              alignItems: isWide ? 'center' : 'stretch',
              marginBottom: gridGap,
            },
          ]}
        >
          <SegmentedControl
            options={[
              { key: 'All', label: 'All' },
              { key: 'Expense', label: 'Debit' },
              { key: 'Investment', label: 'Invest' },
            ]}
            value={entryType}
            onChange={(val) => {
              Haptics.selectionAsync().catch(() => {});
              setEntryType(val);
            }}
            theme={theme}
            style={{ width: isWide ? 280 : '100%' }}
          />

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <AppButton
              title="Auto SMS"
              icon="chatbubble-ellipses-outline"
              variant="soft"
              size="sm"
              onPress={() => setSmsOpen(true)}
              theme={theme}
            />
            {onSaveSettings ? (
              <AppButton
                title="Income +"
                icon="cash-outline"
                variant="secondary"
                size="sm"
                onPress={() => {
                  setIncomeMode('add');
                  setIncomeInput('');
                  setIncomeOpen(true);
                }}
                theme={theme}
              />
            ) : null}
            {!isWide ? (
              <AppButton
                title="Note / Split"
                icon="sparkles-outline"
                variant="secondary"
                size="sm"
                onPress={() => setDetailsOpen(true)}
                theme={theme}
              />
            ) : null}
          </View>
        </View>

        {toast.text ? (
          <AlertBanner
            text={toast.text}
            tone={toast.type === 'success' ? 'success' : 'error'}
            onDismiss={() => setToast({ type: '', text: '' })}
            theme={theme}
            style={{ marginBottom: gridGap }}
          />
        ) : null}

        {/* Responsive Workspace Grid: Two-Column on Wide/Desktop, Single-Column Keypad on Mobile */}
        <View style={[isWide ? styles.wideGrid : undefined, { gap: gridGap }]}>
          {/* LEFT COLUMN: Amount Display + Categories + Subcategories + Payment & Mood */}
          <View style={isWide ? { flex: 1.15, gap: gridGap } : { gap: 10 }}>
            <Card theme={theme} padding={isWide ? 22 : 16}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <Badge
                  label={isInvestmentEntry ? 'INVESTMENT • SIP / ASSET (+)' : 'DEBIT • EXPENSE OUTFLOW (-)'}
                  tone={isInvestmentEntry ? 'success' : 'danger'}
                  icon={isInvestmentEntry ? 'trending-up-outline' : 'arrow-up-circle-outline'}
                  theme={theme}
                />
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Badge
                    label={`${category}${subCategory ? ` › ${subCategory}` : ''}`}
                    tone="primary"
                    theme={theme}
                  />
                  <Badge label={paymentMode} tone="indigo" theme={theme} />
                  {moodTag !== 'None' ? (
                    <Badge
                      label={moodTag}
                      tone={moodTag === 'Regret' ? 'danger' : moodTag === 'Joy' ? 'success' : 'neutral'}
                      theme={theme}
                    />
                  ) : null}
                </View>
              </View>

              <Pressable
                onPress={() => amountInputRef.current?.focus()}
                style={styles.amountHero}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.currency, { color: isInvestmentEntry ? theme.emerald : theme.rose }]}
                >
                  {isInvestmentEntry ? `+${currencySymbol}` : `-${currencySymbol}`}
                </Text>
                <TextInput
                  ref={amountInputRef}
                  value={amountFocused && amountStr === '0' ? '' : amountStr}
                  placeholder="0"
                  placeholderTextColor={theme.textSubtle}
                  onFocus={() => setAmountFocused(true)}
                  onBlur={() => {
                    setAmountFocused(false);
                    setAmountStr((prev) => (prev === '' || prev === '.' ? '0' : prev));
                  }}
                  onChangeText={handleDirectAmountChange}
                  keyboardType={Platform.OS === 'ios' ? 'decimal-pad' : 'numeric'}
                  inputMode="decimal"
                  returnKeyType="done"
                  showSoftInputOnFocus
                  selectTextOnFocus
                  maxLength={9}
                  accessibilityLabel="Transaction amount"
                  style={[
                    styles.amountDigits,
                    {
                      color: theme.text,
                      width: Math.max(48, Math.min(220, (amountStr.length || 1) * 28 + 14)),
                      maxWidth: '72%',
                      textAlign: 'center',
                      paddingVertical: 0,
                      paddingHorizontal: 2,
                      ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null),
                    },
                  ]}
                />
              </Pressable>

              {/* Quick-add amount pills matching Figma */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12 }}>
                {[100, 500, 1000, 5000].map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setAmountStr((prev) => {
                        const base = Number(prev) || 0;
                        return String(Math.min(9999999, base + preset));
                      });
                    }}
                    style={({ hovered }) => [
                      {
                        paddingHorizontal: 13,
                        paddingVertical: 6,
                        borderRadius: RADII.pill,
                        backgroundColor: hovered ? theme.primarySoft : theme.surfaceAlt,
                        borderWidth: 1,
                        borderColor: theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text, fontVariant: ['tabular-nums'] }}>
                      +{currencySymbol}{preset.toLocaleString('en-IN')}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {isWide ? (
                <InputField
                  placeholder='Quick Parse e.g. "240 coffee swiggy upi" (auto-fills below)'
                  icon="flash-outline"
                  value={quickText}
                  onChangeText={applyQuickText}
                  theme={theme}
                  style={{ marginTop: 10 }}
                />
              ) : null}
            </Card>

            {/* Category Picker */}
            <Card theme={theme} padding={isWide ? 18 : 12}>
              <View style={styles.cardTitleRow}>
                <Text style={[styles.cardLabel, { color: theme.textMuted }]}>CATEGORY</Text>
                <Pressable
                  onPress={() => setCustomModal('category')}
                  style={[styles.inlineAction, { backgroundColor: theme.emeraldSoft }, webCursor]}
                >
                  <Ionicons name="add" size={13} color={theme.emerald} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.emerald }}>New Category</Text>
                </Pressable>
              </View>

              <View style={styles.wrapChips}>
                {visibleCategories.map((c) => {
                  const active = c.category === category;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setCategory(c.category);
                        setSubCategory('');
                      }}
                      style={({ hovered }) => [
                        styles.catPill,
                        {
                          backgroundColor: active
                            ? theme.primary
                            : hovered
                              ? theme.surfaceHover
                              : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <CategoryBadge
                        name={c.category}
                        icon={c.icon}
                        size={22}
                        iconSize={11}
                        inverted={active}
                      />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : theme.text }}>
                        {c.category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Sub-categories */}
              <View style={[styles.cardTitleRow, { marginTop: 14 }]}>
                <Text style={[styles.cardLabel, { color: theme.textMuted }]}>SUB-CATEGORY</Text>
                <Pressable
                  onPress={() => setCustomModal('subcategory')}
                  style={[styles.inlineAction, { backgroundColor: theme.primarySoft }, webCursor]}
                >
                  <Ionicons name="add" size={13} color={theme.primary} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>Sub-category</Text>
                </Pressable>
              </View>
              <View style={styles.wrapChips}>
                {subCategories.length === 0 ? (
                  <Text style={{ fontSize: 11, color: theme.textSubtle }}>
                    Optional — add custom sub-categories for {category}.
                  </Text>
                ) : (
                  subCategories.map((sc) => {
                    const active = subCategory === sc;
                    return (
                      <Pressable
                        key={sc}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSubCategory((prev) => (prev === sc ? '' : sc));
                        }}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                            borderColor: active ? theme.primary : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? (theme.onPrimarySoft || theme.primary) : theme.textMuted }}>
                          {sc}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </View>

              {/* Payment Type & Mood */}
              <View style={[styles.cardTitleRow, { marginTop: 14 }]}>
                <Text style={[styles.cardLabel, { color: theme.textMuted }]}>PAYMENT METHOD &amp; MOOD</Text>
                <Pressable
                  onPress={() => setCustomModal('payment')}
                  style={[styles.inlineAction, { backgroundColor: theme.indigoSoft }, webCursor]}
                >
                  <Ionicons name="add" size={13} color={theme.indigo} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.indigo }}>Payment</Text>
                </Pressable>
              </View>
              <View style={styles.wrapChips}>
                {modeList.map((m) => {
                  const active = paymentMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setPaymentMode(m);
                      }}
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? (theme.onPrimarySoft || theme.primary) : theme.textMuted }}>
                        {m}
                      </Text>
                    </Pressable>
                  );
                })}
                {['Essential', 'Joy', 'Regret'].map((mood) => {
                  const active = moodTag === mood;
                  const color = mood === 'Regret' ? theme.rose : mood === 'Joy' ? theme.emerald : theme.indigo;
                  return (
                    <Pressable
                      key={mood}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setMoodTag((prev) => (prev === mood ? 'None' : mood));
                      }}
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor: active ? `${color}22` : theme.surface,
                          borderColor: active ? color : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: active ? color : theme.textMuted }}>
                        {mood}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          </View>

          {/* RIGHT COLUMN: Where/Why/Split/Date + Keypad + Submit */}
          <View style={isWide ? { flex: 0.88, gap: gridGap } : { gap: 10, marginTop: 10 }}>
            <Card theme={theme} padding={isWide ? 18 : 14}>
              <Text style={[styles.cardLabel, { color: theme.textMuted, marginBottom: 10 }]}>DETAILS</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: isWide ? 10 : 0 }}>
                <InputField
                  label={isWide ? 'Where (Merchant)' : undefined}
                  placeholder="Where (Swiggy, Shell...)"
                  value={merchant}
                  onChangeText={setMerchant}
                  theme={theme}
                  style={{ flex: 0.95 }}
                />
                <InputField
                  label={isWide ? 'Why (Description)' : undefined}
                  placeholder="Why / Description..."
                  value={description}
                  onChangeText={setDescription}
                  theme={theme}
                  style={{ flex: 1.15 }}
                />
              </View>

              {isWide ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <InputField
                    label="Date (YYYY-MM-DD)"
                    value={date}
                    onChangeText={setDate}
                    theme={theme}
                    style={{ flex: 1 }}
                  />
                  <InputField
                    label="My Share Only (Split)"
                    keyboardType="numeric"
                    placeholder="Blank = full amount"
                    value={myShare}
                    onChangeText={setMyShare}
                    theme={theme}
                    style={{ flex: 1 }}
                  />
                </View>
              ) : null}
            </Card>

            {/* Tactile Numeric Keypad */}
            <Card theme={theme} padding={14}>
              <View style={styles.keypadGrid}>
                {KEYS.map((k) => (
                  <Pressable
                    key={k}
                    onPress={() => onKeyPress(k)}
                    style={({ pressed, hovered }) => [
                      styles.keyBtn,
                      {
                        backgroundColor: pressed
                          ? theme.primarySoft
                          : hovered
                            ? (theme.surfaceContainerHigh || theme.border)
                            : theme.surfaceAlt,
                        borderColor: 'transparent',
                        borderRadius: RADII.md,
                      },
                      webCursor,
                    ]}
                  >
                    {k === 'BACK' ? (
                      <Ionicons name="backspace-outline" size={21} color={theme.text} />
                    ) : (
                      <Text style={[styles.keyText, { color: theme.text }]}>{k}</Text>
                    )}
                  </Pressable>
                ))}
              </View>

              <AppButton
                title={
                  saving
                    ? 'Saving...'
                    : isInvestmentEntry
                      ? 'Save Investment (+)'
                      : 'Save Debit / Expense (-)'
                }
                icon="checkmark-circle"
                variant={isInvestmentEntry ? 'emerald' : 'primary'}
                size="lg"
                loading={saving}
                onPress={handleSave}
                theme={theme}
                style={{ marginTop: 12 }}
              />
            </Card>
          </View>
        </View>
      </ScrollView>

      {/* Monthly Income BottomSheet */}
      <BottomSheet
        isOpen={incomeOpen}
        onClose={() => setIncomeOpen(false)}
        title="Record Monthly Income"
        subtitle={`Current monthly income: ${currencySymbol}${currentSalary.toLocaleString('en-IN')}`}
        theme={theme}
        maxWidth={480}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton title="Cancel" variant="secondary" onPress={() => setIncomeOpen(false)} theme={theme} style={{ flex: 1 }} />
            <AppButton
              title={incomeMode === 'add' ? 'Add to Income' : 'Set Monthly Income'}
              variant="emerald"
              loading={saving}
              onPress={handleSaveIncome}
              theme={theme}
              style={{ flex: 1.6 }}
            />
          </View>
        }
      >
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {[
            { key: 'add', label: 'Add Bonus / Extra Credit' },
            { key: 'set', label: 'Replace Monthly Total' },
          ].map((m) => {
            const active = incomeMode === m.key;
            return (
              <Pressable
                key={m.key}
                onPress={() => setIncomeMode(m.key)}
                style={[
                  styles.miniChip,
                  {
                    flex: 1,
                    alignItems: 'center',
                    backgroundColor: active ? theme.emerald : theme.surfaceAlt,
                    borderColor: active ? theme.emerald : theme.border,
                  },
                  webCursor,
                ]}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? '#FFFFFF' : theme.textMuted }}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <InputField
          label={incomeMode === 'add' ? `Amount to Add (${currencySymbol})` : `New Monthly Income (${currencySymbol})`}
          keyboardType="numeric"
          placeholder="e.g. 5000"
          value={incomeInput}
          onChangeText={setIncomeInput}
          theme={theme}
        />
      </BottomSheet>

      {/* Optional Details / Smart Parse BottomSheet */}
      <BottomSheet
        isOpen={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Smart Parse, Split & Note"
        theme={theme}
        maxWidth={520}
        footer={
          <AppButton title="Done" variant="emerald" size="lg" onPress={() => setDetailsOpen(false)} theme={theme} />
        }
      >
        <InputField
          label="Quick Type (auto-fills amount & category)"
          placeholder='e.g. "240 coffee upi"'
          value={quickText}
          onChangeText={applyQuickText}
          theme={theme}
          style={{ marginBottom: 10 }}
        />
        <InputField
          label="My Share Only (for split bills)"
          keyboardType="numeric"
          placeholder="Leave blank if full amount is yours"
          value={myShare}
          onChangeText={setMyShare}
          theme={theme}
          style={{ marginBottom: 10 }}
        />
        <InputField
          label="Date (yyyy-mm-dd)"
          value={date}
          onChangeText={setDate}
          theme={theme}
          style={{ marginBottom: 10 }}
        />
        <InputField
          label="Description"
          placeholder="Optional note"
          value={description}
          onChangeText={setDescription}
          theme={theme}
        />
      </BottomSheet>

      {/* Auto SMS Reader BottomSheet */}
      <BottomSheet
        isOpen={smsOpen}
        onClose={() => setSmsOpen(false)}
        title="Auto-Read Bank / UPI SMS"
        subtitle="Paste one or more bank SMS alerts (separate multiple with a blank line). OTPs & credits are skipped automatically."
        headerRight={
          onReadClipboard ? (
            <AppButton
              title="Paste Clipboard"
              variant="soft"
              size="sm"
              onPress={async () => {
                const clip = await onReadClipboard();
                if (clip) setSmsText((prev) => (prev ? `${prev}\n\n${clip}` : clip));
              }}
              theme={theme}
            />
          ) : null
        }
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton title="Close" variant="secondary" onPress={() => setSmsOpen(false)} theme={theme} style={{ flex: 1 }} />
            <AppButton
              title={saving ? 'Logging...' : `Auto-Log (${parsedSmsList.filter((x) => !x.ignored).length})`}
              loading={saving}
              onPress={handleSaveParsedSms}
              theme={theme}
              style={{ flex: 2 }}
            />
          </View>
        }
        theme={theme}
        maxWidth={540}
      >
        <InputField
          multiline
          placeholder="Paste bank or UPI debit SMS here..."
          value={smsText}
          onChangeText={setSmsText}
          theme={theme}
        />
        <View style={{ marginTop: 10 }}>
          {parsedSmsList.map((item, idx) => (
            <View
              key={idx}
              style={{
                padding: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: item.ignored ? theme.surfaceAlt : theme.emeraldSoft,
                marginBottom: 6,
              }}
            >
              {item.ignored ? (
                <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
                  Skipped: {item.reason}
                </Text>
              ) : (
                <Text style={{ fontSize: 12, color: theme.text, fontWeight: '700', lineHeight: 17 }}>
                  ✓ {currencySymbol}
                  {item.transaction.amount} • Where: {item.transaction.merchant}
                  {'\n'}Why: {item.transaction.category}
                  {item.transaction.subCategory ? ` › ${item.transaction.subCategory}` : ''} •{' '}
                  {item.transaction.txTime || item.transaction.date} ({item.transaction.paymentMode})
                </Text>
              )}
            </View>
          ))}
        </View>
      </BottomSheet>

      {/* Custom Category / Sub-Category / Payment Type BottomSheet */}
      <BottomSheet
        isOpen={Boolean(customModal)}
        onClose={() => setCustomModal('')}
        title={
          customModal === 'category'
            ? 'New Custom Category'
            : customModal === 'subcategory'
              ? `Add Sub-Category (${category})`
              : 'New Payment Type'
        }
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <AppButton title="Cancel" variant="secondary" onPress={() => setCustomModal('')} theme={theme} style={{ flex: 1 }} />
            <AppButton
              title="Save to Account"
              variant="emerald"
              loading={saving}
              onPress={
                customModal === 'category'
                  ? handleCreateCategory
                  : customModal === 'subcategory'
                    ? handleCreateSubCategory
                    : handleCreatePaymentMethod
              }
              theme={theme}
              style={{ flex: 1.8 }}
            />
          </View>
        }
        theme={theme}
        maxWidth={500}
      >
        {customModal === 'category' ? (
          <View style={{ gap: 12 }}>
            <InputField
              label="Category Name"
              placeholder="e.g. Pets, Education, Freelance"
              value={newCatName}
              onChangeText={setNewCatName}
              theme={theme}
            />
            <View>
              <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Type</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['Expense', 'Investment'].map((tp) => {
                  const active = newCatType === tp;
                  return (
                    <Pressable
                      key={tp}
                      onPress={() => setNewCatType(tp)}
                      style={[
                        styles.miniChip,
                        {
                          backgroundColor: active ? theme.primary : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#fff' : theme.textMuted }}>
                        {tp}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <InputField
              label="Sub-categories (optional, comma separated)"
              placeholder="e.g. Vet, Grooming, Food"
              value={newCatSubs}
              onChangeText={setNewCatSubs}
              theme={theme}
            />
          </View>
        ) : customModal === 'subcategory' ? (
          <InputField
            label="Sub-category Name"
            placeholder="e.g. Tea, Fine Dining, Parking"
            value={newSubName}
            onChangeText={setNewSubName}
            theme={theme}
          />
        ) : (
          <InputField
            label="Payment Type Name"
            placeholder="e.g. HDFC Credit Card, GPay, Sodexo"
            value={newPmName}
            onChangeText={setNewPmName}
            theme={theme}
          />
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  wideGrid: { flexDirection: 'row', alignItems: 'flex-start' },
  amountHero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    maxWidth: '100%',
  },
  currency: {
    fontSize: 30,
    fontWeight: '900',
    marginRight: 4,
    flexShrink: 0,
    ...(Platform.OS === 'web' ? { whiteSpace: 'nowrap' } : null),
  },
  amountDigits: { fontSize: 44, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99 },
  hScroll: { gap: 8, alignItems: 'center' },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  catPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  miniChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  keypadGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  keyBtn: { width: '31.8%', height: 48, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 20, fontWeight: '800' },
  modalOverlay: { flex: 1 },
  modalCard: { borderWidth: 1, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
});
