import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../components/BottomSheet';
import { api } from '../services/api';
import { formatMoney } from '../utils/format';
import { RADII, useResponsive, webCursor } from '../theme';
import {
  AlertBanner,
  AppButton,
  Badge,
  Card,
  ConfirmModal,
  EmptyState,
  InputField,
  SectionHeader,
  SegmentedControl,
  StatTile,
} from '../components/ui/AppPrimitives';

export function AdminScreen({ theme, currentUid, settings }) {
  const [adminTab, setAdminTab] = useState('users'); // 'users' | 'plans' | 'rollout'
  const [overview, setOverview] = useState(null);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [inspected, setInspected] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  // Dynamic plans manager state
  const [plans, setPlans] = useState([]);
  const [selectedPlanCode, setSelectedPlanCode] = useState('PRO_MONTHLY');
  const [planName, setPlanName] = useState('');
  const [planTagline, setPlanTagline] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planPriceInr, setPlanPriceInr] = useState('');
  const [planPriceUsd, setPlanPriceUsd] = useState('');
  const [planFeaturesText, setPlanFeaturesText] = useState('');
  const [planRecommended, setPlanRecommended] = useState(false);
  const [planActive, setPlanActive] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);

  // App Version rollout policy state
  const [policies, setPolicies] = useState([]);
  const [verPlatform, setVerPlatform] = useState('all');
  const [verLatest, setVerLatest] = useState('1.0.4');
  const [verMin, setVerMin] = useState('1.0.0');
  const [verMode, setVerMode] = useState('NONE');
  const [verRollout, setVerRollout] = useState('10');
  const [verTitle, setVerTitle] = useState('Update Available');
  const [verMsg, setVerMsg] = useState('Please update Finley for improvements and bug fixes.');
  const [verUrl, setVerUrl] = useState('');
  const [verNotifyUsers, setVerNotifyUsers] = useState(false);

  const { isDesktop, isWide, padX, gridGap } = useResponsive();

  const loadOverview = useCallback(async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, plansRes, verRes] = await Promise.all([
        api.adminOverview(targetPage, 25),
        api.adminListPlans().catch(() => null),
        api.adminListAppVersions().catch(() => null),
      ]);
      setOverview(ovRes);
      if (plansRes?.plans) setPlans(plansRes.plans);
      if (verRes?.policies) setPolicies(verRes.policies);
    } catch (err) {
      setError(err.message || 'Could not load admin dashboard');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadOverview(page);
  }, [page, loadOverview]);

  useEffect(() => {
    const p = plans.find((x) => x.code === selectedPlanCode) || plans[0];
    if (!p) return;
    if (!plans.some((x) => x.code === selectedPlanCode)) setSelectedPlanCode(p.code);
    setPlanName(p.name || '');
    setPlanTagline(p.tagline || '');
    setPlanDesc(p.description || '');
    setPlanPriceInr(String(p.priceInr ?? 0));
    setPlanPriceUsd(String(p.priceUsd ?? 0));
    setPlanFeaturesText((p.features || []).join('\n'));
    setPlanRecommended(Boolean(p.recommended));
    setPlanActive(p.active !== false);
  }, [plans, selectedPlanCode]);

  useEffect(() => {
    const pol = policies.find((x) => x.platform === verPlatform) || policies[0];
    if (!pol) return;
    setVerLatest(pol.latestVersion || '1.0.4');
    setVerMin(pol.minSupportedVersion || '1.0.0');
    setVerMode(pol.updateMode || 'NONE');
    setVerRollout(String(pol.rolloutPercent ?? 100));
    setVerTitle(pol.updateTitle || 'Update Available');
    setVerMsg(pol.updateMessage || '');
    setVerUrl(pol.storeUrl || '');
  }, [policies, verPlatform]);

  async function toggleRole(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    setActionMsg('');
    try {
      await api.adminSetUserRole(u.uid, nextRole);
      setActionMsg(`Updated ${u.email || u.displayName || u.uid} to ${nextRole.toUpperCase()}`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Role update failed');
    }
  }

  async function toggleStatus(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setActionMsg('');
    try {
      await api.adminSetUserStatus(u.uid, !u.isActive);
      setActionMsg(`${!u.isActive ? 'Activated' : 'Disabled'} ${u.email || u.uid}`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Status update failed');
    }
  }

  async function inspectUser(u) {
    try {
      const res = await api.adminUserRecords(u.uid);
      setInspected(res);
    } catch (err) {
      setError(err.message || 'Failed to inspect records');
    }
  }

  async function toggleSubscription(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const isCurrentlyPro = u.subscriptionPlan && u.subscriptionPlan !== 'FREE';
    const nextPlan = isCurrentlyPro ? 'FREE' : 'PRO_YEARLY';
    setActionMsg('');
    try {
      await api.adminSetUserSubscription(u.uid, { planCode: nextPlan, status: 'ACTIVE', durationDays: 365 });
      setActionMsg(`Set ${u.email || u.uid} plan to ${nextPlan}`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Subscription update failed');
    }
  }

  async function savePlanCatalog() {
    setSavingMeta(true);
    setError('');
    setActionMsg('');
    try {
      const features = planFeaturesText
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      await api.adminUpsertPlan(selectedPlanCode, {
        name: planName.trim(),
        tagline: planTagline.trim(),
        description: planDesc.trim(),
        priceInr: Number(planPriceInr || 0),
        priceUsd: Number(planPriceUsd || 0),
        features,
        recommended: planRecommended,
        active: planActive,
      });
      setActionMsg(`Saved plan "${selectedPlanCode}"`);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Could not update plan');
    } finally {
      setSavingMeta(false);
    }
  }

  async function saveRolloutPolicy() {
    setSavingMeta(true);
    setError('');
    setActionMsg('');
    try {
      const res = await api.adminUpsertAppVersion({
        platform: verPlatform,
        latestVersion: verLatest.trim(),
        minSupportedVersion: verMin.trim(),
        updateMode: verMode,
        rolloutPercent: Math.max(0, Math.min(100, Number(verRollout || 0))),
        updateTitle: verTitle.trim(),
        updateMessage: verMsg.trim(),
        storeUrl: verUrl.trim(),
        notifyUsers: verMode !== 'NONE' && verNotifyUsers,
      });
      const pushNote = res?.pushedUsers > 0 ? ` • Sent push alert to ${res.pushedUsers} user(s)` : '';
      setActionMsg(`Updated ${verPlatform} version policy (${verMode} • ${verRollout}% rollout)${pushNote}`);
      setVerNotifyUsers(false);
      await loadOverview(page);
    } catch (err) {
      setError(err.message || 'Could not save app version policy');
    } finally {
      setSavingMeta(false);
    }
  }

  const stats = overview?.stats || {};
  const users = overview?.users || [];
  const auditLogs = overview?.auditLogs || [];
  const pagination = overview?.pagination || { page: 0, totalPages: 1, totalElements: users.length };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  if (loading && !overview) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ marginTop: 10, color: theme.textMuted, fontWeight: '600' }}>
          Loading Admin Console...
        </Text>
      </View>
    );
  }

  const totalUsers = Number(stats.totalUsers || 0);
  const adminCount = Number(stats.adminCount || 0);
  const standardUsers = Math.max(0, totalUsers - adminCount);
  const totalTx = Number(stats.totalTransactions ?? stats.totalRecords ?? 0);
  const trackedVolume =
    Number(stats.totalExpenseVolume ?? stats.totalSpent ?? 0) +
    Number(stats.totalInvestmentVolume ?? stats.totalInvested ?? 0);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingHorizontal: padX, paddingTop: isWide ? 20 : 12, paddingBottom: 34 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => loadOverview(page)} tintColor={theme.primary} />}
    >
      {!isWide ? (
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.title, { color: theme.text }]}>Admin Console</Text>
            <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
              Users, Plans Catalog &amp; App Rollouts
            </Text>
          </View>
          <Badge label="ADMIN" tone="primary" icon="shield-checkmark" theme={theme} />
        </View>
      ) : null}

      <SegmentedControl
        options={[
          { key: 'users', label: 'Users & Audit', icon: 'people-outline' },
          { key: 'plans', label: 'Plans Catalog', icon: 'diamond-outline' },
          { key: 'rollout', label: 'App Rollout', icon: 'cloud-upload-outline' },
        ]}
        value={adminTab}
        onChange={setAdminTab}
        theme={theme}
        style={{ marginBottom: gridGap, maxWidth: isWide ? 480 : undefined }}
      />

      {error ? (
        <AlertBanner
          text={error}
          tone="error"
          onDismiss={() => setError('')}
          theme={theme}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {actionMsg ? (
        <AlertBanner
          text={actionMsg}
          tone="success"
          onDismiss={() => setActionMsg('')}
          theme={theme}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {/* Stats Grid */}
      <View style={[styles.statsGrid, { gap: gridGap, marginBottom: gridGap }]}>
        <StatTile
          label="TOTAL USERS"
          value={String(totalUsers)}
          hint={`${adminCount} Admin / ${standardUsers} User`}
          icon="people-outline"
          toneColor={theme.primary}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
        <StatTile
          label="ACTIVE ACCOUNTS"
          value={String(stats.activeUsers || 0)}
          hint="Enabled accounts"
          icon="checkmark-circle-outline"
          toneColor={theme.emerald}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
        <StatTile
          label="TOTAL RECORDS"
          value={String(totalTx)}
          hint="Across all accounts"
          icon="receipt-outline"
          toneColor={theme.indigo}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
        <StatTile
          label="TRACKED VOLUME"
          value={formatMoney(trackedVolume, settings, false)}
          hint="Expenses + Investments"
          icon="trending-up-outline"
          toneColor={theme.amber}
          theme={theme}
          style={!isWide ? { minWidth: '46%' } : undefined}
        />
      </View>

      {adminTab === 'users' ? (
        <View style={[isDesktop ? styles.bentoRow : undefined, { gap: gridGap, alignItems: 'flex-start' }]}>
          <Card theme={theme} style={isDesktop ? { flex: 1.55 } : { width: '100%' }}>
            <SectionHeader
              title={`User Directory (${pagination.totalElements ?? users.length})`}
              subtitle="Manage account roles, status, Pro grants & records"
              theme={theme}
            />

            <InputField
              placeholder="Search by name, email, or role..."
              icon="search-outline"
              value={search}
              onChangeText={setSearch}
              theme={theme}
              style={{ marginBottom: 12 }}
            />

            {filteredUsers.length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="No matching users"
                subtitle="Adjust your search filter or refresh data."
                theme={theme}
                style={{ borderWidth: 0, paddingVertical: 18 }}
              />
            ) : (
              filteredUsers.map((u, idx) => {
                const isSelf = u.uid === currentUid;
                const isAdm = u.role === 'admin';
                const isProPlan = u.subscriptionPlan && u.subscriptionPlan !== 'FREE';

                return (
                  <View
                    key={u.uid}
                    style={[
                      styles.userRow,
                      { borderColor: theme.border },
                      idx === 0 && { borderTopWidth: 0, marginTop: 0, paddingTop: 4 },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                      {u.photoUrl ? (
                        <Image source={{ uri: u.photoUrl }} style={{ width: 40, height: 40, borderRadius: 20 }} />
                      ) : (
                        <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                          <Text style={{ fontWeight: '900', color: theme.primary }}>
                            {(u.displayName || u.email || 'U')[0].toUpperCase()}
                          </Text>
                        </View>
                      )}

                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }} numberOfLines={1}>
                            {u.displayName || 'Unnamed User'}
                            {isSelf ? ' (You)' : ''}
                          </Text>
                          <Badge label={u.role.toUpperCase()} tone={isAdm ? 'primary' : 'neutral'} theme={theme} />
                          <Badge label={u.subscriptionPlan || 'FREE'} tone={isProPlan ? 'success' : 'neutral'} theme={theme} />
                          {!u.isActive ? <Badge label="DISABLED" tone="danger" theme={theme} /> : null}
                        </View>
                        <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 3 }} numberOfLines={1}>
                          {u.email} • {u.provider} • {u.txCount ?? u.recordCount ?? 0} entries
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actionsRow}>
                      <AppButton
                        title={`Make ${isAdm ? 'User' : 'Admin'}`}
                        size="sm"
                        variant="soft"
                        onPress={() =>
                          setConfirmAction({
                            title: `${isAdm ? 'Demote Admin' : 'Promote to Admin'}?`,
                            message: `Change role for ${u.email || u.displayName} to ${isAdm ? 'USER' : 'ADMIN'}?`,
                            destructive: isAdm,
                            run: () => toggleRole(u),
                          })
                        }
                        theme={theme}
                      />
                      <AppButton
                        title={`Records (${u.txCount ?? u.recordCount ?? 0})`}
                        size="sm"
                        variant="secondary"
                        onPress={() => inspectUser(u)}
                        theme={theme}
                      />
                      <AppButton
                        title={isProPlan ? 'Set Free' : 'Grant Pro'}
                        size="sm"
                        variant="soft"
                        onPress={() => toggleSubscription(u)}
                        theme={theme}
                      />
                      {!isSelf ? (
                        <AppButton
                          title={u.isActive ? 'Disable' : 'Enable'}
                          size="sm"
                          variant={u.isActive ? 'dangerSoft' : 'emerald'}
                          onPress={() =>
                            setConfirmAction({
                              title: u.isActive ? 'Disable user account?' : 'Re-enable user account?',
                              message: u.isActive
                                ? `${u.email || u.uid} will immediately lose API access.`
                                : `${u.email || u.uid} will regain full access.`,
                              destructive: u.isActive,
                              run: () => toggleStatus(u),
                            })
                          }
                          theme={theme}
                        />
                      ) : null}
                    </View>
                  </View>
                );
              })
            )}

            {(pagination.totalPages || 1) > 1 ? (
              <View style={[styles.paginationRow, { borderTopColor: theme.border }]}>
                <AppButton
                  title="Prev"
                  size="sm"
                  variant="secondary"
                  disabled={page <= 0 || loading}
                  onPress={() => setPage((p) => Math.max(0, p - 1))}
                  theme={theme}
                />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted }}>
                  Page {(pagination.page ?? page) + 1} of {pagination.totalPages}
                </Text>
                <AppButton
                  title="Next"
                  size="sm"
                  variant="secondary"
                  disabled={page + 1 >= (pagination.totalPages || 1) || loading}
                  onPress={() => setPage((p) => p + 1)}
                  theme={theme}
                />
              </View>
            ) : null}
          </Card>

          <Card theme={theme} style={isDesktop ? { flex: 0.95 } : { width: '100%', marginTop: gridGap }}>
            <SectionHeader
              title="Recent Audit Logs"
              subtitle="Authentication & role mutation trail"
              theme={theme}
            />
            {auditLogs.length === 0 ? (
              <Text style={{ fontSize: 12, color: theme.textMuted }}>No audit logs recorded yet.</Text>
            ) : (
              auditLogs.map((log, idx) => (
                <View
                  key={log.id}
                  style={[
                    styles.logRow,
                    idx < auditLogs.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>{log.action}</Text>
                    <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }} numberOfLines={2}>
                      {log.actorEmail || log.actorUid}
                      {log.summary ? ` • ${log.summary}` : ''}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textSubtle, fontVariant: ['tabular-nums'] }}>
                    {log.createdAt ? log.createdAt.slice(0, 16).replace('T', ' ') : ''}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </View>
      ) : adminTab === 'plans' ? (
        <Card theme={theme}>
          <SectionHeader
            title="Subscription Plan Catalog"
            subtitle="Edit plan pricing, descriptions & features directly from backend DB"
            theme={theme}
          />
          <View style={styles.chipRow}>
            {plans.map((p) => {
              const active = p.code === selectedPlanCode;
              return (
                <Pressable
                  key={p.code}
                  onPress={() => setSelectedPlanCode(p.code)}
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
                    {p.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
              <InputField label="Plan Name" value={planName} onChangeText={setPlanName} theme={theme} style={{ flex: 1 }} />
              <InputField label="Tagline" value={planTagline} onChangeText={setPlanTagline} theme={theme} style={{ flex: 1 }} />
            </View>
            <InputField label="Description" multiline value={planDesc} onChangeText={setPlanDesc} theme={theme} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <InputField label="Price (INR)" keyboardType="numeric" value={planPriceInr} onChangeText={setPlanPriceInr} theme={theme} style={{ flex: 1 }} />
              <InputField label="Price (USD)" keyboardType="numeric" value={planPriceUsd} onChangeText={setPlanPriceUsd} theme={theme} style={{ flex: 1 }} />
            </View>
            <InputField label="Features (one per line)" multiline value={planFeaturesText} onChangeText={setPlanFeaturesText} theme={theme} />
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Pressable onPress={() => setPlanRecommended((v) => !v)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, webCursor]}>
                <Ionicons name={planRecommended ? 'checkbox' : 'square-outline'} size={18} color={theme.primary} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>Recommended</Text>
              </Pressable>
              <Pressable onPress={() => setPlanActive((v) => !v)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, webCursor]}>
                <Ionicons name={planActive ? 'checkbox' : 'square-outline'} size={18} color={theme.emerald} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>Active in Store</Text>
              </Pressable>
            </View>
            <AppButton title="Save Plan to Catalog" variant="emerald" loading={savingMeta} onPress={savePlanCatalog} theme={theme} />
          </View>
        </Card>
      ) : (
        <Card theme={theme}>
          <SectionHeader
            title="Global App Version & Staged Rollout"
            subtitle="Control soft/force updates and percentage rollout (e.g. 10%) without hardcoding"
            theme={theme}
          />
          <Text style={[styles.label, { color: theme.textMuted }]}>Target Platform</Text>
          <View style={styles.chipRow}>
            {['all', 'android', 'ios', 'web'].map((pf) => {
              const active = verPlatform === pf;
              return (
                <Pressable
                  key={pf}
                  onPress={() => setVerPlatform(pf)}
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
                    {pf.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 12, marginTop: 12 }}>
            <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 10 }}>
              <InputField label="Latest Version" value={verLatest} onChangeText={setVerLatest} theme={theme} style={{ flex: 1 }} />
              <InputField label="Min Supported Version (Force Update below)" value={verMin} onChangeText={setVerMin} theme={theme} style={{ flex: 1 }} />
            </View>

            <View>
              <Text style={[styles.label, { color: theme.textMuted }]}>Update Mode</Text>
              <View style={styles.chipRow}>
                {['NONE', 'SOFT', 'FORCE'].map((m) => {
                  const active = verMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setVerMode(m)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.indigo : theme.surfaceAlt,
                          borderColor: active ? theme.indigo : theme.border,
                        },
                        webCursor,
                      ]}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#fff' : theme.text }}>{m}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View>
              <InputField
                label="Rollout Percentage (0 - 100%)"
                keyboardType="numeric"
                value={verRollout}
                onChangeText={setVerRollout}
                theme={theme}
              />
              <View style={[styles.chipRow, { marginTop: 8 }]}>
                {[10, 25, 50, 100].map((pct) => (
                  <Pressable
                    key={pct}
                    onPress={() => setVerRollout(String(pct))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: Number(verRollout) === pct ? theme.emeraldSoft : theme.surfaceAlt,
                        borderColor: Number(verRollout) === pct ? theme.emerald : theme.border,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: Number(verRollout) === pct ? theme.emerald : theme.textMuted }}>
                      {pct}% of users
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <InputField label="Prompt Title" value={verTitle} onChangeText={setVerTitle} theme={theme} />
            <InputField label="Prompt Message" multiline value={verMsg} onChangeText={setVerMsg} theme={theme} />
            <View>
              <InputField
                label="Direct APK Download URL (.apk) / Store Link"
                placeholder="https://github.com/<user>/<repo>/releases/download/v1.0.5/finley.apk"
                value={verUrl}
                onChangeText={setVerUrl}
                theme={theme}
              />
              <Text style={{ fontSize: 11, color: theme.textSubtle, marginTop: 4, lineHeight: 16 }}>
                Direct HTTPS .apk links (e.g. GitHub Releases) download & install inside the Android app without Play Store.
              </Text>
            </View>

            {verMode !== 'NONE' ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 12,
                  borderRadius: RADII.md,
                  borderWidth: 1,
                  borderColor: verNotifyUsers ? `${theme.primary}50` : theme.border,
                  backgroundColor: verNotifyUsers ? theme.primarySoft : theme.surfaceAlt,
                  gap: 12,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: theme.text }}>
                    Notify Users via Push Alert
                  </Text>
                  <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                    Sends a push notification to active devices on older versions.
                  </Text>
                </View>
                <Switch
                  value={verNotifyUsers}
                  onValueChange={setVerNotifyUsers}
                  trackColor={{ false: theme.border, true: theme.primary }}
                  thumbColor="#fff"
                />
              </View>
            ) : null}

            <AppButton title="Publish Rollout Policy" variant="emerald" loading={savingMeta} onPress={saveRolloutPolicy} theme={theme} />
          </View>
        </Card>
      )}

      {/* User Records BottomSheet */}
      <BottomSheet
        isOpen={Boolean(inspected)}
        onClose={() => setInspected(null)}
        title={`${inspected?.user?.displayName || inspected?.user?.email || 'User'} Records`}
        subtitle={`${inspected?.transactions?.length || 0} recent entries`}
        theme={theme}
        maxWidth={580}
      >
        {inspected?.transactions?.length ? (
          inspected.transactions.map((t, idx) => (
            <View
              key={t.id}
              style={[
                styles.logRow,
                idx < inspected.transactions.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{t.category}</Text>
                <Text style={{ fontSize: 11, color: theme.textMuted }}>
                  {t.date} • {t.merchant || t.description || t.paymentMode}
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '800',
                  color: t.type === 'Investment' ? theme.emerald : theme.text,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {formatMoney(t.myShareAmount, settings, false)}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ color: theme.textMuted, paddingVertical: 16 }}>No transactions logged yet.</Text>
        )}
      </BottomSheet>

      {/* Admin Action Confirmation Modal */}
      <ConfirmModal
        visible={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        destructive={confirmAction?.destructive}
        confirmLabel="Proceed"
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const fn = confirmAction?.run;
          setConfirmAction(null);
          fn?.();
        }}
        theme={theme}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '800' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  bentoRow: { flexDirection: 'row' },
  userRow: { borderTopWidth: 1, paddingTop: 14, marginTop: 12, gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
  },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  modalBackdrop: { flex: 1 },
  modalCard: { borderRadius: RADII.xl, borderWidth: 1, padding: 20 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, borderWidth: 1 },
});
