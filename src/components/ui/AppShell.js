import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { RADII, useResponsive, webCursor } from '../../theme';
import { formatMonthLabel } from '../../utils/format';
import { FinleyLogo } from './FinleyLogo';

const PAGE_TITLES = {
  home: { title: 'Home', shortTitle: 'Home', subtitle: 'Budget pacing, safe-to-spend & live balances' },
  expenses: { title: 'History', shortTitle: 'History', subtitle: 'Search, filter & edit every transaction' },
  add: { title: 'Add Entry', shortTitle: 'Add Entry', subtitle: 'Manual entry, quick text & SMS capture' },
  insights: { title: 'Insights', shortTitle: 'Insights', subtitle: 'Cashflow trends, heatmaps & forecasting' },
  settings: { title: 'Settings', shortTitle: 'Settings', subtitle: 'Profile, security, push alerts & budget preferences' },
  admin: { title: 'Admin Console', shortTitle: 'Admin', subtitle: 'Users, plans catalog & app rollout controls' },
};

export function AppShell({
  theme,
  tab,
  tabs,
  onSelectTab,
  canGoBack = false,
  onGoBack,
  user,
  dbUser,
  subscription,
  monthKey,
  onChangeMonth,
  stealth,
  onToggleStealth,
  refreshing,
  onRefresh,
  lastSyncedAt,
  onOpenSubscriptions,
  onOpenCategoriesModal,
  onOpenGuide,
  onSignOut,
  children,
}) {
  const { isSmallMobile, isDesktop, isTablet } = useResponsive();
  const useSidebar = isDesktop || isTablet;
  const compactSidebar = isTablet;
  const pageMeta = PAGE_TITLES[tab] || PAGE_TITLES.home;
  const isPro = Boolean(subscription?.isPro);
  const displayName = dbUser?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Account';
  const syncedText = refreshing
    ? 'Syncing...'
    : lastSyncedAt
      ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : 'Live Sync';
  const mobileBtnDim = isSmallMobile ? 30 : 34;

  if (!useSidebar) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        {/* Unified Sticky Mobile App Bar (Shell Parity across all tabs) */}
        <View
          style={[
            styles.mobileTopBar,
            { backgroundColor: theme.bg, borderBottomColor: theme.border },
          ]}
        >
          <View style={styles.mobileBrandRow}>
            {canGoBack && onGoBack ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onGoBack();
                }}
                hitSlop={10}
                accessibilityLabel="Go back"
                style={({ pressed }) => [
                  styles.mobileCircleBtn,
                  {
                    width: mobileBtnDim,
                    height: mobileBtnDim,
                    backgroundColor: pressed ? theme.surfaceAlt : theme.surface,
                    borderColor: theme.border,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="chevron-back" size={18} color={theme.text} />
              </Pressable>
            ) : (
              <FinleyLogo size={34} />
            )}
            <View style={{ minWidth: 0 }}>
              <Text style={[styles.mobileBrandTitle, { color: theme.text }]} numberOfLines={1}>
                {canGoBack ? (pageMeta.shortTitle || pageMeta.title) : 'Finley'}
              </Text>
              <Text style={[styles.mobilePageSub, { color: theme.textMuted }]} numberOfLines={1}>
                {canGoBack ? 'Finley' : (pageMeta.shortTitle || pageMeta.title)}
              </Text>
            </View>
          </View>

          <View style={[styles.mobileTopActions, isSmallMobile && { gap: 4 }]}>
            <View
              style={[
                styles.mobileMonthPill,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  height: mobileBtnDim,
                  paddingHorizontal: isSmallMobile ? 6 : 8,
                },
              ]}
            >
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChangeMonth(-1);
                }}
                hitSlop={8}
                accessibilityLabel="Previous month"
                style={webCursor}
              >
                <Ionicons name="chevron-back" size={14} color={theme.textMuted} />
              </Pressable>
              <Text
                style={{
                  fontSize: isSmallMobile ? 11 : 12,
                  fontWeight: '700',
                  color: theme.text,
                  fontVariant: ['tabular-nums'],
                  minWidth: isSmallMobile ? 48 : 56,
                  textAlign: 'center',
                }}
                numberOfLines={1}
              >
                {formatMonthLabel(monthKey)}
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onChangeMonth(1);
                }}
                hitSlop={8}
                accessibilityLabel="Next month"
                style={webCursor}
              >
                <Ionicons name="chevron-forward" size={14} color={theme.textMuted} />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onRefresh?.();
              }}
              accessibilityLabel="Sync data across devices"
              style={({ hovered }) => [
                styles.mobileCircleBtn,
                {
                  width: mobileBtnDim,
                  height: mobileBtnDim,
                  backgroundColor: hovered ? theme.surfaceAlt : theme.surface,
                  borderColor: theme.border,
                },
                webCursor,
              ]}
            >
              <Ionicons
                name={refreshing ? 'sync' : 'refresh-outline'}
                size={isSmallMobile ? 15 : 16}
                color={refreshing ? theme.primary : theme.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onToggleStealth?.();
              }}
              accessibilityLabel="Hide amounts"
              style={({ hovered }) => [
                styles.mobileCircleBtn,
                {
                  width: mobileBtnDim,
                  height: mobileBtnDim,
                  backgroundColor: stealth ? theme.primarySoft : hovered ? theme.surfaceAlt : theme.surface,
                  borderColor: stealth ? theme.primary : theme.border,
                },
                webCursor,
              ]}
            >
              <Ionicons
                name={stealth ? 'eye-off-outline' : 'eye-outline'}
                size={isSmallMobile ? 15 : 17}
                color={stealth ? theme.primary : theme.textMuted}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onOpenGuide?.();
              }}
              accessibilityLabel="Help and guide"
              style={({ hovered }) => [
                styles.mobileCircleBtn,
                {
                  width: mobileBtnDim,
                  height: mobileBtnDim,
                  backgroundColor: hovered ? theme.primarySoft : theme.surface,
                  borderColor: theme.primary,
                },
                webCursor,
              ]}
            >
              <Ionicons name="help" size={isSmallMobile ? 15 : 17} color={theme.primary} />
            </Pressable>
          </View>
        </View>

        <View style={{ flex: 1 }}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.desktopRoot, { backgroundColor: theme.bg }]}>
      {/* Left Navigation Sidebar */}
      <View
        style={[
          styles.sidebar,
          {
            width: compactSidebar ? 80 : 252,
            backgroundColor: theme.sidebarBg,
            borderRightColor: theme.border,
          },
        ]}
      >
        {/* Brand Header */}
        <View style={[styles.brandBlock, compactSidebar && { alignItems: 'center', paddingHorizontal: 10 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <FinleyLogo size={36} />
            {!compactSidebar ? (
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.brandName, { color: theme.text }]}>Finley</Text>
                  <View
                    style={[
                      styles.planBadge,
                      { backgroundColor: isPro ? theme.emeraldSoft : theme.surfaceAlt },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 9,
                        fontWeight: '900',
                        color: isPro ? theme.emerald : theme.textMuted,
                      }}
                    >
                      {isPro ? 'PRO' : 'FREE'}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textSubtle }}>
                  Personal Finance OS
                </Text>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onSelectTab('add');
            }}
            accessibilityLabel="New Transaction"
            style={({ pressed, hovered }) => [
              styles.primaryCta,
              {
                backgroundColor: theme.primary,
                opacity: pressed ? 0.88 : hovered ? 0.94 : 1,
                paddingHorizontal: compactSidebar ? 0 : 14,
                justifyContent: 'center',
              },
              theme.shadow,
              webCursor,
            ]}
          >
            <Ionicons name="add-circle" size={18} color="#FFFFFF" />
            {!compactSidebar ? (
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>New Transaction</Text>
            ) : null}
          </Pressable>
        </View>

        {/* Nav Links */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.navList} showsVerticalScrollIndicator={false}>
          {!compactSidebar ? (
            <Text style={[styles.navGroupLabel, { color: theme.textSubtle }]}>WORKSPACE</Text>
          ) : null}
          {tabs
            .filter((t) => t.key !== 'add')
            .map((t) => {
              const active = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onSelectTab(t.key);
                  }}
                  accessibilityLabel={t.label}
                  style={({ hovered }) => [
                    styles.navItem,
                    compactSidebar && { justifyContent: 'center', paddingHorizontal: 0 },
                    {
                      backgroundColor: active
                        ? theme.primarySoft
                        : hovered
                          ? theme.surfaceAlt
                          : 'transparent',
                      borderColor: active ? `${theme.primary}30` : 'transparent',
                    },
                    webCursor,
                  ]}
                >
                  <Ionicons
                    name={active ? t.activeIcon : t.icon}
                    size={19}
                    color={active ? theme.primary : theme.textMuted}
                  />
                  {!compactSidebar ? (
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 13,
                        fontWeight: active ? '800' : '600',
                        color: active ? theme.primary : theme.text,
                      }}
                    >
                      {t.label}
                    </Text>
                  ) : null}
                  {!compactSidebar && active ? (
                    <View style={[styles.activeDot, { backgroundColor: theme.primary }]} />
                  ) : null}
                </Pressable>
              );
            })}

          {!compactSidebar ? (
            <Text style={[styles.navGroupLabel, { color: theme.textSubtle, marginTop: 18 }]}>TOOLS</Text>
          ) : (
            <View style={{ height: 14 }} />
          )}

          <Pressable
            onPress={() => onOpenCategoriesModal?.()}
            accessibilityLabel="Categories and Channels"
            style={({ hovered }) => [
              styles.navItem,
              compactSidebar && { justifyContent: 'center', paddingHorizontal: 0 },
              { backgroundColor: hovered ? theme.surfaceAlt : 'transparent' },
              webCursor,
            ]}
          >
            <Ionicons name="pricetags-outline" size={19} color={theme.primary} />
            {!compactSidebar ? (
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: theme.text }}>
                Categories &amp; Channels
              </Text>
            ) : null}
          </Pressable>

          <Pressable
            onPress={() => onOpenSubscriptions?.('recurring')}
            accessibilityLabel="Recurring and Bills"
            style={({ hovered }) => [
              styles.navItem,
              compactSidebar && { justifyContent: 'center', paddingHorizontal: 0 },
              { backgroundColor: hovered ? theme.surfaceAlt : 'transparent' },
              webCursor,
            ]}
          >
            <Ionicons name="repeat-outline" size={19} color={theme.emerald} />
            {!compactSidebar ? (
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: theme.text }}>
                Recurring &amp; Bills
              </Text>
            ) : null}
          </Pressable>

          <Pressable
            onPress={() => onOpenSubscriptions?.('membership')}
            accessibilityLabel={isPro ? 'Pro Membership' : 'Upgrade to Pro'}
            style={({ hovered }) => [
              styles.navItem,
              compactSidebar && { justifyContent: 'center', paddingHorizontal: 0 },
              { backgroundColor: hovered ? theme.surfaceAlt : 'transparent' },
              webCursor,
            ]}
          >
            <Ionicons name="diamond-outline" size={19} color={theme.indigo} />
            {!compactSidebar ? (
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: theme.text }}>
                {isPro ? 'Pro Membership' : 'Upgrade to Pro'}
              </Text>
            ) : null}
          </Pressable>

          <Pressable
            onPress={onOpenGuide}
            accessibilityLabel="User Guide"
            style={({ hovered }) => [
              styles.navItem,
              compactSidebar && { justifyContent: 'center', paddingHorizontal: 0 },
              { backgroundColor: hovered ? theme.surfaceAlt : 'transparent' },
              webCursor,
            ]}
          >
            <Ionicons name="book-outline" size={19} color={theme.textMuted} />
            {!compactSidebar ? (
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: theme.text }}>
                User Guide
              </Text>
            ) : null}
          </Pressable>
        </ScrollView>

        {/* User Footer Card */}
        <View style={[styles.sidebarFooter, { borderTopColor: theme.border }]}>
          <Pressable
            onPress={() => onSelectTab('settings')}
            style={({ hovered }) => [
              styles.userTile,
              compactSidebar && { justifyContent: 'center', padding: 6 },
              { backgroundColor: hovered ? theme.surfaceAlt : 'transparent' },
              webCursor,
            ]}
          >
            {dbUser?.photoUrl || user?.photoURL ? (
              <Image source={{ uri: dbUser?.photoUrl || user?.photoURL }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarFallback, { backgroundColor: theme.primarySoft }]}>
                <Text style={{ fontWeight: '900', color: theme.primary, fontSize: 13 }}>
                  {displayName[0]?.toUpperCase() || 'F'}
                </Text>
              </View>
            )}
            {!compactSidebar ? (
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={{ fontSize: 11, color: theme.textSubtle }} numberOfLines={1}>
                  {dbUser?.email || user?.email || ''}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {compactSidebar ? (
            <Pressable
              onPress={onSignOut}
              accessibilityLabel="Sign Out"
              style={({ hovered }) => [
                styles.signOutBtn,
                { backgroundColor: hovered ? theme.roseSoft : theme.surfaceAlt },
                webCursor,
              ]}
            >
              <Ionicons name="log-out-outline" size={16} color={theme.rose} />
            </Pressable>
          ) : (
            <Pressable
              onPress={onSignOut}
              style={({ hovered }) => [
                styles.signOutBtn,
                { backgroundColor: hovered ? theme.roseSoft : theme.surfaceAlt },
                webCursor,
              ]}
            >
              <Ionicons name="log-out-outline" size={15} color={theme.rose} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.rose }}>Sign Out</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Main Content Area + Top Header Bar */}
      <View style={styles.mainColumn}>
        <View
          style={[
            styles.topHeader,
            {
              backgroundColor: theme.surface,
              borderBottomColor: theme.border,
              paddingHorizontal: compactSidebar ? 16 : 24,
            },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text, letterSpacing: -0.3 }}>
              {pageMeta.title}
            </Text>
            <Text style={{ fontSize: 12, fontWeight: '500', color: theme.textMuted }} numberOfLines={1}>
              {pageMeta.subtitle}
            </Text>
          </View>

          {/* Month Switcher + Live Sync + Quick Toolbar */}
          <View style={styles.topTools}>
            {!compactSidebar ? (
              <Pressable
                onPress={onRefresh}
                style={({ hovered }) => [
                  styles.syncPill,
                  {
                    backgroundColor: hovered ? theme.surfaceHover : theme.emeraldSoft,
                    borderColor: `${theme.emerald}28`,
                  },
                  webCursor,
                ]}
              >
                <View style={[styles.syncDot, { backgroundColor: refreshing ? theme.amber : theme.emerald }]} />
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.emerald }} numberOfLines={1}>
                  {syncedText}
                </Text>
              </Pressable>
            ) : null}

            <View
              style={[
                styles.monthControl,
                { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
              ]}
            >
              <Pressable onPress={() => onChangeMonth(-1)} hitSlop={8} style={webCursor}>
                <Ionicons name="chevron-back" size={15} color={theme.text} />
              </Pressable>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text, minWidth: 68, textAlign: 'center' }}>
                {formatMonthLabel(monthKey)}
              </Text>
              <Pressable onPress={() => onChangeMonth(1)} hitSlop={8} style={webCursor}>
                <Ionicons name="chevron-forward" size={15} color={theme.text} />
              </Pressable>
            </View>

            <Pressable
              onPress={onRefresh}
              accessibilityLabel="Sync Data"
              style={({ hovered }) => [
                styles.toolIconBtn,
                { backgroundColor: hovered ? theme.surfaceHover : theme.surfaceAlt, borderColor: theme.border },
                webCursor,
              ]}
            >
              <Ionicons name={refreshing ? 'sync' : 'refresh-outline'} size={16} color={theme.text} />
            </Pressable>

            <Pressable
              onPress={onToggleStealth}
              accessibilityLabel="Toggle Stealth Mode"
              style={({ hovered }) => [
                styles.toolIconBtn,
                {
                  backgroundColor: stealth ? theme.primarySoft : hovered ? theme.surfaceHover : theme.surfaceAlt,
                  borderColor: stealth ? `${theme.primary}45` : theme.border,
                },
                webCursor,
              ]}
            >
              <Ionicons
                name={stealth ? 'eye-off' : 'eye-outline'}
                size={16}
                color={stealth ? theme.primary : theme.text}
              />
            </Pressable>

            <Pressable
              onPress={onOpenGuide}
              accessibilityLabel="Help and guide"
              style={({ hovered }) => [
                styles.toolIconBtn,
                {
                  backgroundColor: hovered ? theme.primarySoft : theme.surface,
                  borderColor: theme.primary,
                },
                webCursor,
              ]}
            >
              <Ionicons name="help" size={16} color={theme.primary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.canvasWrap}>
          <View style={styles.canvasInner}>{children}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desktopRoot: { flex: 1, flexDirection: 'row' },
  sidebar: {
    borderRightWidth: 1,
    justifyContent: 'space-between',
  },
  brandBlock: {
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 14,
  },
  brandLogo: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  planBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: RADII.md,
  },
  navList: {
    paddingHorizontal: 12,
    paddingBottom: 16,
    gap: 4,
  },
  navGroupLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  sidebarFooter: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
  },
  userTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: RADII.md,
  },
  avatarImg: {
    width: 34,
    height: 34,
    borderRadius: 99,
  },
  avatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: RADII.sm,
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
  },
  mobileTopBar: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mobileBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
    flexShrink: 1,
  },
  mobileBrandTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 19,
  },
  mobilePageSub: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 14,
  },
  mobileTopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  mobileMonthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  mobileCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHeader: {
    height: 68,
    borderBottomWidth: 1,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  topTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  syncDot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  monthControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  toolIconBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasWrap: {
    flex: 1,
    alignItems: 'center',
  },
  canvasInner: {
    flex: 1,
    width: '100%',
    maxWidth: 1280,
    minWidth: 0,
  },
});
