import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { RADII, webCursor } from '../theme';
import { BottomSheet } from './BottomSheet';
import { CategoryBadge } from './CategoryBadge';
import { AppButton, Badge, InputField } from './ui/AppPrimitives';

/**
 * Searchable dropdown selector with inline custom creation for Categories,
 * Sub-categories, and Payment Methods across all forms.
 */
export function OptionDropdown({
  label,
  value,
  placeholder = 'Select option',
  options = [], // [{ key, label, icon?, meta?, badgeLabel?, badgeTone? }]
  onSelect,
  onCreateCustom,
  kind = 'generic', // 'category' | 'subcategory' | 'payment' | 'generic'
  defaultNewType = 'Expense',
  allowClear = false,
  inline = false,
  theme,
  style,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Custom creation state
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState(defaultNewType);
  const [customSubs, setCustomSubs] = useState('');

  const selectedOption = useMemo(
    () => options.find((o) => o.key === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        String(o.label || '').toLowerCase().includes(q) ||
        String(o.meta || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Boolean(q && options.some((o) => String(o.label || '').trim().toLowerCase() === q));
  }, [options, query]);

  function openPicker() {
    Haptics.selectionAsync().catch(() => {});
    setQuery('');
    setErrMsg('');
    setCreating(false);
    setCustomName('');
    setCustomType(defaultNewType);
    setCustomSubs('');
    setOpen((prev) => (inline ? !prev : true));
  }

  function closePicker() {
    setOpen(false);
    setCreating(false);
    setErrMsg('');
  }

  function startCustomCreate(prefill = '') {
    setErrMsg('');
    setCustomName(prefill || query.trim());
    setCustomType(defaultNewType);
    setCustomSubs('');
    setCreating(true);
  }

  async function handleSaveCustom(directName) {
    const clean = String(directName ?? customName).trim();
    if (!clean || !onCreateCustom) {
      setErrMsg('Enter a name first.');
      return;
    }
    setSaving(true);
    setErrMsg('');
    try {
      const items =
        kind === 'subcategory'
          ? clean
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [clean];
      const payload =
        kind === 'category'
          ? {
              category: clean,
              type: customType,
              subcategories: customSubs
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            }
          : { name: items[0] || clean, names: items };
      const created = await onCreateCustom(payload);
      const nextKey =
        typeof created === 'string'
          ? created
          : created?.key || created?.category || created?.name || items[0] || clean;
      onSelect?.(nextKey, created);
      closePicker();
    } catch (err) {
      setErrMsg(err?.message || 'Could not create custom option.');
    } finally {
      setSaving(false);
    }
  }

  const createLabel =
    kind === 'category'
      ? 'Create Custom Category'
      : kind === 'subcategory'
        ? 'Create Custom Sub-category'
        : kind === 'payment'
          ? 'Create Custom Payment Mode'
          : 'Create Custom Option';

  const pickerBody = (
    <View style={{ gap: 10 }}>
      {errMsg ? (
        <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.rose }}>{errMsg}</Text>
      ) : null}

      {creating ? (
        <View
          style={[
            styles.createBox,
            { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
          ]}
        >
          <View style={styles.createHeader}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: theme.text }}>
              {createLabel}
            </Text>
            <Pressable onPress={() => setCreating(false)} hitSlop={8} style={webCursor}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: theme.primary }}>Back to list</Text>
            </Pressable>
          </View>

          <InputField
            label={
              kind === 'category'
                ? 'Category Name'
                : kind === 'subcategory'
                  ? 'Sub-category Name(s)'
                  : 'Payment Mode Name'
            }
            placeholder={
              kind === 'category'
                ? 'e.g. Pets, Education, Freelance'
                : kind === 'subcategory'
                  ? 'e.g. Tea, Snacks, Parking (comma-separated)'
                  : 'e.g. HDFC Credit Card, GPay, Sodexo'
            }
            value={customName}
            onChangeText={setCustomName}
            theme={theme}
          />

          {kind === 'category' ? (
            <>
              <View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted, marginBottom: 6 }}>
                  Type
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {['Expense', 'Investment'].map((tp) => {
                    const active = customType === tp;
                    return (
                      <Pressable
                        key={tp}
                        onPress={() => setCustomType(tp)}
                        style={[
                          styles.typePill,
                          {
                            backgroundColor: active ? theme.primary : theme.surface,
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
                placeholder="e.g. Vet, Food, Grooming"
                value={customSubs}
                onChangeText={setCustomSubs}
                theme={theme}
              />
            </>
          ) : null}

          <AppButton
            title={saving ? 'Saving...' : `Save & Select`}
            variant="emerald"
            loading={saving}
            onPress={() => handleSaveCustom()}
            theme={theme}
          />
        </View>
      ) : (
        <>
          <View
            style={[
              styles.searchWrap,
              { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
            ]}
          >
            <Ionicons name="search-outline" size={15} color={theme.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={`Search or type new ${kind === 'generic' ? 'option' : kind}...`}
              placeholderTextColor={theme.textSubtle}
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8} style={webCursor}>
                <Ionicons name="close-circle" size={16} color={theme.textSubtle} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            style={inline ? { maxHeight: 210 } : { maxHeight: 300 }}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {allowClear && value ? (
              <Pressable
                onPress={() => {
                  onSelect?.('');
                  closePicker();
                }}
                style={({ hovered }) => [
                  styles.optRow,
                  {
                    backgroundColor: hovered ? theme.surfaceHover : 'transparent',
                    borderBottomColor: theme.border,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="close-outline" size={16} color={theme.textMuted} />
                <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                  None / Clear selection
                </Text>
              </Pressable>
            ) : null}

            {filtered.length === 0 ? (
              <Text style={{ fontSize: 12, color: theme.textMuted, paddingVertical: 12, textAlign: 'center' }}>
                {query.trim()
                  ? `No matches for "${query.trim()}" — add it below.`
                  : 'No saved items yet — create a custom option below.'}
              </Text>
            ) : (
              filtered.map((opt) => {
                const active = opt.key === value;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelect?.(opt.key, opt);
                      if (opt.isSuggested && onCreateCustom) {
                        Promise.resolve(onCreateCustom({ name: opt.key, names: [opt.key] })).catch(() => {});
                      }
                      closePicker();
                    }}
                    style={({ hovered }) => [
                      styles.optRow,
                      {
                        backgroundColor: active
                          ? theme.primarySoft
                          : hovered
                            ? theme.surfaceHover
                            : 'transparent',
                        borderBottomColor: theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    {kind === 'category' ? (
                      <CategoryBadge
                        name={opt.label}
                        icon={opt.icon}
                        size={24}
                        iconSize={12}
                        inverted={active}
                      />
                    ) : (
                      <View
                        style={[
                          styles.optDot,
                          { backgroundColor: active ? theme.primary : theme.border },
                        ]}
                      />
                    )}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: active ? '800' : '600',
                          color: active ? theme.primary : theme.text,
                        }}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                      {opt.meta ? (
                        <Text style={{ fontSize: 10.5, color: theme.textMuted }} numberOfLines={1}>
                          {opt.meta}
                        </Text>
                      ) : null}
                    </View>
                    {opt.badgeLabel ? (
                      <Badge label={opt.badgeLabel} tone={opt.badgeTone || 'neutral'} theme={theme} />
                    ) : null}
                    {active ? <Ionicons name="checkmark-circle" size={18} color={theme.primary} /> : null}
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          {onCreateCustom ? (
            <View style={{ gap: 6, paddingTop: 4 }}>
              {query.trim() && !exactMatch && kind !== 'category' ? (
                <Pressable
                  onPress={() => handleSaveCustom(query.trim())}
                  disabled={saving}
                  style={({ hovered }) => [
                    styles.createBtn,
                    {
                      backgroundColor: hovered ? theme.emerald : theme.emeraldSoft,
                      borderColor: `${theme.emerald}45`,
                    },
                    webCursor,
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color={theme.emerald} />
                  ) : (
                    <Ionicons name="add-circle" size={17} color={theme.emerald} />
                  )}
                  <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '800', color: theme.emerald }}>
                    Add &amp; use "{query.trim()}"
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => startCustomCreate(query.trim())}
                  style={({ hovered }) => [
                    styles.createBtn,
                    {
                      backgroundColor: hovered ? theme.primarySoft : theme.surfaceAlt,
                      borderColor: `${theme.primary}35`,
                    },
                    webCursor,
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={17} color={theme.primary} />
                  <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '800', color: theme.primary }}>
                    {query.trim() && !exactMatch
                      ? `Create "${query.trim()}" (${createLabel})`
                      : `Not listed? ${createLabel}`}
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={theme.primary} />
                </Pressable>
              )}
            </View>
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <View style={style}>
      {label ? (
        <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>
      ) : null}

      <Pressable
        onPress={openPicker}
        style={({ hovered }) => [
          styles.trigger,
          {
            backgroundColor: hovered ? theme.surfaceHover : theme.surfaceAlt,
            borderColor: open ? theme.primary : theme.border,
          },
          webCursor,
        ]}
      >
        {kind === 'category' && selectedOption ? (
          <CategoryBadge
            name={selectedOption.label}
            icon={selectedOption.icon}
            size={22}
            iconSize={11}
          />
        ) : null}
        <Text
          style={{
            flex: 1,
            fontSize: 13,
            fontWeight: selectedOption ? '700' : '600',
            color: selectedOption ? theme.text : theme.textSubtle,
          }}
          numberOfLines={1}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <Ionicons
          name={open && inline ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={theme.textMuted}
        />
      </Pressable>

      {inline && open ? (
        <View
          style={[
            styles.inlineDropdown,
            { backgroundColor: theme.surface, borderColor: theme.border },
            theme.shadow,
          ]}
        >
          {pickerBody}
        </View>
      ) : null}

      {!inline ? (
        <BottomSheet
          isOpen={open}
          onClose={closePicker}
          title={
            kind === 'category'
              ? 'Select or Create Category'
              : kind === 'subcategory'
                ? 'Select or Create Sub-category'
                : kind === 'payment'
                  ? 'Select or Create Payment Mode'
                  : label || 'Select Option'
          }
          subtitle="Pick an option below or create a custom one"
          theme={theme}
          maxWidth={480}
        >
          {pickerBody}
        </BottomSheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  inlineDropdown: {
    marginTop: 6,
    padding: 10,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 38,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 0,
  },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  optDot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  createBox: {
    padding: 12,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10,
  },
  createHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
  },
});
