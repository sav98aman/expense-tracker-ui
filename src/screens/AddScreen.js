import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { CategoryBadge } from '../components/CategoryBadge';
import { generateUuid, todayIsoDate } from '../utils/format';
import { parseQuickEntry } from '../utils/nlParser';
import { formatTime12h, parseBankSmsClient } from '../utils/smsParser';

const FALLBACK_MODES = ['UPI', 'Card', 'Cash', 'NetBanking'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'];

export function AddScreen({
  theme,
  categories,
  paymentMethods = [],
  settings,
  onSubmit,
  onSaveCategory,
  onSavePaymentMethod,
  onReadClipboard,
}) {
  const [entryType, setEntryType] = useState('All');
  const [amountStr, setAmountStr] = useState('0');
  const [category, setCategory] = useState(categories[0]?.category || 'Food & Dining');
  const [subCategory, setSubCategory] = useState('');
  const [paymentMode, setPaymentMode] = useState(paymentMethods[0]?.name || 'UPI');
  const [moodTag, setMoodTag] = useState('None');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [myShare, setMyShare] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [quickText, setQuickText] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  // Custom Category / Sub-category / Payment Type modal state
  const [customModal, setCustomModal] = useState(''); // 'category' | 'subcategory' | 'payment' | ''
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('Expense');
  const [newCatSubs, setNewCatSubs] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newPmName, setNewPmName] = useState('');

  const currencySymbol =
    settings?.Currency === 'USD' ? '$' : settings?.Currency === 'EUR' ? '€' : settings?.Currency === 'GBP' ? '£' : '₹';

  const visibleCategories = useMemo(
    () => (entryType === 'All' ? categories : categories.filter((c) => c.type === entryType)),
    [categories, entryType]
  );

  const selectedCatObj = useMemo(
    () => categories.find((c) => c.category === category) || visibleCategories[0] || null,
    [categories, visibleCategories, category]
  );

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
      setToast('Tap an amount above 0');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setSaving(true);
    setToast('');
    try {
      await onSubmit({
        id: generateUuid(),
        date,
        txTime: formatTime12h(),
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
      setToast('Saved');
      setTimeout(() => setToast(''), 2500);
    } catch (err) {
      setToast(err.message || 'Save failed');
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
      setToast(err.message || 'Could not create category');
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
      setToast(err.message || 'Could not add sub-category');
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
      setToast(err.message || 'Could not add payment type');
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
      setToast(`${valid.length} SMS ${valid.length === 1 ? 'entry' : 'entries'} auto-logged!`);
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(err.message || 'SMS import failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Top Filter & Smart Details Trigger */}
      <View style={styles.topRow}>
        <View style={[styles.segWrap, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          {['All', 'Expense', 'Investment'].map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setEntryType(t);
              }}
              style={[styles.segBtn, entryType === t && { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.segText, { color: entryType === t ? theme.text : theme.textMuted }]}>{t}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Pressable
            onPress={() => setSmsOpen(true)}
            style={[styles.detailPill, { backgroundColor: theme.emeraldSoft }]}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={14} color={theme.emerald} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.emerald }}>Auto SMS</Text>
          </Pressable>
          <Pressable
            onPress={() => setDetailsOpen(true)}
            style={[styles.detailPill, { backgroundColor: theme.indigoSoft }]}
          >
            <Ionicons name="sparkles-outline" size={14} color={theme.indigo} />
            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.indigo }}>Note</Text>
          </Pressable>
        </View>
      </View>

      {/* Big Hero Amount Display */}
      <View style={[styles.amountHero, { paddingVertical: 10 }]}>
        <Text style={[styles.amountLabel, { color: theme.textMuted }]}>
          {category}
          {subCategory ? ` › ${subCategory}` : ''} • {paymentMode}
          {moodTag !== 'None' ? ` • ${moodTag}` : ''}
        </Text>
        <View style={styles.amountRow}>
          <Text style={[styles.currency, { color: theme.emerald }]}>{currencySymbol}</Text>
          <Text style={[styles.amountDigits, { color: theme.text }]}>{amountStr}</Text>
        </View>
        {toast ? (
          <Text
            style={{
              fontSize: 12,
              fontWeight: '800',
              color: toast === 'Saved' || toast.includes('auto-logged') ? theme.emerald : theme.rose,
              marginTop: 4,
            }}
          >
            {toast === 'Saved' ? '✓ Entry saved!' : toast}
          </Text>
        ) : null}
      </View>

      {/* Horizontal Category Carousel + Add Custom Category */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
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
              style={[
                styles.catPill,
                {
                  backgroundColor: active ? theme.primary : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <CategoryBadge name={c.category} icon={c.icon} size={24} iconSize={12} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#fff' : theme.text }}>
                {c.category}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setCustomModal('category')}
          style={[styles.catPill, { backgroundColor: theme.emeraldSoft, borderColor: theme.emerald }]}
        >
          <Ionicons name="add-circle-outline" size={16} color={theme.emerald} />
          <Text style={{ fontSize: 12, fontWeight: '800', color: theme.emerald }}>New Category</Text>
        </Pressable>
      </ScrollView>

      {/* Sub-Categories for selected Category */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subScroll}>
        {subCategories.map((sc) => {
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
                  backgroundColor: active ? theme.emerald : theme.surfaceAlt,
                  borderColor: active ? theme.emerald : theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#fff' : theme.textMuted }}>{sc}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setCustomModal('subcategory')}
          style={[styles.miniChip, { backgroundColor: theme.surface, borderColor: theme.primary, borderStyle: 'dashed' }]}
        >
          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>+ Sub-category</Text>
        </Pressable>
      </ScrollView>

      {/* Custom Payment Type + Mood Row */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metaScroll}>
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
                  backgroundColor: active ? theme.indigoSoft : theme.surface,
                  borderColor: active ? theme.indigo : theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: active ? theme.indigo : theme.textMuted }}>{m}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setCustomModal('payment')}
          style={[styles.miniChip, { backgroundColor: theme.indigoSoft, borderColor: theme.indigo }]}
        >
          <Text style={{ fontSize: 11, fontWeight: '800', color: theme.indigo }}>+ Payment</Text>
        </Pressable>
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
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: active ? color : theme.textMuted }}>{mood}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Direct Where (Merchant) & Why (Description) Row */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <TextInput
          style={[
            styles.descInput,
            { flex: 0.9, marginBottom: 0, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
          ]}
          placeholder="Where (Swiggy, Shell...)"
          placeholderTextColor={theme.textSubtle}
          value={merchant}
          onChangeText={setMerchant}
        />
        <TextInput
          style={[
            styles.descInput,
            { flex: 1.2, marginBottom: 0, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
          ]}
          placeholder="Why / Description..."
          placeholderTextColor={theme.textSubtle}
          value={description}
          onChangeText={setDescription}
        />
      </View>

      {/* Tactile Numeric Keypad */}
      <View style={styles.keypadGrid}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            onPress={() => onKeyPress(k)}
            style={({ pressed }) => [
              styles.keyBtn,
              { backgroundColor: pressed ? theme.surfaceAlt : theme.surface, borderColor: theme.border },
            ]}
          >
            {k === 'BACK' ? (
              <Ionicons name="backspace-outline" size={22} color={theme.text} />
            ) : (
              <Text style={[styles.keyText, { color: theme.text }]}>{k}</Text>
            )}
          </Pressable>
        ))}
      </View>

      <Pressable
        style={[styles.saveBtn, { backgroundColor: theme.emerald }, theme.shadow]}
        onPress={handleSave}
        disabled={saving}
      >
        <Ionicons name="checkmark-circle" size={20} color="#fff" />
        <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Entry'}</Text>
      </Pressable>

      {/* Optional Details / Smart Parse Modal */}
      <Modal visible={detailsOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Smart Parse, Split &amp; Note</Text>
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Quick Type (auto-fills amount &amp; category)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              placeholder='e.g. "240 coffee upi"'
              placeholderTextColor={theme.textSubtle}
              value={quickText}
              onChangeText={applyQuickText}
            />
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>My Share Only (for split bills)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              keyboardType="numeric"
              placeholder="Leave blank if full amount is yours"
              placeholderTextColor={theme.textSubtle}
              value={myShare}
              onChangeText={setMyShare}
            />
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Date (yyyy-mm-dd)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              value={date}
              onChangeText={setDate}
            />
            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Description</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
              placeholder="Optional note"
              placeholderTextColor={theme.textSubtle}
              value={description}
              onChangeText={setDescription}
            />
            <Pressable style={[styles.doneBtn, { backgroundColor: theme.emerald }]} onPress={() => setDetailsOpen(false)}>
              <Text style={styles.saveBtnText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {/* Auto SMS Reader Modal */}
      <Modal visible={smsOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, maxHeight: '85%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[styles.modalTitle, { color: theme.text, marginBottom: 0 }]}>Auto-Read Bank / UPI SMS</Text>
              {onReadClipboard ? (
                <Pressable
                  onPress={async () => {
                    const clip = await onReadClipboard();
                    if (clip) setSmsText((prev) => (prev ? `${prev}\n\n${clip}` : clip));
                  }}
                  style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: theme.emeraldSoft }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.emerald }}>Paste Clipboard</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={{ fontSize: 12, color: theme.textMuted, marginBottom: 8 }}>
              Paste one or more bank SMS alerts (separate multiple with a blank line). OTPs &amp; credits are skipped automatically.
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text, minHeight: 84, textAlignVertical: 'top' },
              ]}
              multiline
              placeholder="Paste bank or UPI debit SMS here..."
              placeholderTextColor={theme.textSubtle}
              value={smsText}
              onChangeText={setSmsText}
            />
            <ScrollView style={{ maxHeight: 170, marginTop: 8 }}>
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
                      ✓ {currencySymbol}{item.transaction.amount} • Where: {item.transaction.merchant}
                      {'\n'}Why: {item.transaction.category}
                      {item.transaction.subCategory ? ` › ${item.transaction.subCategory}` : ''} • {item.transaction.txTime || item.transaction.date} ({item.transaction.paymentMode})
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Pressable
                style={[styles.doneBtn, { flex: 1, marginTop: 0, backgroundColor: theme.surfaceAlt }]}
                onPress={() => setSmsOpen(false)}
              >
                <Text style={{ color: theme.textMuted, fontWeight: '800' }}>Close</Text>
              </Pressable>
              <Pressable
                style={[styles.doneBtn, { flex: 2, marginTop: 0, backgroundColor: theme.primary }]}
                onPress={handleSaveParsedSms}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? 'Logging...' : `Auto-Log (${parsedSmsList.filter((x) => !x.ignored).length})`}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Custom Category / Sub-Category / Payment Type Modal */}
      <Modal visible={Boolean(customModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {customModal === 'category'
                ? 'New Custom Category'
                : customModal === 'subcategory'
                  ? `Add Sub-Category (${category})`
                  : 'New Payment Type'}
            </Text>

            {customModal === 'category' ? (
              <>
                <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Category Name</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                  placeholder="e.g. Pets, Education, Freelance"
                  placeholderTextColor={theme.textSubtle}
                  value={newCatName}
                  onChangeText={setNewCatName}
                />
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
                          { backgroundColor: active ? theme.primary : theme.surfaceAlt, borderColor: active ? theme.primary : theme.border },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#fff' : theme.textMuted }}>{tp}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Sub-categories (optional, comma separated)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                  placeholder="e.g. Vet, Grooming, Food"
                  placeholderTextColor={theme.textSubtle}
                  value={newCatSubs}
                  onChangeText={setNewCatSubs}
                />
              </>
            ) : customModal === 'subcategory' ? (
              <>
                <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Sub-category Name</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                  placeholder="e.g. Tea, Fine Dining, Parking"
                  placeholderTextColor={theme.textSubtle}
                  value={newSubName}
                  onChangeText={setNewSubName}
                />
              </>
            ) : (
              <>
                <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Payment Type Name</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                  placeholder="e.g. HDFC Credit Card, GPay, Sodexo"
                  placeholderTextColor={theme.textSubtle}
                  value={newPmName}
                  onChangeText={setNewPmName}
                />
              </>
            )}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <Pressable
                style={[styles.doneBtn, { flex: 1, marginTop: 0, backgroundColor: theme.surfaceAlt }]}
                onPress={() => setCustomModal('')}
              >
                <Text style={{ color: theme.textMuted, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.doneBtn, { flex: 2, marginTop: 0, backgroundColor: theme.emerald }]}
                onPress={
                  customModal === 'category'
                    ? handleCreateCategory
                    : customModal === 'subcategory'
                      ? handleCreateSubCategory
                      : handleCreatePaymentMethod
                }
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save to Account'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  segWrap: { flexDirection: 'row', padding: 3, borderRadius: 12, borderWidth: 1 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  segText: { fontSize: 11, fontWeight: '700' },
  detailPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99 },
  amountHero: { alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  amountLabel: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  currency: { fontSize: 28, fontWeight: '800', marginRight: 6 },
  amountDigits: { fontSize: 42, fontWeight: '900', fontVariant: ['tabular-nums'] },
  catScroll: { gap: 8, paddingBottom: 8, alignItems: 'center', flexShrink: 0 },
  catPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  subScroll: { gap: 6, paddingBottom: 8, alignItems: 'center', flexShrink: 0 },
  metaScroll: { gap: 7, paddingBottom: 8, alignItems: 'center', flexShrink: 0 },
  miniChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  descInput: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, fontSize: 13, marginBottom: 8 },
  keypadGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7, marginTop: 'auto', marginBottom: 10 },
  keyBtn: { width: '31.8%', height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 21, fontWeight: '700' },
  saveBtn: { flexDirection: 'row', gap: 8, paddingVertical: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 10 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginTop: 8, marginBottom: 5 },
  input: { padding: 12, borderRadius: 12, borderWidth: 1 },
  doneBtn: { marginTop: 16, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
});
