import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { CategoryBadge } from '../components/CategoryBadge';
import { generateUuid, todayIsoDate } from '../utils/format';
import { parseQuickEntry } from '../utils/nlParser';
import { parseBankSmsClient } from '../utils/smsParser';

const MODES = ['UPI', 'Card', 'Cash', 'NetBanking'];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'BACK'];

export function AddScreen({ theme, categories, settings, onSubmit }) {
  const [entryType, setEntryType] = useState('All');
  const [amountStr, setAmountStr] = useState('0');
  const [category, setCategory] = useState(categories[0]?.category || 'Food & Dining');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [moodTag, setMoodTag] = useState('None');
  const [description, setDescription] = useState('');
  const [myShare, setMyShare] = useState('');
  const [date, setDate] = useState(todayIsoDate());
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [quickText, setQuickText] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  const currencySymbol =
    settings?.Currency === 'USD' ? '$' : settings?.Currency === 'EUR' ? '€' : settings?.Currency === 'GBP' ? '£' : '₹';

  const visibleCategories = useMemo(
    () => (entryType === 'All' ? categories : categories.filter((c) => c.type === entryType)),
    [categories, entryType]
  );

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
        category,
        amount: num,
        myShareAmount: myShare ? Number(myShare) : num,
        paymentMode,
        moodTag,
        description,
      });
      setAmountStr('0');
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
      <View style={styles.amountHero}>
        <Text style={[styles.amountLabel, { color: theme.textMuted }]}>
          {category} • {paymentMode}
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

      {/* Horizontal Category Carousel */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
        {visibleCategories.map((c) => {
          const active = c.category === category;
          return (
            <Pressable
              key={c.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setCategory(c.category);
              }}
              style={[
                styles.catPill,
                {
                  backgroundColor: active ? theme.primary : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <CategoryBadge name={c.category} size={26} iconSize={13} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#fff' : theme.text }}>
                {c.category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Payment Mode + Mood Row */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.metaScroll}>
        {MODES.map((m) => {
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
                    <Text style={{ fontSize: 12, color: theme.text, fontWeight: '700' }}>
                      ✓ {item.transaction.type}: {currencySymbol}{item.transaction.amount} • {item.transaction.category} ({item.transaction.paymentMode})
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  segWrap: { flexDirection: 'row', padding: 3, borderRadius: 12, borderWidth: 1 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  segText: { fontSize: 11, fontWeight: '700' },
  detailPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99 },
  amountHero: { alignItems: 'center', justifyContent: 'center', paddingVertical: 18 },
  amountLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  currency: { fontSize: 30, fontWeight: '800', marginRight: 6 },
  amountDigits: { fontSize: 48, fontWeight: '900', fontVariant: ['tabular-nums'] },
  catScroll: { gap: 8, paddingBottom: 10, alignItems: 'center' },
  catPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  metaScroll: { gap: 7, paddingBottom: 12, alignItems: 'center' },
  miniChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  keypadGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 'auto', marginBottom: 12 },
  keyBtn: { width: '31.8%', height: 52, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 22, fontWeight: '700' },
  saveBtn: { flexDirection: 'row', gap: 8, paddingVertical: 15, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 10 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginTop: 8, marginBottom: 5 },
  input: { padding: 12, borderRadius: 12, borderWidth: 1 },
  doneBtn: { marginTop: 16, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
});
