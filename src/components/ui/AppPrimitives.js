import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, TYPO, webCursor } from '../../theme';
import { useWebModalBehavior } from '../BottomSheet';

/**
 * Elevated SaaS Card container with consistent radius, border, and optional subtle tint.
 */
export function Card({ children, theme, style, padding = 18, elevated = true }) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          padding,
        },
        elevated ? theme.shadow : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Consistent Section / Card Header with title, subtitle, and optional right action.
 */
export function SectionHeader({ title, subtitle, actionLabel, onAction, theme, right }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.sectionTitle, { color: theme.text }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.sectionSub, { color: theme.textMuted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ||
        (actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            hitSlop={8}
            style={({ hovered }) => [
              styles.sectionActionBtn,
              {
                backgroundColor: hovered ? theme.surfaceAlt : 'transparent',
              },
              webCursor,
            ]}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>{actionLabel}</Text>
            <Ionicons name="chevron-forward" size={14} color={theme.primary} />
          </Pressable>
        ) : null)}
    </View>
  );
}

/**
 * Semantic Badge pill (info, success, warning, danger, neutral, primary).
 */
export function Badge({ label, tone = 'neutral', icon, theme, style }) {
  const map = {
    primary: { bg: theme.primarySoft, fg: theme.onPrimarySoft || theme.primary, border: 'transparent' },
    success: { bg: theme.emeraldSoft, fg: theme.onPrimarySoft || theme.emerald, border: 'transparent' },
    warning: { bg: theme.amberSoft, fg: theme.amber, border: 'transparent' },
    danger: { bg: theme.roseSoft, fg: theme.onRoseSoft || theme.rose, border: 'transparent' },
    info: { bg: theme.infoSoft || theme.skySoft, fg: theme.info || theme.sky, border: 'transparent' },
    indigo: { bg: theme.infoSoft || theme.indigoSoft, fg: theme.info || theme.indigo, border: 'transparent' },
    neutral: { bg: theme.surfaceAlt, fg: theme.textMuted, border: theme.border },
  };
  const palette = map[tone] || map.neutral;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={11} color={palette.fg} /> : null}
      <Text style={[styles.badgeText, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/**
 * Commercial-grade Button with primary, secondary, soft, and danger variants.
 */
export function AppButton({
  title,
  onPress,
  theme,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
  textStyle,
}) {
  const isDisabled = disabled || loading;
  const paletteMap = {
    primary: { bg: theme.primary, fg: '#FFFFFF', border: theme.primary },
    emerald: { bg: theme.emerald, fg: '#FFFFFF', border: theme.emerald },
    danger: { bg: theme.rose, fg: '#FFFFFF', border: theme.rose },
    dangerSoft: { bg: theme.roseSoft, fg: theme.onRoseSoft || theme.rose, border: 'transparent' },
    soft: { bg: theme.primarySoft, fg: theme.onPrimarySoft || theme.primary, border: 'transparent' },
    secondary: { bg: theme.surfaceAlt, fg: theme.text, border: theme.border },
    outlinePrimary: { bg: theme.surfaceAlt, fg: theme.primary, border: theme.primary },
    ghost: { bg: 'transparent', fg: theme.textMuted, border: 'transparent' },
  };
  const pal = paletteMap[variant] || paletteMap.primary;
  const heightStyle =
    size === 'sm'
      ? { paddingHorizontal: 13, paddingVertical: 8, borderRadius: RADII.pill }
      : size === 'lg'
        ? { paddingHorizontal: 20, paddingVertical: 14, borderRadius: RADII.md }
        : { paddingHorizontal: 16, paddingVertical: 11, borderRadius: RADII.md };

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed, hovered }) => [
        styles.btnBase,
        heightStyle,
        {
          backgroundColor: pal.bg,
          borderColor: pal.border,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : hovered ? 0.93 : 1,
        },
        webCursor,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={pal.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={size === 'sm' ? 14 : 17} color={pal.fg} />
      ) : null}
      {title ? (
        <Text
          style={[
            {
              color: pal.fg,
              fontSize: size === 'sm' ? 12 : size === 'lg' ? 15 : 13,
              fontWeight: '800',
            },
            textStyle,
          ]}
        >
          {title}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * KPI Metric Tile for Dashboards, Insights, and Admin overview.
 */
export function StatTile({
  label,
  value,
  hint,
  icon,
  toneColor,
  active = false,
  onPress,
  theme,
  style,
}) {
  const accent = toneColor || theme.primary;
  const Inner = (
    <View
      style={[
        styles.statTile,
        {
          backgroundColor: active ? `${accent}12` : theme.surface,
          borderColor: active ? accent : theme.border,
        },
        theme.shadow,
        !onPress ? style : null,
      ]}
    >
      <View style={styles.statTop}>
        <Text style={[TYPO.kicker, { color: active ? accent : theme.textMuted, flex: 1, minWidth: 0 }]} numberOfLines={1}>
          {label}
        </Text>
        {icon ? (
          <View style={[styles.statIconWrap, { backgroundColor: `${accent}18` }]}>
            <Ionicons name={icon} size={14} color={accent} />
          </View>
        ) : null}
      </View>
      <Text style={[styles.statVal, { color: active ? accent : theme.text }]} numberOfLines={1}>
        {value}
      </Text>
      {hint ? (
        <Text style={[styles.statHint, { color: theme.textSubtle }]} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ hovered }) => [{ flex: 1, minWidth: 0, opacity: hovered ? 0.94 : 1 }, webCursor, style]}
      >
        {Inner}
      </Pressable>
    );
  }
  return Inner;
}

/**
 * Labeled TextInput with focus indicator, optional left icon, right element, and inline error.
 */
export function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  theme,
  icon,
  right,
  error,
  hint,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  multiline,
  style,
  inputStyle,
  ...rest
}) {
  const [focused, setFocused] = React.useState(false);

  return (
    <View style={style}>
      {label ? <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: theme.surfaceAlt,
            borderColor: error ? theme.rose : focused ? theme.primary : theme.border,
            minHeight: multiline ? 86 : 44,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        {icon ? (
          <Ionicons
            name={icon}
            size={16}
            color={focused ? theme.primary : theme.textSubtle}
            style={multiline ? { marginTop: 12 } : undefined}
          />
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.textSubtle}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.inputCore,
            {
              color: theme.text,
              textAlignVertical: multiline ? 'top' : 'center',
            },
            Platform.OS === 'web' ? { outlineStyle: 'none' } : null,
            inputStyle,
          ]}
          {...rest}
        />
        {right}
      </View>
      {error ? (
        <Text style={{ fontSize: 11, fontWeight: '700', color: theme.rose, marginTop: 4 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ fontSize: 11, color: theme.textSubtle, marginTop: 4 }}>{hint}</Text>
      ) : null}
    </View>
  );
}

/**
 * Segmented tab switcher control.
 */
export function SegmentedControl({ options, value, onChange, theme, style }) {
  return (
    <View
      style={[
        styles.segBar,
        { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
        style,
      ]}
    >
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <Pressable
            key={opt.key}
            onPress={() => onChange(opt.key)}
            style={({ hovered }) => [
              styles.segBtn,
              {
                backgroundColor: active ? theme.surface : hovered ? `${theme.surface}77` : 'transparent',
              },
              active ? theme.shadow : null,
              webCursor,
            ]}
          >
            {opt.icon ? (
              <Ionicons name={opt.icon} size={15} color={active ? theme.primary : theme.textMuted} />
            ) : null}
            <Text
              style={{
                fontSize: 12,
                fontWeight: active ? '700' : '600',
                color: active ? theme.primary : theme.textMuted,
              }}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Clean Empty State with icon, description, and optional primary CTA.
 */
export function EmptyState({ icon = 'sparkles-outline', title, subtitle, actionLabel, onAction, theme, style }) {
  return (
    <View
      style={[
        styles.emptyBox,
        { backgroundColor: theme.surface, borderColor: theme.border },
        style,
      ]}
    >
      <View style={[styles.emptyIconCircle, { backgroundColor: theme.primarySoft }]}>
        <Ionicons name={icon} size={24} color={theme.primary} />
      </View>
      <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, textAlign: 'center', marginTop: 10 }}>
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={{
            fontSize: 12,
            color: theme.textMuted,
            textAlign: 'center',
            marginTop: 4,
            maxWidth: 340,
            lineHeight: 18,
          }}
        >
          {subtitle}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <AppButton
          title={actionLabel}
          onPress={onAction}
          theme={theme}
          size="sm"
          style={{ marginTop: 14 }}
        />
      ) : null}
    </View>
  );
}

/**
 * Confirmation modal dialog replacing abrupt destructive deletes/cancels.
 */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  theme,
}) {
  useWebModalBehavior(Boolean(visible), onCancel);

  return (
    <Modal visible={Boolean(visible)} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.confirmOverlay, { backgroundColor: theme.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <Pressable
          onPress={(e) => e?.stopPropagation?.()}
          style={[
            styles.confirmCard,
            { backgroundColor: theme.surface, borderColor: theme.border },
            theme.shadowStrong,
          ]}
        >
          <View
            style={[
              styles.confirmIcon,
              { backgroundColor: destructive ? theme.roseSoft : theme.primarySoft },
            ]}
          >
            <Ionicons
              name={destructive ? 'warning-outline' : 'help-circle-outline'}
              size={22}
              color={destructive ? (theme.onRoseSoft || theme.rose) : theme.primary}
            />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text, marginTop: 14, letterSpacing: -0.2 }}>
            {title}
          </Text>
          {message ? (
            <Text style={{ fontSize: 13.5, color: theme.textMuted, marginTop: 6, lineHeight: 20 }}>
              {message}
            </Text>
          ) : null}
          <View style={styles.confirmActions}>
            <AppButton
              title={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              theme={theme}
              style={{ flex: 1 }}
            />
            <AppButton
              title={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              loading={loading}
              onPress={onConfirm}
              theme={theme}
              style={{ flex: 1 }}
            />
          </View>
        </Pressable>
      </View>
    </Modal>
  );
}

/**
 * Feedback inline alert banner (success, error, info, warning).
 */
export function AlertBanner({ text, tone = 'info', onDismiss, theme, style }) {
  if (!text) return null;
  const map = {
    success: { bg: theme.emeraldSoft, fg: theme.emerald, icon: 'checkmark-circle' },
    error: { bg: theme.roseSoft, fg: theme.rose, icon: 'alert-circle' },
    warning: { bg: theme.amberSoft, fg: theme.amber, icon: 'warning' },
    info: { bg: theme.primarySoft, fg: theme.primary, icon: 'information-circle' },
  };
  const pal = map[tone] || map.info;

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: pal.bg, borderColor: `${pal.fg}38` },
        style,
      ]}
    >
      <Ionicons name={pal.icon} size={17} color={pal.fg} />
      <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: pal.fg, lineHeight: 17 }}>
        {text}
      </Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} hitSlop={8} style={webCursor}>
          <Ionicons name="close" size={16} color={pal.fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  sectionActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  btnBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
  },
  statTile: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 8,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  statHint: {
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 3,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 9,
    minWidth: 0,
  },
  inputCore: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 10,
  },
  segBar: {
    flexDirection: 'row',
    borderRadius: RADII.pill,
    borderWidth: 0,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
  },
  emptyBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 24,
  },
  confirmIcon: {
    width: 48,
    height: 48,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
});
