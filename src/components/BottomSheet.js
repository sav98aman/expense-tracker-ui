import React, { useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, useResponsive, webCursor } from '../theme';

/**
 * Shared web modal keyboard (Escape to close) and body scroll lock behavior.
 */
export function useWebModalBehavior(isOpen, onClose) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !isOpen) return undefined;

    const prevOverflow =
      typeof document !== 'undefined' && document.body ? document.body.style.overflow : '';
    if (typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = 'hidden';
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault?.();
        onClose?.();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.overflow = prevOverflow;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', handleKeyDown);
      }
    };
  }, [isOpen, onClose]);
}

/**
 * Reusable responsive BottomSheet (bottom sheet on mobile, centered dialog on wide/desktop).
 * Dismisses on dimmed backdrop click, Escape key (web), Android hardware back, or the X button.
 */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  headerRight,
  footer,
  theme,
  maxWidth = 540,
  scrollable = true,
  children,
}) {
  const { isWide } = useResponsive();
  useWebModalBehavior(Boolean(isOpen), onClose);

  return (
    <Modal visible={Boolean(isOpen)} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.overlay,
          {
            backgroundColor: theme?.overlay || 'rgba(15, 23, 42, 0.52)',
            justifyContent: isWide ? 'center' : 'flex-end',
            padding: isWide ? 24 : 0,
          },
        ]}
      >
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close dialog"
          style={StyleSheet.absoluteFill}
        />

        <Pressable
          onPress={(e) => e?.stopPropagation?.()}
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: isWide ? RADII.xl : 0,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxWidth,
              width: '100%',
              maxHeight: isWide ? '88%' : '90%',
              alignSelf: 'center',
            },
            theme.shadowStrong,
          ]}
        >
          {!isWide ? (
            <View style={styles.dragHandleWrap}>
              <View style={[styles.dragHandle, { backgroundColor: theme.border }]} />
            </View>
          ) : null}

          {title || headerRight ? (
            <View style={[styles.header, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                {title ? (
                  <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={2}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {headerRight}
                <Pressable
                  onPress={onClose}
                  hitSlop={10}
                  accessibilityLabel="Close"
                  style={({ hovered }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: hovered ? (theme.surfaceContainerHigh || theme.border) : theme.surfaceAlt,
                    },
                    webCursor,
                  ]}
                >
                  <Ionicons name="close" size={18} color={theme.textMuted} />
                </Pressable>
              </View>
            </View>
          ) : null}

          {scrollable ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={styles.scrollContent}>{children}</View>
          )}

          {footer ? (
            <View style={[styles.footer, { borderTopColor: theme.border }]}>{footer}</View>
          ) : null}
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  dragHandle: {
    width: 40,
    height: 5,
    borderRadius: 99,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 22 : 16,
    borderTopWidth: 1,
  },
});
