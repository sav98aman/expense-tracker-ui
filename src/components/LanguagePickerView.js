import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LANGUAGES,
  getLanguageMeta,
  normalizeLanguageMode,
} from '../i18n/languages';
import { RADII, webCursor } from '../theme';
import { Badge } from './ui/AppPrimitives';

export function LanguagePickerView({
  theme,
  selectedCode,
  selectedMode,
  onSelect,
  maxListHeight = 320,
}) {
  const [query, setQuery] = useState('');

  const activeMeta = getLanguageMeta(selectedCode);
  const activeMode = normalizeLanguageMode(selectedCode, selectedMode);
  const previewSamples =
    activeMeta.sample?.[activeMode] ||
    activeMeta.sample?.full ||
    activeMeta.sample?.mixed ||
    {};

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.englishName.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.script.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <View style={{ gap: 12 }}>
      {/* Search Bar */}
      <View
        style={[
          styles.searchWrap,
          { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
        ]}
      >
        <Ionicons name="search-outline" size={16} color={theme.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search languages (e.g. Hindi, Hinglish, Telugu)..."
          placeholderTextColor={theme.textSubtle}
          style={[styles.searchInput, { color: theme.text }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8} style={webCursor}>
            <Ionicons name="close-circle" size={16} color={theme.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Full vs Mixed Mode Toggle (when selected language supports both) */}
      {activeMeta.modes.length > 1 ? (
        <View style={{ gap: 6 }}>
          <Text style={[styles.sectionKicker, { color: theme.textMuted }]}>
            TRANSLATION STYLE
          </Text>
          <View style={styles.modeRow}>
            {[
              { key: 'full', label: 'Full Language', desc: 'Complete native labels' },
              { key: 'mixed', label: 'Mixed (English + Regional)', desc: 'Natural everyday style' },
            ].map((opt) => {
              const active = activeMode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => onSelect(selectedCode, opt.key)}
                  style={[
                    styles.modeCard,
                    {
                      backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                      borderColor: active ? theme.primary : theme.border,
                    },
                    webCursor,
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '800',
                      color: active ? theme.primary : theme.text,
                    }}
                  >
                    {opt.label}
                  </Text>
                  <Text style={{ fontSize: 10.5, color: theme.textMuted }}>
                    {opt.desc}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Live Preview Box */}
      <View
        style={[
          styles.previewBox,
          { backgroundColor: theme.emeraldSoft, borderColor: `${theme.emerald}35` },
        ]}
      >
        <View style={styles.previewHeader}>
          <Ionicons name="sparkles-outline" size={13} color={theme.emerald} />
          <Text style={[styles.sectionKicker, { color: theme.emerald }]}>
            LIVE PREVIEW • {activeMeta.englishName.toUpperCase()} ({activeMode.toUpperCase()})
          </Text>
        </View>
        <View style={styles.previewGrid}>
          <Text style={[styles.previewItem, { color: theme.text }]}>
            • {previewSamples.addExpense || 'Add Expense'}
          </Text>
          <Text style={[styles.previewItem, { color: theme.text }]}>
            • {previewSamples.monthlyBudget || 'Your monthly budget'}
          </Text>
          <Text style={[styles.previewItem, { color: theme.text }]}>
            • {previewSamples.totalBalance || 'Total balance'}
          </Text>
          <Text style={[styles.previewItem, { color: theme.text }]}>
            • {previewSamples.withinBudget || 'You are within your budget.'}
          </Text>
        </View>
      </View>

      {/* Scrollable Language List */}
      <ScrollView
        style={{ maxHeight: maxListHeight }}
        contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        {filtered.length === 0 ? (
          <Text style={{ fontSize: 12.5, color: theme.textMuted, textAlign: 'center', paddingVertical: 16 }}>
            No languages matched "{query}".
          </Text>
        ) : (
          filtered.map((lang) => {
            const isSelected = lang.code === selectedCode;
            return (
              <Pressable
                key={lang.code}
                onPress={() => onSelect(lang.code, normalizeLanguageMode(lang.code, activeMode))}
                style={({ pressed, hovered }) => [
                  styles.langRow,
                  {
                    backgroundColor: isSelected
                      ? theme.primarySoft
                      : hovered
                        ? theme.surfaceAlt
                        : theme.surface,
                    borderColor: isSelected ? theme.primary : theme.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                  webCursor,
                ]}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.text }}>
                      {lang.nativeName}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: theme.textMuted }}>
                      {lang.englishName}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, color: theme.textSubtle }}>
                    {lang.modes.length > 1 ? 'Full & Mixed mode' : lang.modes[0] === 'mixed' ? 'Mixed mode' : 'Full language'} • {lang.script}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {lang.badge ? (
                    <Badge
                      label={lang.badge}
                      tone={lang.code === 'en' ? 'neutral' : 'success'}
                      theme={theme}
                    />
                  ) : null}
                  <Ionicons
                    name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={21}
                    color={isSelected ? theme.primary : theme.border}
                  />
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    paddingVertical: 0,
  },
  sectionKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeCard: {
    flex: 1,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 2,
  },
  previewBox: {
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 6,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  previewGrid: {
    gap: 3,
  },
  previewItem: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
});
