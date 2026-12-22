import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { isNativeSmsSupported } from '../services/smsAutoReader';
import { ENV_CONFIG } from '../config/env';
import { RADII, useResponsive, webCursor } from '../theme';
import { useWebModalBehavior } from './BottomSheet';
import { formatMoney } from '../utils/format';
import { AlertBanner, AppButton, Badge, Card, InputField } from './ui/AppPrimitives';
import { FinleyLogo } from './ui/FinleyLogo';
import { LanguagePickerView } from './LanguagePickerView';
import { useI18n } from '../i18n/I18nContext';
import { DEFAULT_LANGUAGE, DEFAULT_LANGUAGE_MODE } from '../i18n/languages';

const CURRENCY_OPTIONS = ENV_CONFIG.supportedCurrencies;

const STRATEGY_PRESETS = [
  {
    key: 'balanced',
    title: '50 / 30 / 20 Balanced',
    desc: '50% essentials & bills, 30% dining/lifestyle, 20% SIP & investing',
    weights: {
      'Bills & Utilities': 0.28,
      Health: 0.08,
      'Travel & Fuel': 0.14,
      'Food & Dining': 0.16,
      Shopping: 0.08,
      Entertainment: 0.04,
      Other: 0.02,
      'SIP - Mutual Fund': 0.14,
      'Direct Stocks': 0.06,
      'EMI & Loans': 0,
    },
  },
  {
    key: 'wealth',
    title: '40 / 20 / 40 Wealth Builder',
    desc: '40% essentials, 20% lifestyle, 40% aggressive investments',
    weights: {
      'Bills & Utilities': 0.24,
      Health: 0.06,
      'Travel & Fuel': 0.10,
      'Food & Dining': 0.10,
      Shopping: 0.06,
      Entertainment: 0.02,
      Other: 0.02,
      'SIP - Mutual Fund': 0.26,
      'Direct Stocks': 0.14,
      'EMI & Loans': 0,
    },
  },
  {
    key: 'zero',
    title: 'Keep Budgets at Zero',
    desc: 'Only set Monthly Income now; add custom category caps later',
    weights: {},
  },
];

const CUSTOM_ICONS = ['📌', '🏠', '🍔', '🚗', '🛍️', '🎓', '✈️', '📈'];

export function OnboardingModal({
  visible,
  theme,
  data,
  onComplete,
  onSkip,
  onEnableAutoSms,
}) {
  const { isWide } = useResponsive();
  const { language: ctxLang, languageMode: ctxLangMode, setLanguagePreference, t } = useI18n();
  const categories = data?.categories || [];
  const paymentMethods = data?.paymentMethods || [];
  const currencyPresets = data?.currencyPresets || {};

  const [step, setStep] = useState(0);
  const [selectedLang, setSelectedLang] = useState(ctxLang || DEFAULT_LANGUAGE);
  const [selectedLangMode, setSelectedLangMode] = useState(ctxLangMode || DEFAULT_LANGUAGE_MODE);
  const [currency, setCurrency] = useState(data?.settings?.Currency || ENV_CONFIG.defaultCurrency);
  const [salaryStr, setSalaryStr] = useState('');
  const [warnThreshold, setWarnThreshold] = useState(ENV_CONFIG.defaultWarnThreshold);
  const [strategy, setStrategy] = useState('balanced');
  const [budgetMap, setBudgetMap] = useState({});
  const [customCategories, setCustomCategories] = useState([]);
  const [customCatName, setCustomCatName] = useState('');
  const [customCatBudget, setCustomCatBudget] = useState('');
  const [customCatType, setCustomCatType] = useState('Expense');
  const [customCatIcon, setCustomCatIcon] = useState('📌');
  const [customPm, setCustomPm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const allCategories = useMemo(
    () => [...categories, ...customCategories],
    [categories, customCategories]
  );

  const curMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) || CURRENCY_OPTIONS[0];
  const numericSalary = Math.max(0, Number(salaryStr || 0));

  useEffect(() => {
    if (!visible) return;
    setStep(0);
    setSelectedLang(data?.settings?.PreferredLanguage || ctxLang || DEFAULT_LANGUAGE);
    setSelectedLangMode(data?.settings?.LanguageMode || ctxLangMode || DEFAULT_LANGUAGE_MODE);
    setError('');
    setCustomCategories([]);
    setCustomCatName('');
    setCustomCatBudget('');
    setCustomCatType('Expense');
    setCustomCatIcon('📌');
    setCurrency(data?.settings?.Currency || ENV_CONFIG.defaultCurrency);
    const existingSal = Number(data?.settings?.MonthlySalary || 0);
    setSalaryStr(existingSal > 0 ? String(existingSal) : '');
    setWarnThreshold(String(data?.settings?.WarnThreshold || ENV_CONFIG.defaultWarnThreshold));
  }, [visible, data?.settings]);

  // Recompute category budget allocation preview whenever salary or strategy changes
  useEffect(() => {
    const strat = STRATEGY_PRESETS.find((s) => s.key === strategy) || STRATEGY_PRESETS[0];
    setBudgetMap((prev) => {
      const next = {};
      for (const cat of categories) {
        if (strategy === 'zero' || numericSalary <= 0) {
          next[cat.id] = '0';
        } else {
          const w = strat.weights[cat.category] ?? 0;
          next[cat.id] = w > 0 ? String(Math.round((numericSalary * w) / 100) * 100) : '0';
        }
      }
      for (const custom of customCategories) {
        next[custom.id] = prev[custom.id] ?? String(custom.monthlyBudget || 0);
      }
      return next;
    });
  }, [strategy, numericSalary, categories, customCategories]);

  const previewStats = useMemo(() => {
    let expenseBudget = 0;
    let investBudget = 0;
    for (const cat of allCategories) {
      const val = Math.max(0, Number(budgetMap[cat.id] || 0));
      if (cat.type === 'Investment') investBudget += val;
      else expenseBudget += val;
    }
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysRemaining = Math.max(1, daysInMonth - now.getDate() + 1);
    const variableExpenseBudget = allCategories
      .filter((c) => c.type === 'Expense' && !c.isFixed)
      .reduce((s, c) => s + Math.max(0, Number(budgetMap[c.id] || 0)), 0);
    const dailySafe =
      numericSalary <= 0
        ? 0
        : Math.round((variableExpenseBudget > 0 ? variableExpenseBudget : expenseBudget || numericSalary) / daysRemaining);
    return { expenseBudget, investBudget, dailySafe };
  }, [allCategories, budgetMap, numericSalary]);

  const previewSettings = {
    Currency: currency,
    Locale: currencyPresets[currency]?.locale || (currency === 'INR' ? 'en-IN' : 'en-US'),
  };

  function handleNextFromStep1() {
    if (!currency) {
      setError('Select your preferred currency.');
      return;
    }
    if (!(numericSalary > 0)) {
      setError('Enter your monthly income above 0 to complete setup.');
      return;
    }
    const wt = Number(warnThreshold);
    if (!Number.isFinite(wt) || wt <= 0 || wt > 1) {
      setError('Warning threshold must be between 0.1 and 1.0.');
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setError('');
    setStep(2);
  }

  function handleAddCustomCategory() {
    const trimmed = customCatName.trim();
    if (!trimmed) {
      setError('Enter a name for your custom budget category.');
      return;
    }
    if (allCategories.some((c) => c.category.toLowerCase() === trimmed.toLowerCase())) {
      setError(`"${trimmed}" is already in your budget list.`);
      return;
    }
    const numBudget = Math.max(0, Number(customCatBudget || 0));
    const tempId = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    Haptics.selectionAsync().catch(() => {});
    setError('');
    setCustomCategories((prev) => [
      ...prev,
      {
        id: tempId,
        isCustomNew: true,
        category: trimmed,
        type: customCatType,
        icon: customCatIcon,
        isFixed: false,
        monthlyBudget: numBudget,
        subcategories: [],
      },
    ]);
    setBudgetMap((prev) => ({ ...prev, [tempId]: String(numBudget) }));
    setCustomCatName('');
    setCustomCatBudget('');
  }

  async function handleFinish() {
    if (!(numericSalary > 0)) {
      setStep(1);
      setError('Monthly income is required to finish Quick Setup.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const preset = currencyPresets[currency] || {};
      const existingUpdates = categories
        .map((cat) => ({
          cat,
          budget: Math.max(0, Number(budgetMap[cat.id] || 0)),
        }))
        .filter(({ cat, budget }) => Number(cat.monthlyBudget || 0) !== budget)
        .map(({ cat, budget }) => ({
          ...cat,
          monthlyBudget: budget,
        }));

      const newCustomPayloads = customCategories.map((c) => ({
        category: c.category,
        type: c.type,
        icon: c.icon,
        isFixed: false,
        monthlyBudget: Math.max(0, Number(budgetMap[c.id] || 0)),
        subcategories: [],
      }));

      await onComplete({
        settingsPatch: {
          MonthlySalary: String(numericSalary),
          WarnThreshold: warnThreshold,
          Currency: currency,
          Locale: preset.locale || ENV_CONFIG.defaultLocale,
          Timezone: preset.timezone || ENV_CONFIG.defaultTimezone,
          Country: preset.country || ENV_CONFIG.defaultCountry,
          PreferredLanguage: selectedLang,
          LanguageMode: selectedLangMode,
          LanguageOnboardingDone: true,
          QuickSetupDone: true,
        },
        categoryUpdates: [...existingUpdates, ...newCustomPayloads],
        newPaymentMethod: customPm.trim() ? { name: customPm.trim() } : null,
      });
    } catch (err) {
      setError(err?.message || 'Could not save setup preferences.');
    } finally {
      setSaving(false);
    }
  }

  useWebModalBehavior(Boolean(visible), onSkip);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onSkip}>
      <View
        style={[
          styles.overlay,
          {
            backgroundColor: theme.overlay,
            justifyContent: isWide ? 'center' : 'flex-end',
            padding: isWide ? 24 : 0,
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onSkip} />
        <Pressable
          onPress={(e) => e?.stopPropagation?.()}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: isWide ? RADII.xl : 0,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxWidth: 640,
              width: '100%',
              maxHeight: '92%',
              alignSelf: 'center',
            },
            theme.shadowStrong,
          ]}
        >
          {!isWide ? (
            <View style={{ alignItems: 'center', marginBottom: 8 }}>
              <View style={{ width: 40, height: 5, borderRadius: 99, backgroundColor: theme.border }} />
            </View>
          ) : null}
          {/* Header + Step Progress */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <FinleyLogo size={26} />
                <Badge label={`STEP ${step + 1} OF 4 • QUICK SETUP`} tone="primary" theme={theme} />
              </View>
              <Text style={[styles.title, { color: theme.text }]}>
                {step === 0
                  ? t('language.heading')
                  : step === 1
                    ? 'Set your income & currency'
                    : step === 2
                      ? 'Personalize your monthly budgets'
                      : 'Payment channels & capture'}
              </Text>
              <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>
                {step === 0
                  ? t('language.description')
                  : step === 1
                    ? 'So Finley calculates Safe-to-Spend accurately from your real cashflow.'
                    : step === 2
                      ? 'Auto-allocated to your categories—adjust any limit directly.'
                      : 'Confirm how you pay and optionally enable automatic capture.'}
              </Text>
            </View>
            <Pressable onPress={onSkip} hitSlop={10} style={webCursor}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textMuted }}>Skip</Text>
            </Pressable>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceAlt }]}>
            <View style={[styles.progressFill, { width: `${((step + 1) / 4) * 100}%`, backgroundColor: theme.primary }]} />
          </View>

          {error ? (
            <AlertBanner text={error} tone="error" onDismiss={() => setError('')} theme={theme} style={{ marginTop: 10 }} />
          ) : null}

          <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
            {step === 0 ? (
              <LanguagePickerView
                theme={theme}
                selectedCode={selectedLang}
                selectedMode={selectedLangMode}
                onSelect={(code, mode) => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedLang(code);
                  setSelectedLangMode(mode);
                  setLanguagePreference(code, mode);
                }}
                maxListHeight={isWide ? 280 : 250}
              />
            ) : step === 1 ? (
              <View style={{ gap: 14 }}>
                <View>
                  <Text style={[styles.label, { color: theme.textMuted }]}>Preferred Currency</Text>
                  <View style={styles.chipRow}>
                    {CURRENCY_OPTIONS.map((opt) => {
                      const active = currency === opt.code;
                      return (
                        <Pressable
                          key={opt.code}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setCurrency(opt.code);
                          }}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.primary : theme.surfaceAlt,
                              borderColor: active ? theme.primary : theme.border,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <InputField
                    label="Monthly Income / Take-Home Budget"
                    icon="wallet-outline"
                    keyboardType="numeric"
                    placeholder={currency === 'INR' ? 'e.g. 50000' : 'e.g. 5000'}
                    value={salaryStr}
                    onChangeText={(val) => {
                      setSalaryStr(val.replace(/[^0-9.]/g, ''));
                      if (error) setError('');
                    }}
                    theme={theme}
                  />
                  <View style={[styles.chipRow, { marginTop: 8 }]}>
                    {curMeta.presets.map((amt) => (
                      <Pressable
                        key={amt}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSalaryStr(String(amt));
                          setError('');
                        }}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: Number(salaryStr) === amt ? theme.emeraldSoft : theme.surfaceAlt,
                            borderColor: Number(salaryStr) === amt ? theme.emerald : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: Number(salaryStr) === amt ? theme.emerald : theme.textMuted,
                          }}
                        >
                          {formatMoney(amt, previewSettings, false)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <View>
                  <Text style={[styles.label, { color: theme.textMuted }]}>Budget Alert Warning Threshold</Text>
                  <View style={styles.chipRow}>
                    {[
                      { v: '0.75', label: '75% (Early Alert)' },
                      { v: '0.8', label: '80% (Balanced)' },
                      { v: '0.9', label: '90% (Relaxed)' },
                    ].map((opt) => {
                      const active = warnThreshold === opt.v;
                      return (
                        <Pressable
                          key={opt.v}
                          onPress={() => setWarnThreshold(opt.v)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? theme.indigoSoft : theme.surfaceAlt,
                              borderColor: active ? theme.indigo : theme.border,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: active ? theme.indigo : theme.textMuted }}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            ) : step === 2 ? (
              <View style={{ gap: 12 }}>
                {STRATEGY_PRESETS.map((s) => {
                  const active = strategy === s.key;
                  return (
                    <Pressable
                      key={s.key}
                      onPress={() => setStrategy(s.key)}
                      style={[
                        styles.strategyCard,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                          borderColor: active ? theme.primary : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: active ? theme.primary : theme.text }}>
                          {s.title}
                        </Text>
                        {active ? <Ionicons name="checkmark-circle" size={18} color={theme.primary} /> : null}
                      </View>
                      <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 3 }}>{s.desc}</Text>
                    </Pressable>
                  );
                })}

                <Card theme={theme} padding={12} elevated={false} style={{ backgroundColor: theme.surfaceAlt }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                      Expense Budget:{' '}
                      <Text style={{ color: theme.rose, fontWeight: '900' }}>
                        {formatMoney(previewStats.expenseBudget, previewSettings, false)}
                      </Text>
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                      Invest Goal:{' '}
                      <Text style={{ color: theme.emerald, fontWeight: '900' }}>
                        {formatMoney(previewStats.investBudget, previewSettings, false)}
                      </Text>
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                      Daily Safe:{' '}
                      <Text style={{ color: theme.primary, fontWeight: '900' }}>
                        {formatMoney(previewStats.dailySafe, previewSettings, false)}/d
                      </Text>
                    </Text>
                  </View>
                </Card>

                <Card theme={theme} padding={12} elevated={false} style={{ backgroundColor: theme.surfaceAlt }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, marginBottom: 8 }}>
                    + Add Custom Monthly Budget
                  </Text>
                  <View style={[styles.chipRow, { marginBottom: 8 }]}>
                    {['Expense', 'Investment'].map((t) => {
                      const active = customCatType === t;
                      return (
                        <Pressable
                          key={t}
                          onPress={() => setCustomCatType(t)}
                          style={[
                            styles.miniTypeChip,
                            {
                              backgroundColor: active ? theme.primarySoft : theme.surface,
                              borderColor: active ? theme.primary : theme.border,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: active ? theme.primary : theme.textMuted }}>
                            {t}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {CUSTOM_ICONS.map((ic) => {
                      const active = customCatIcon === ic;
                      return (
                        <Pressable
                          key={ic}
                          onPress={() => setCustomCatIcon(ic)}
                          style={[
                            styles.miniIconChip,
                            {
                              backgroundColor: active ? theme.emeraldSoft : theme.surface,
                              borderColor: active ? theme.emerald : theme.border,
                            },
                            webCursor,
                          ]}
                        >
                          <Text style={{ fontSize: 12 }}>{ic}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.customAddRow}>
                    <TextInput
                      placeholder="Custom category name"
                      placeholderTextColor={theme.textSubtle}
                      value={customCatName}
                      onChangeText={setCustomCatName}
                      style={[
                        styles.customNameInput,
                        { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                      ]}
                    />
                    <TextInput
                      keyboardType="numeric"
                      placeholder="Limit"
                      placeholderTextColor={theme.textSubtle}
                      value={customCatBudget}
                      onChangeText={(v) => setCustomCatBudget(v.replace(/[^0-9]/g, ''))}
                      style={[
                        styles.budgetInput,
                        { width: 84, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                      ]}
                    />
                    <AppButton
                      title="Add"
                      size="sm"
                      icon="add"
                      onPress={handleAddCustomCategory}
                      theme={theme}
                    />
                  </View>
                </Card>

                <Text style={[styles.label, { color: theme.textMuted, marginTop: 4 }]}>Fine-tune Category Limits</Text>
                <View style={{ gap: 8 }}>
                  {allCategories.map((cat) => (
                    <View
                      key={cat.id}
                      style={[
                        styles.catBudgetRow,
                        { backgroundColor: theme.surfaceAlt, borderColor: cat.isCustomNew ? `${theme.primary}55` : theme.border },
                      ]}
                    >
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                          {cat.icon} {cat.category}
                        </Text>
                        {cat.isCustomNew ? (
                          <Pressable
                            onPress={() =>
                              setCustomCategories((prev) => prev.filter((item) => item.id !== cat.id))
                            }
                            hitSlop={8}
                            style={webCursor}
                          >
                            <Ionicons name="close-circle" size={16} color={theme.textSubtle} />
                          </Pressable>
                        ) : null}
                      </View>
                      <TextInput
                        keyboardType="numeric"
                        value={budgetMap[cat.id] ?? '0'}
                        onChangeText={(v) =>
                          setBudgetMap((prev) => ({ ...prev, [cat.id]: v.replace(/[^0-9]/g, '') }))
                        }
                        style={[
                          styles.budgetInput,
                          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
                        ]}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              <View style={{ gap: 14 }}>
                <View>
                  <Text style={[styles.label, { color: theme.textMuted }]}>Active Payment Channels</Text>
                  <View style={styles.chipRow}>
                    {paymentMethods.map((pm) => (
                      <Badge key={pm.id} label={pm.name} tone="indigo" theme={theme} />
                    ))}
                  </View>
                </View>

                <InputField
                  label="Add Custom Payment Method (Optional)"
                  icon="card-outline"
                  placeholder="e.g. GPay, HDFC Credit Card, Sodexo"
                  value={customPm}
                  onChangeText={setCustomPm}
                  theme={theme}
                />

                {isNativeSmsSupported() && onEnableAutoSms ? (
                  <Card theme={theme} padding={14} elevated={false} style={{ backgroundColor: theme.emeraldSoft, borderColor: `${theme.emerald}40` }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                      Automatic Bank / UPI SMS Tracking
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 4, lineHeight: 17 }}>
                      Enable Android SMS reading so debit alerts log automatically with merchant, category &amp; time.
                    </Text>
                    <AppButton
                      title="Allow Auto SMS Now"
                      size="sm"
                      variant="emerald"
                      onPress={onEnableAutoSms}
                      theme={theme}
                      style={{ marginTop: 10, alignSelf: 'flex-start' }}
                    />
                  </Card>
                ) : null}
              </View>
            )}
          </ScrollView>

          <View style={styles.footerBtns}>
            {step > 0 ? (
              <AppButton
                title="Back"
                variant="secondary"
                onPress={() => setStep((s) => s - 1)}
                theme={theme}
                style={{ flex: 1 }}
              />
            ) : null}
            {step === 0 ? (
              <AppButton
                title={t('common.continue')}
                icon="arrow-forward"
                onPress={() => {
                  setLanguagePreference(selectedLang, selectedLangMode);
                  setStep(1);
                }}
                theme={theme}
                style={{ flex: 2 }}
              />
            ) : step === 1 ? (
              <AppButton
                title="Next: Budget Split"
                icon="arrow-forward"
                onPress={handleNextFromStep1}
                theme={theme}
                style={{ flex: 2 }}
              />
            ) : step === 2 ? (
              <AppButton
                title="Next: Channels"
                icon="arrow-forward"
                onPress={() => setStep(3)}
                theme={theme}
                style={{ flex: 2 }}
              />
            ) : (
              <AppButton
                title="Save & Launch Dashboard"
                icon="checkmark-circle"
                variant="emerald"
                loading={saving}
                onPress={handleFinish}
                theme={theme}
                style={{ flex: 2 }}
              />
            )}
          </View>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  sheet: { borderWidth: 1, padding: 22, paddingBottom: 24 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  progressTrack: { height: 5, borderRadius: 99, overflow: 'hidden', marginTop: 12 },
  progressFill: { height: 5, borderRadius: 99 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
  strategyCard: { padding: 13, borderRadius: RADII.md, borderWidth: 1.5 },
  catBudgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10,
  },
  budgetInput: {
    width: 100,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    textAlign: 'right',
    fontWeight: '800',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  miniTypeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  miniIconChip: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  customAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customNameInput: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  footerBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
