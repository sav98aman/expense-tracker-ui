import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../components/BottomSheet';
import { OptionDropdown } from '../components/OptionDropdown';
import { buildSubCategoryOptions } from '../utils/categoryHelpers';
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
import { useI18n } from '../i18n/I18nContext';

const FALLBACK_MODES = ['UPI', 'Card', 'Cash', 'NetBanking'];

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
  const [entryType, setEntryType] = useState('Expense');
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

  const { isWide, padX, gridGap } = useResponsive();
  const { t, formatDate } = useI18n();

  const currencySymbol = getCurrencySymbol(settings?.Currency);
  const currentSalary = Number(settings?.MonthlySalary || 0);
  const numericAmount = Number(amountStr) || 0;
  const formattedDateChip = useMemo(() => {
    const today = todayIsoDate();
    if (date === today) return t('common.today');
    const d = new Date(`${date}T00:00:00`);
    if (Number.isNaN(d.getTime())) return date;
    return formatDate(d, { day: 'numeric', month: 'short' });
  }, [date, t, formatDate]);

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

  const subCategoryOptions = useMemo(
    () => buildSubCategoryOptions(selectedCatObj),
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
      showNotice('error', t('add.errorAmount'));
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
      showNotice('success', t('add.savedSuccess'));
    } catch (err) {
      showNotice('error', err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCategoryCustom({ category: catName, type: catType, subcategories: subs = [] }) {
    if (!onSaveCategory) throw new Error('Category saving unavailable');
    const saved = await onSaveCategory({
      category: catName,
      type: catType || (entryType === 'Investment' ? 'Investment' : 'Expense'),
      subcategories: subs,
    });
    setCategory(saved.category);
    setSubCategory(subs[0] || '');
    return saved.category;
  }

  async function handleCreateSubCategoryCustom({ name, names }) {
    if (!selectedCatObj || !onSaveCategory) throw new Error('Select a category first');
    const toAdd = Array.isArray(names) && names.length ? names : [name];
    const updatedSubs = Array.from(new Set([...(selectedCatObj.subcategories || []), ...toAdd].filter(Boolean)));
    await onSaveCategory({
      ...selectedCatObj,
      subcategories: updatedSubs,
    });
    const selectedName = toAdd[0] || name;
    setSubCategory(selectedName);
    return selectedName;
  }

  async function handleCreatePaymentCustom({ name }) {
    if (!onSavePaymentMethod) throw new Error('Payment method saving unavailable');
    const saved = await onSavePaymentMethod({ name });
    setPaymentMode(saved.name);
    return saved.name;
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

  const saveButtonTitle = saving
    ? t('add.saving')
    : numericAmount > 0
      ? t(isInvestmentEntry ? 'add.saveInvestAmt' : 'add.saveExpenseAmt', {
          amount: `${currencySymbol}${numericAmount.toLocaleString('en-IN')}`,
        })
      : t(isInvestmentEntry ? 'add.saveInvest' : 'add.saveExpense');

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: padX,
          paddingTop: isWide ? 20 : 10,
          paddingBottom: isWide ? 28 : 20,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Top Entry Type & Smart Actions */}
        <View
          style={[
            styles.topRow,
            {
              flexDirection: isWide ? 'row' : 'column',
              alignItems: isWide ? 'center' : 'stretch',
              marginBottom: isWide ? gridGap : 10,
              gap: isWide ? 10 : 8,
            },
          ]}
        >
          <SegmentedControl
            options={[
              { key: 'Expense', label: t('add.tabExpense') },
              { key: 'Investment', label: t('add.tabInvest') },
              { key: 'All', label: t('add.tabAll') },
            ]}
            value={entryType}
            onChange={(val) => {
              Haptics.selectionAsync().catch(() => {});
              setEntryType(val);
            }}
            theme={theme}
            style={{ width: isWide ? 280 : '100%' }}
          />

          <View style={[styles.actionRow, !isWide && { width: '100%' }]}>
            <Pressable
              onPress={() => setSmsOpen(true)}
              style={({ pressed, hovered }) => [
                styles.quickActionPill,
                !isWide && { flex: 1 },
                {
                  backgroundColor: hovered ? theme.primarySoft : theme.primarySoft,
                  borderColor: `${theme.primary}25`,
                  opacity: pressed ? 0.8 : 1,
                },
                webCursor,
              ]}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={14} color={theme.onPrimarySoft || theme.primary} />
              <Text style={[styles.quickActionText, { color: theme.onPrimarySoft || theme.primary }]} numberOfLines={1}>
                {t('add.autoSms')}
              </Text>
            </Pressable>

            {onSaveSettings ? (
              <Pressable
                onPress={() => {
                  setIncomeMode('add');
                  setIncomeInput('');
                  setIncomeOpen(true);
                }}
                style={({ pressed, hovered }) => [
                  styles.quickActionPill,
                  !isWide && { flex: 1 },
                  {
                    backgroundColor: hovered ? theme.emeraldSoft : theme.surface,
                    borderColor: theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="add-circle-outline" size={14} color={theme.emerald} />
                <Text style={[styles.quickActionText, { color: theme.text }]} numberOfLines={1}>
                  {t('add.income')}
                </Text>
              </Pressable>
            ) : null}

            {!isWide ? (
              <Pressable
                onPress={() => setDetailsOpen(true)}
                style={({ pressed, hovered }) => [
                  styles.quickActionPill,
                  { flex: 1 },
                  {
                    backgroundColor: hovered ? theme.surfaceAlt : theme.surface,
                    borderColor: myShare ? theme.primary : theme.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="cut-outline" size={14} color={myShare ? theme.primary : theme.textMuted} />
                <Text style={[styles.quickActionText, { color: myShare ? theme.primary : theme.text }]} numberOfLines={1}>
                  {myShare ? `Split ₹${myShare}` : t('add.splitDate')}
                </Text>
              </Pressable>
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

        {/* Responsive Workspace Grid: Two-Column on Wide/Desktop, Single-Column on Mobile */}
        <View style={[isWide ? styles.wideGrid : undefined, { gap: isWide ? gridGap : 10 }]}>
          {/* LEFT COLUMN: Amount Hero + Categories & Payment */}
          <View style={isWide ? { flex: 1.15, gap: gridGap } : { gap: 10 }}>
            <Card
              theme={theme}
              padding={isWide ? 20 : 14}
              style={{
                borderColor: amountFocused
                  ? isInvestmentEntry
                    ? theme.emerald
                    : theme.primary
                  : theme.border,
              }}
            >
              {/* Clean Amount Header: Type + Date Chip */}
              <View style={styles.amountHeaderRow}>
                <Badge
                  label={isInvestmentEntry ? t('add.investBadge') : t('add.expenseBadge')}
                  tone={isInvestmentEntry ? 'success' : 'danger'}
                  icon={isInvestmentEntry ? 'trending-up-outline' : 'arrow-up-circle-outline'}
                  theme={theme}
                />

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {numericAmount > 0 ? (
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setAmountStr('0');
                      }}
                      hitSlop={6}
                      style={[
                        styles.clearPill,
                        { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                        webCursor,
                      ]}
                    >
                      <Ionicons name="close" size={12} color={theme.textMuted} />
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>{t('common.clear')}</Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => setDetailsOpen(true)}
                    style={({ pressed }) => [
                      styles.dateChip,
                      {
                        backgroundColor: theme.surfaceAlt,
                        borderColor: theme.border,
                        opacity: pressed ? 0.78 : 1,
                      },
                      webCursor,
                    ]}
                  >
                    <Ionicons name="calendar-outline" size={12} color={theme.textMuted} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>
                      {formattedDateChip}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Hero Amount Input */}
              <Pressable
                onPress={() => amountInputRef.current?.focus()}
                style={[
                  styles.amountHero,
                  !isWide && { paddingVertical: 8 },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.currency,
                    !isWide && { fontSize: 28 },
                    { color: isInvestmentEntry ? theme.emerald : theme.rose },
                  ]}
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
                  keyboardType={Platform.OS === 'web' ? 'numeric' : 'decimal-pad'}
                  inputMode="decimal"
                  returnKeyType="done"
                  showSoftInputOnFocus
                  selectTextOnFocus
                  maxLength={9}
                  accessibilityLabel="Transaction amount"
                  style={[
                    styles.amountDigits,
                    !isWide && { fontSize: 42 },
                    {
                      color: theme.text,
                      width: Math.max(44, Math.min(230, ((amountFocused && amountStr === '0' ? '0' : amountStr).length || 1) * (isWide ? 28 : 26) + 12)),
                      maxWidth: '72%',
                      textAlign: 'left',
                      paddingVertical: 0,
                      paddingHorizontal: 2,
                      ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null),
                    },
                  ]}
                />
              </Pressable>

              {/* Balanced Quick-Add Amount Pills */}
              <View style={styles.presetRow}>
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
                    style={({ pressed, hovered }) => [
                      styles.presetPill,
                      {
                        backgroundColor: hovered || pressed ? theme.primarySoft : theme.surfaceAlt,
                        borderColor: hovered || pressed ? `${theme.primary}45` : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.text,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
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
                  style={{ marginTop: 12 }}
                />
              ) : null}
            </Card>

            {/* Category, Sub-category & Payment Dropdowns + Mood */}
            <Card theme={theme} padding={isWide ? 18 : 14}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <OptionDropdown
                  label={t('add.category')}
                  kind="category"
                  value={category}
                  placeholder="Select category"
                  defaultNewType={entryType === 'Investment' ? 'Investment' : 'Expense'}
                  options={visibleCategories.map((c) => ({
                    key: c.category,
                    label: c.category,
                    icon: c.icon,
                    badgeLabel: c.type === 'Investment' ? 'Invest' : 'Debit',
                    badgeTone: c.type === 'Investment' ? 'success' : 'neutral',
                  }))}
                  onSelect={(val) => {
                    setCategory(val);
                    setSubCategory('');
                  }}
                  onCreateCustom={onSaveCategory ? handleCreateCategoryCustom : undefined}
                  theme={theme}
                  style={{ flex: 1.15, minWidth: 0 }}
                />

                <OptionDropdown
                  label={t('add.subCategory')}
                  kind="subcategory"
                  value={subCategory}
                  placeholder={t('common.optional')}
                  allowClear
                  options={subCategoryOptions}
                  onSelect={(val) => setSubCategory(val)}
                  onCreateCustom={onSaveCategory && selectedCatObj ? handleCreateSubCategoryCustom : undefined}
                  theme={theme}
                  style={{ flex: 1, minWidth: 0 }}
                />
              </View>

              <OptionDropdown
                label={t('add.paymentMethod')}
                kind="payment"
                value={paymentMode}
                placeholder="Select payment mode"
                options={modeList.map((m) => ({
                  key: m,
                  label: m,
                }))}
                onSelect={(val) => setPaymentMode(val)}
                onCreateCustom={onSavePaymentMethod ? handleCreatePaymentCustom : undefined}
                theme={theme}
                style={{ marginTop: 12 }}
              />

              {/* Subtle Divider + Spend Mood Row */}
              <View style={[styles.subtleDivider, { backgroundColor: theme.border }]} />

              <View style={styles.cardTitleRow}>
                <Text style={[styles.cardLabel, { color: theme.textMuted }]}>{t('add.spendMood')}</Text>
                <Text style={{ fontSize: 10.5, fontWeight: '600', color: theme.textSubtle }}>{t('common.optional')}</Text>
              </View>
              <View style={styles.moodRow}>
                {[
                  { key: 'Essential', label: t('add.moodEssential'), icon: 'shield-checkmark-outline', color: theme.indigo },
                  { key: 'Joy', label: t('add.moodJoy'), icon: 'sparkles-outline', color: theme.emerald },
                  { key: 'Regret', label: t('add.moodRegret'), icon: 'alert-circle-outline', color: theme.rose },
                ].map(({ key: mood, label: moodLabel, icon, color }) => {
                  const active = moodTag === mood;
                  return (
                    <Pressable
                      key={mood}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setMoodTag((prev) => (prev === mood ? 'None' : mood));
                      }}
                      style={[
                        styles.moodChip,
                        {
                          backgroundColor: active ? `${color}1A` : theme.surfaceAlt,
                          borderColor: active ? color : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Ionicons name={icon} size={13} color={active ? color : theme.textMuted} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? color : theme.textMuted }}>
                        {moodLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          </View>

          {/* RIGHT COLUMN: Where/Why/Split/Date + Quick Parse */}
          <View style={isWide ? { flex: 0.88, gap: gridGap } : { gap: 10 }}>
            <Card theme={theme} padding={isWide ? 18 : 14}>
              <Text style={[styles.cardLabel, { color: theme.textMuted, marginBottom: 10 }]}>{t('add.details')}</Text>

              <View style={{ gap: 10 }}>
                <InputField
                  label={isInvestmentEntry ? t('add.platformLabel') : t('add.merchantLabel')}
                  placeholder={isInvestmentEntry ? 'e.g. Groww, Zerodha...' : t('add.merchantPlaceholder')}
                  icon="storefront-outline"
                  value={merchant}
                  onChangeText={setMerchant}
                  theme={theme}
                />
                <InputField
                  label={t('add.noteLabel')}
                  placeholder={isInvestmentEntry ? 'SIP / Folio note...' : t('add.notePlaceholder')}
                  icon="document-text-outline"
                  value={description}
                  onChangeText={setDescription}
                  theme={theme}
                />

                {!isWide ? (
                  <InputField
                    label={t('add.quickParseLabel')}
                    placeholder={t('add.quickParsePlaceholder')}
                    icon="flash-outline"
                    value={quickText}
                    onChangeText={applyQuickText}
                    theme={theme}
                  />
                ) : (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <InputField
                      label="Date (YYYY-MM-DD)"
                      icon="calendar-outline"
                      value={date}
                      onChangeText={setDate}
                      theme={theme}
                      style={{ flex: 1 }}
                    />
                    <InputField
                      label="My Share Only (Split)"
                      icon="cut-outline"
                      keyboardType="numeric"
                      placeholder="Blank = full amount"
                      value={myShare}
                      onChangeText={setMyShare}
                      theme={theme}
                      style={{ flex: 1 }}
                    />
                  </View>
                )}
              </View>
            </Card>

            {isWide ? (
              <AppButton
                title={saveButtonTitle}
                icon="checkmark-circle"
                variant={isInvestmentEntry ? 'emerald' : 'primary'}
                size="lg"
                loading={saving}
                onPress={handleSave}
                theme={theme}
              />
            ) : null}
          </View>
        </View>
      </ScrollView>

      {/* Pinned Mobile Save Bar with Live Context */}
      {!isWide ? (
        <View
          style={[
            styles.mobileSaveBar,
            {
              paddingHorizontal: padX,
              borderTopColor: theme.border,
              backgroundColor: theme.surface,
            },
          ]}
        >
          <View style={styles.mobileSummaryRow}>
            <Text style={{ fontSize: 11.5, fontWeight: '600', color: theme.textMuted }} numberOfLines={1}>
              {category}
              {subCategory ? ` › ${subCategory}` : ''} • {paymentMode} • {formattedDateChip}
            </Text>
            {myShare ? (
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary }}>
                My share {currencySymbol}{myShare}
              </Text>
            ) : null}
          </View>
          <AppButton
            title={saveButtonTitle}
            icon="checkmark-circle"
            variant={isInvestmentEntry ? 'emerald' : 'primary'}
            size="lg"
            loading={saving}
            onPress={handleSave}
            theme={theme}
          />
        </View>
      ) : null}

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

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  actionRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  quickActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  quickActionText: { fontSize: 12, fontWeight: '700' },
  wideGrid: { flexDirection: 'row', alignItems: 'flex-start' },
  amountHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  clearPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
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
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 7,
    marginTop: 6,
  },
  presetPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  subtleDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  moodRow: { flexDirection: 'row', gap: 8 },
  moodChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  mobileSaveBar: {
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    borderTopWidth: 1,
  },
  mobileSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99 },
  hScroll: { gap: 8, alignItems: 'center' },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  catPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  catPillCompact: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5.5, borderRadius: 99, borderWidth: 1 },
  miniChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  modalOverlay: { flex: 1 },
  modalCard: { borderWidth: 1, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
});
