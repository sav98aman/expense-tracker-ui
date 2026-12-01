import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../services/api';
import { formatMoney } from '../utils/format';

export function AdminScreen({ theme, currentUid, settings }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [inspected, setInspected] = useState(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.adminOverview();
      setOverview(res);
    } catch (err) {
      setError(err.message || 'Could not load admin dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function toggleRole(u) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    setActionMsg('');
    try {
      await api.adminSetUserRole(u.uid, nextRole);
      setActionMsg(`Updated ${u.email || u.displayName || u.uid} to ${nextRole.toUpperCase()}`);
      await loadOverview();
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
      await loadOverview();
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

  if (loading && !overview) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ marginTop: 10, color: theme.textMuted, fontWeight: '600' }}>
          Loading PostgreSQL Admin Data...
        </Text>
      </View>
    );
  }

  const stats = overview?.stats || {};
  const users = overview?.users || [];
  const auditLogs = overview?.auditLogs || [];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadOverview} tintColor={theme.primary} />}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: theme.text }]}>Admin Console</Text>
          <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '600' }}>
            PostgreSQL User Management, Roles &amp; Audit Metadata
          </Text>
        </View>
        <View style={[styles.rolePill, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="shield-checkmark" size={14} color={theme.primary} />
          <Text style={{ fontSize: 11, fontWeight: '900', color: theme.primary }}>ADMIN</Text>
        </View>
      </View>

      {error ? (
        <View style={[styles.banner, { backgroundColor: theme.roseSoft, borderColor: `${theme.rose}40` }]}>
          <Text style={{ color: theme.rose, fontSize: 12, fontWeight: '700' }}>{error}</Text>
        </View>
      ) : null}

      {actionMsg ? (
        <View style={[styles.banner, { backgroundColor: theme.emeraldSoft, borderColor: `${theme.emerald}40` }]}>
          <Text style={{ color: theme.emerald, fontSize: 12, fontWeight: '700' }}>{actionMsg}</Text>
        </View>
      ) : null}

      {/* 2x2 System Stats Grid */}
      <View style={styles.statsGrid}>
        {[
          { label: 'Total Users', val: String(stats.totalUsers || 0), sub: `${stats.adminCount || 0} Admin / ${stats.userCount || 0} User`, color: theme.primary },
          { label: 'Active Accounts', val: String(stats.activeUsers || 0), sub: 'Live in PostgreSQL', color: theme.emerald },
          { label: 'Total Records', val: String(stats.totalRecords || 0), sub: 'Across all users', color: theme.indigo },
          {
            label: 'Tracked Volume',
            val: formatMoney((stats.totalSpent || 0) + (stats.totalInvested || 0), settings, false),
            sub: 'Spent + Invested',
            color: theme.amber,
          },
        ].map((item) => (
          <View
            key={item.label}
            style={[styles.statBox, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>{item.label}</Text>
            <Text style={{ fontSize: 20, fontWeight: '900', color: item.color, marginTop: 4 }}>{item.val}</Text>
            <Text style={{ fontSize: 10, color: theme.textSubtle, marginTop: 2 }}>{item.sub}</Text>
          </View>
        ))}
      </View>

      {/* User & Role Management */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Users &amp; Role Management ({users.length})</Text>
        {users.map((u) => {
          const isSelf = u.uid === currentUid;
          const isAdm = u.role === 'admin';
          return (
            <View key={u.uid} style={[styles.userRow, { borderColor: theme.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {u.photoUrl ? (
                  <Image source={{ uri: u.photoUrl }} style={{ width: 38, height: 38, borderRadius: 19 }} />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                    <Text style={{ fontWeight: '900', color: theme.primary }}>
                      {(u.displayName || u.email || 'U')[0].toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                      {u.displayName || 'Unnamed User'}{isSelf ? ' (You)' : ''}
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 99,
                        backgroundColor: isAdm ? theme.primarySoft : theme.surfaceAlt,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '900', color: isAdm ? theme.primary : theme.textMuted }}>
                        {u.role.toUpperCase()}
                      </Text>
                    </View>
                    {!u.isActive ? (
                      <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, backgroundColor: theme.roseSoft }}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: theme.rose }}>DISABLED</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                    {u.email} • {u.provider} • {u.recordCount} entries • {u.loginCount} logins
                  </Text>
                </View>
              </View>

              <View style={styles.actionsRow}>
                <Pressable
                  style={[styles.smallBtn, { backgroundColor: theme.primarySoft }]}
                  onPress={() => toggleRole(u)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary }}>
                    Make {isAdm ? 'User' : 'Admin'}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.smallBtn, { backgroundColor: theme.surfaceAlt }]}
                  onPress={() => inspectUser(u)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>
                    Records ({u.recordCount})
                  </Text>
                </Pressable>
                {!isSelf ? (
                  <Pressable
                    style={[styles.smallBtn, { backgroundColor: u.isActive ? theme.roseSoft : theme.emeraldSoft }]}
                    onPress={() => toggleStatus(u)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: u.isActive ? theme.rose : theme.emerald }}>
                      {u.isActive ? 'Disable' : 'Enable'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {/* PostgreSQL Audit & Sign-In Logs */}
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, marginTop: 14 }, theme.shadow]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>Recent Sign-In &amp; Activity Logs</Text>
        {auditLogs.map((log) => (
          <View key={log.id} style={[styles.logRow, { borderBottomColor: theme.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>{log.action}</Text>
              <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>
                {log.actorEmail || log.actorUid}{log.summary ? ` • ${log.summary}` : ''}
              </Text>
            </View>
            <Text style={{ fontSize: 10, color: theme.textSubtle }}>
              {log.createdAt.slice(0, 19).replace('T', ' ')}
            </Text>
          </View>
        ))}
      </View>

      {/* User Records Modal */}
      <Modal visible={Boolean(inspected)} transparent animationType="slide" onRequestClose={() => setInspected(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: theme.text }}>
                {inspected?.user?.displayName || inspected?.user?.email} Records
              </Text>
              <Pressable onPress={() => setInspected(null)}>
                <Ionicons name="close" size={22} color={theme.text} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {inspected?.transactions?.length ? (
                inspected.transactions.map((t) => (
                  <View key={t.id} style={[styles.logRow, { borderBottomColor: theme.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.text }}>{t.category}</Text>
                      <Text style={{ fontSize: 11, color: theme.textMuted }}>
                        {t.date} • {t.description || t.paymentMode}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: t.type === 'Investment' ? theme.emerald : theme.text }}>
                      {formatMoney(t.myShareAmount, settings, false)}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={{ color: theme.textMuted, paddingVertical: 16 }}>No transactions logged yet.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '800' },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  banner: { padding: 10, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  statBox: { width: '48%', flexGrow: 1, borderRadius: 14, borderWidth: 1, padding: 14 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 10 },
  userRow: { borderTopWidth: 1, paddingTop: 12, marginTop: 10, gap: 8 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  logRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', padding: 14 },
  modalCard: { borderRadius: 18, borderWidth: 1, padding: 16 },
});
