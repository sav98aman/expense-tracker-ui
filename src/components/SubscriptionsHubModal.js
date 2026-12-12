import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { api } from '../services/api';
import { ENV_CONFIG } from '../config/env';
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
  SegmentedControl,
  StatTile,
} from './ui/AppPrimitives';

const QUICK_PRESETS = [
  { name: 'Netflix', amount: '649', cycle: 'MONTHLY', category: 'Bills & Utilities', subCategory: 'Subscriptions' },
  { name: 'Spotify', amount: '119', cycle: 'MONTHLY', category: 'Bills & Utilities', subCategory: 'Subscriptions' },
  { name: 'YouTube Premium', amount: '149', cycle: 'MONTHLY', category: 'Bills & Utilities', subCategory: 'Subscriptions' },
  { name: 'Equity SIP', amount: '5000', cycle: 'MONTHLY', category: 'SIP - Mutual Fund', subCategory: 'Equity SIP' },
  { name: 'Gym Membership', amount: '1500', cycle: 'MONTHLY', category: 'Health', subCategory: 'Gym & Fitness' },
];

const CYCLES = ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'];

export function SubscriptionsHubModal({
  visible,
  initialTab = 'recurring',
  gateNotice = null,
  onClose,
  theme,
  data,
  onRefreshBootstrap,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [subOverview, setSubOverview] = useState(data?.subscription || null);
  const [livePlans, setLivePlans] = useState(data?.subscription?.plans || []);
  const [recurringItems, setRecurringItems] = useState(data?.recurringSubscriptions || []);
  const [recurringSummary, setRecurringSummary] = useState(data?.recurringSummary || {});
  const [provider, setProvider] = useState('RAZORPAY');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [pendingOrder, setPendingOrder] = useState(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const [confirmCancelPlan, setConfirmCancelPlan] = useState(false);
  const [rzpCheckoutOpen, setRzpCheckoutOpen] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCycle, setRecCycle] = useState('MONTHLY');
  const [recCategory, setRecCategory] = useState('Bills & Utilities');
  const [recNextDate, setRecNextDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recPaymentMode, setRecPaymentMode] = useState(data?.paymentMethods?.[0]?.name || 'UPI');
  const [recAutoLog, setRecAutoLog] = useState(true);

  const { isWide } = useResponsive();
  const settings = data?.settings || {};
  const categories = data?.categories || [];
  const paymentMethods = data?.paymentMethods || [];

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab || 'recurring');
      setBanner({ type: '', text: '' });
      setSubOverview(data?.subscription || null);
      setLivePlans(data?.subscription?.plans || []);
      setRecurringItems(data?.recurringSubscriptions || []);
      setRecurringSummary(data?.recurringSummary || {});
      refreshAll();
    }
  }, [visible, initialTab]);

  async function refreshAll() {
    try {
      const [subRes, recRes, plansRes] = await Promise.all([
        api.getSubscription(),
        api.getRecurringSubscriptions(),
        api.getPlans().catch(() => null),
      ]);
      setSubOverview(subRes);
      if (plansRes?.plans?.length) setLivePlans(plansRes.plans);
      else if (subRes?.plans?.length) setLivePlans(subRes.plans);
      setRecurringItems(recRes?.items || []);
      setRecurringSummary(recRes?.summary || {});
    } catch {
      // keep cached bootstrap values
    }
  }

  async function handleStartTrial() {
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.startProTrial();
      setSubOverview(res);
      setBanner({ type: 'ok', text: '14-day Finley Pro Trial activated!' });
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Could not start trial.' });
    } finally {
      setBusy(false);
    }
  }

  function loadRazorpayWebScript() {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return Promise.reject(new Error('Browser window unavailable'));
    }
    if (window.Razorpay) return Promise.resolve(window.Razorpay);
    const scriptUrl = ENV_CONFIG.razorpayCheckoutScriptUrl;
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${scriptUrl}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve(window.Razorpay));
        existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay SDK')));
        return;
      }
      const script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else reject(new Error('Razorpay SDK unavailable after load'));
      };
      script.onerror = () => reject(new Error('Could not load Razorpay Checkout script'));
      document.body.appendChild(script);
    });
  }

  async function launchCheckoutUi(checkout) {
    if (!checkout) return;

    const reusedNote = checkout.reusedOrder ? ' (Resumed existing pending order • date refreshed)' : '';
    if (checkout.mode === 'demo') {
      setBanner({
        type: 'ok',
        text: `${checkout.provider} sandbox order ready for ${checkout.planName}${reusedNote}. Tap "Approve Sandbox Payment" below.`,
      });
      return;
    }

    if (Platform.OS === 'web') {
      if (checkout.provider === 'RAZORPAY' && checkout.keyId && checkout.providerOrderId) {
        try {
          const RazorpayCtor = await loadRazorpayWebScript();
          // Temporarily yield RN Web Modal focus trap while Razorpay's inline overlay is active
          setRzpCheckoutOpen(true);
          const rzp = new RazorpayCtor({
            key: checkout.keyId,
            amount: String(Math.round(Number(checkout.amount || 0) * 100)),
            currency: checkout.currency || 'INR',
            name: ENV_CONFIG.appName,
            description: checkout.planName || checkout.planCode,
            order_id: checkout.providerOrderId,
            prefill: {
              name: data?.user?.displayName || `${ENV_CONFIG.appName} User`,
              email: data?.user?.email || ENV_CONFIG.fallbackUserEmail,
              contact: ENV_CONFIG.fallbackContactNumber,
            },
            config: {
              display: {
                blocks: {
                  upi_collect: {
                    name: 'Pay via UPI ID / QR',
                    instruments: [{ method: 'upi', flows: ['collect', 'intent', 'qr'] }],
                  },
                },
                sequence: ['block.upi_collect', 'card', 'netbanking', 'wallet'],
                preferences: { show_default_blocks: true },
              },
            },
            handler: async (resp) => {
              setRzpCheckoutOpen(false);
              setBusy(true);
              try {
                const res = await api.verifySubscriptionCheckout({
                  orderId: checkout.orderId,
                  providerOrderId: checkout.providerOrderId,
                  razorpayPaymentId: resp?.razorpay_payment_id,
                  razorpaySignature: resp?.razorpay_signature,
                });
                setSubOverview(res.overview);
                setPendingOrder(null);
                setBanner({
                  type: 'ok',
                  text: `${res.overview?.current?.planName || 'Pro'} membership is now ACTIVE!`,
                });
                await onRefreshBootstrap?.();
              } catch (err) {
                setBanner({ type: 'err', text: err.message || 'Payment verification failed.' });
              } finally {
                setBusy(false);
              }
            },
            modal: {
              ondismiss: () => {
                setRzpCheckoutOpen(false);
                setBanner({
                  type: 'ok',
                  text: 'Razorpay checkout paused. Click "Pay Now with Razorpay" below to resume.',
                });
              },
            },
          });
          rzp.open();
          return;
        } catch {
          setRzpCheckoutOpen(false);
          // Fallback to order card below if script blocked by browser extension
        }
      }

      setBanner({
        type: 'ok',
        text: `${checkout.provider} order ready. Tap "Open Checkout" below to complete payment.`,
      });
      return;
    }

    // Mobile (Android / iOS): open inside an in-app browser sheet & auto-verify on return
    if (checkout.checkoutUrl) {
      setBanner({
        type: 'ok',
        text: `Opening in-app ${checkout.provider} checkout...`,
      });
      try {
        await WebBrowser.openBrowserAsync(checkout.checkoutUrl, {
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
          showTitle: true,
        });
        const verified = await api
          .verifySubscriptionCheckout({
            orderId: checkout.orderId,
            providerOrderId: checkout.providerOrderId,
          })
          .catch(() => null);
        if (verified?.verified) {
          setSubOverview(verified.overview);
          setPendingOrder(null);
          setBanner({
            type: 'ok',
            text: `${verified.overview?.current?.planName || 'Pro'} membership is now ACTIVE!`,
          });
          await onRefreshBootstrap?.();
        } else {
          setBanner({
            type: 'ok',
            text: 'Returned from checkout. Tap "Verify Payment Status" if you completed payment.',
          });
        }
      } catch {
        setBanner({
          type: 'ok',
          text: 'Use the buttons below to re-open or verify your checkout.',
        });
      }
    }
  }

  async function handleStartCheckout(planCode) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const checkout = await api.createSubscriptionCheckout({
        provider,
        planCode,
        currency: provider === 'RAZORPAY' ? ENV_CONFIG.defaultCurrency : settings.Currency === 'USD' ? 'USD' : ENV_CONFIG.defaultCurrency,
      });
      setPendingOrder(checkout);
      await launchCheckoutUi(checkout);
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Checkout initialization failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyPending(demoApproved = false) {
    if (!pendingOrder) return;
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.verifySubscriptionCheckout({
        orderId: pendingOrder.orderId,
        providerOrderId: pendingOrder.providerOrderId,
        demoApproved,
      });
      setSubOverview(res.overview);
      setPendingOrder(null);
      setBanner({ type: 'ok', text: `${res.overview?.current?.planName || 'Pro'} membership is now ACTIVE!` });
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Payment not verified yet.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelMembership() {
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.cancelSubscription();
      setSubOverview(res);
      setBanner({ type: 'ok', text: 'Auto-renewal canceled. Plan remains active until period end.' });
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Could not cancel subscription.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRecurring() {
    const cleanName = recName.trim();
    const amt = Number(recAmount);
    if (!cleanName || !(amt > 0)) {
      setBanner({ type: 'err', text: 'Enter a subscription name and amount > 0.' });
      return;
    }
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const matchedCat = categories.find((c) => c.category === recCategory);
      await api.saveRecurringSubscription({
        name: cleanName,
        amount: amt,
        billingCycle: recCycle,
        category: recCategory,
        subCategory: matchedCat?.subcategories?.[0] || 'Subscriptions',
        type: matchedCat?.type || 'Expense',
        nextBillingDate: recNextDate,
        paymentMode: recPaymentMode,
        autoLog: recAutoLog,
      });
      setRecName('');
      setRecAmount('');
      setShowForm(false);
      setBanner({ type: 'ok', text: `Added recurring tracker for ${cleanName}.` });
      await refreshAll();
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Could not save recurring subscription.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleLogRecurringNow(item) {
    setBusy(true);
    try {
      const res = await api.logRecurringNow(item.id);
      setBanner({
        type: 'ok',
        text: `Logged ${item.name} (${res.loggedDate}). Next renewal: ${res.recurring?.nextBillingDate}`,
      });
      await refreshAll();
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Could not log entry.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(item) {
    setBusy(true);
    try {
      await api.updateRecurringSubscription(item.id, { active: !item.active });
      await refreshAll();
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Update failed.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRecurring(item) {
    setBusy(true);
    try {
      await api.deleteRecurringSubscription(item.id);
      setBanner({ type: 'ok', text: `Removed "${item.name}".` });
      await refreshAll();
      await onRefreshBootstrap?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message || 'Delete failed.' });
    } finally {
      setBusy(false);
    }
  }

  const current = subOverview?.current || { planCode: 'FREE', planName: 'Finley Starter', status: 'ACTIVE', isPro: false };
  const plans = livePlans?.length ? livePlans : (subOverview?.plans || []);
  const providersCfg = subOverview?.configuredProviders || {};
  const isCurrencyUsd = settings.Currency === 'USD';

  return (
    <Modal visible={visible && !rzpCheckoutOpen} transparent={isWide} animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.outerWrap,
          isWide && { backgroundColor: theme.overlay, justifyContent: 'center', alignItems: 'center', padding: 24 },
        ]}
      >
        <View
          style={[
            styles.wrap,
            { backgroundColor: theme.bg },
            isWide && {
              maxWidth: 940,
              width: '100%',
              maxHeight: '90%',
              borderRadius: RADII.xl,
              borderWidth: 1,
              borderColor: theme.border,
              overflow: 'hidden',
            },
            isWide ? theme.shadowStrong : null,
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
            <View>
              <Text style={[styles.headerTitle, { color: theme.text }]}>Subscriptions &amp; Plans</Text>
              <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '500' }}>
                Recurring Bills Auto-Logger + Finley Pro Membership
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={webCursor}>
              <Ionicons name="close-circle" size={28} color={theme.textMuted} />
            </Pressable>
          </View>

          <View style={{ paddingHorizontal: 18, paddingTop: 14 }}>
            <SegmentedControl
              options={[
                { key: 'recurring', label: `Recurring Bills (${recurringItems.length})`, icon: 'repeat-outline' },
                { key: 'membership', label: `Membership (${current.planCode})`, icon: 'diamond-outline' },
              ]}
              value={activeTab}
              onChange={setActiveTab}
              theme={theme}
            />
          </View>

          {gateNotice?.message ? (
            <AlertBanner
              text={`${gateNotice.title ? `${gateNotice.title}: ` : ''}${gateNotice.message}`}
              tone="warning"
              theme={theme}
              style={{ marginHorizontal: 18, marginTop: 10 }}
            />
          ) : null}

          {banner.text ? (
            <AlertBanner
              text={banner.text}
              tone={banner.type === 'err' ? 'error' : 'success'}
              onDismiss={() => setBanner({ type: '', text: '' })}
              theme={theme}
              style={{ marginHorizontal: 18, marginTop: 10 }}
            />
          ) : null}

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, paddingBottom: 36 }}>
            {activeTab === 'recurring' ? (
              <>
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                  <StatTile
                    label="MONTHLY BURN"
                    value={formatMoney(recurringSummary.monthlyTotal || 0, settings, false)}
                    toneColor={theme.primary}
                    theme={theme}
                  />
                  <StatTile
                    label="YEARLY EST."
                    value={formatMoney(recurringSummary.yearlyProjection || 0, settings, false)}
                    toneColor={theme.amber}
                    theme={theme}
                  />
                  <StatTile
                    label="DUE SOON"
                    value={`${(recurringSummary.dueTodayCount || 0) + (recurringSummary.upcomingCount || 0)} bills`}
                    toneColor={theme.emerald}
                    theme={theme}
                  />
                </View>

                <AppButton
                  title={showForm ? 'Close New Tracker Form' : 'Add Recurring Subscription / SIP'}
                  icon={showForm ? 'remove-circle-outline' : 'add-circle-outline'}
                  onPress={() => setShowForm((s) => !s)}
                  theme={theme}
                  style={{ marginBottom: 14 }}
                />

                {showForm ? (
                  <Card theme={theme} style={{ marginBottom: 14 }}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>Quick Presets</Text>
                    <View style={styles.chipRow}>
                      {QUICK_PRESETS.map((p) => (
                        <Pressable
                          key={p.name}
                          onPress={() => {
                            setRecName(p.name);
                            setRecAmount(p.amount);
                            setRecCycle(p.cycle);
                            setRecCategory(p.category);
                          }}
                          style={[styles.chip, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }, webCursor]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.text }}>
                            + {p.name} ({p.amount})
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <InputField
                      label="Service / Subscription Name"
                      placeholder="e.g. Netflix, Spotify, Rent, Groww SIP"
                      value={recName}
                      onChangeText={setRecName}
                      theme={theme}
                      style={{ marginTop: 12 }}
                    />

                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                      <InputField
                        label="Amount"
                        keyboardType="decimal-pad"
                        placeholder="649"
                        value={recAmount}
                        onChangeText={setRecAmount}
                        theme={theme}
                        style={{ flex: 1 }}
                      />
                      <InputField
                        label="Next Billing Date"
                        placeholder="YYYY-MM-DD"
                        value={recNextDate}
                        onChangeText={setRecNextDate}
                        theme={theme}
                        style={{ flex: 1 }}
                      />
                    </View>

                    <Text style={[styles.label, { color: theme.textMuted }]}>Billing Cycle</Text>
                    <View style={styles.chipRow}>
                      {CYCLES.map((c) => {
                        const active = recCycle === c;
                        return (
                          <Pressable
                            key={c}
                            onPress={() => setRecCycle(c)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                                borderColor: active ? theme.primary : theme.border,
                              },
                              webCursor,
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: active ? theme.primary : theme.textMuted }}>
                              {c}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={[styles.label, { color: theme.textMuted }]}>Category</Text>
                    <View style={styles.chipRow}>
                      {categories.slice(0, 8).map((cat) => {
                        const active = recCategory === cat.category;
                        return (
                          <Pressable
                            key={cat.id}
                            onPress={() => setRecCategory(cat.category)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active ? theme.primarySoft : theme.surfaceAlt,
                                borderColor: active ? theme.primary : theme.border,
                              },
                              webCursor,
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '700', color: active ? theme.primary : theme.textMuted }}>
                              {cat.icon} {cat.category}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text style={[styles.label, { color: theme.textMuted }]}>Payment Mode</Text>
                    <View style={styles.chipRow}>
                      {(paymentMethods.length ? paymentMethods.map((p) => p.name) : ['UPI', 'Card', 'NetBanking']).map((pm) => {
                        const active = recPaymentMode === pm;
                        return (
                          <Pressable
                            key={pm}
                            onPress={() => setRecPaymentMode(pm)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: active ? theme.emeraldSoft : theme.surfaceAlt,
                                borderColor: active ? theme.emerald : theme.border,
                              },
                              webCursor,
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: active ? theme.emerald : theme.textMuted }}>
                              {pm}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Pressable
                      onPress={() => setRecAutoLog((v) => !v)}
                      style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }, webCursor]}
                    >
                      <Ionicons name={recAutoLog ? 'checkbox' : 'square-outline'} size={19} color={theme.primary} />
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.text }}>
                        Auto-log to Expense Ledger on renewal date
                      </Text>
                    </Pressable>

                    <AppButton
                      title="Save Recurring Subscription"
                      variant="emerald"
                      loading={busy}
                      onPress={handleCreateRecurring}
                      theme={theme}
                      style={{ marginTop: 14 }}
                    />
                  </Card>
                ) : null}

                {recurringItems.length === 0 ? (
                  <EmptyState
                    icon="repeat-outline"
                    title="No recurring bills tracked yet"
                    subtitle="Track Netflix, Spotify, Rent, WiFi, or SIPs so Finley auto-logs them on renewal day."
                    actionLabel="Add First Subscription"
                    onAction={() => setShowForm(true)}
                    theme={theme}
                  />
                ) : (
                  <View style={isWide ? styles.twoColGrid : { gap: 10 }}>
                    {recurringItems.map((item) => {
                      const dueLabel = !item.active
                        ? 'PAUSED'
                        : item.daysUntilDue <= 0
                          ? 'DUE NOW'
                          : item.daysUntilDue <= 5
                            ? `DUE IN ${item.daysUntilDue}D`
                            : item.nextBillingDate;
                      const dueTone = !item.active
                        ? 'neutral'
                        : item.daysUntilDue <= 3
                          ? 'warning'
                          : 'success';

                      return (
                        <Card
                          key={item.id}
                          theme={theme}
                          style={[
                            isWide ? { width: '48.8%', flexGrow: 1 } : undefined,
                            {
                              borderColor: item.active && item.daysUntilDue <= 3 ? theme.amber : theme.border,
                              opacity: item.active ? 1 : 0.68,
                            },
                          ]}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text }}>{item.name}</Text>
                              <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 3 }}>
                                {item.category} • {item.billingCycle} • {item.paymentMode}
                                {item.autoLog ? ' • Auto-Log' : ''}
                              </Text>
                            </View>
                            <View style={{ alignItems: 'flex-end', gap: 4 }}>
                              <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text, fontVariant: ['tabular-nums'] }}>
                                {formatMoney(item.amount, settings, false)}
                              </Text>
                              <Badge label={dueLabel} tone={dueTone} theme={theme} />
                            </View>
                          </View>

                          <View style={styles.actionsRow}>
                            <AppButton
                              title="Log Now"
                              size="sm"
                              variant="soft"
                              disabled={busy}
                              onPress={() => handleLogRecurringNow(item)}
                              theme={theme}
                            />
                            <AppButton
                              title={item.active ? 'Pause' : 'Resume'}
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onPress={() => handleToggleActive(item)}
                              theme={theme}
                            />
                            <AppButton
                              title="Delete"
                              size="sm"
                              variant="dangerSoft"
                              disabled={busy}
                              onPress={() => setConfirmDeleteItem(item)}
                              theme={theme}
                            />
                          </View>
                        </Card>
                      );
                    })}
                  </View>
                )}
              </>
            ) : (
              <>
                <Card
                  theme={theme}
                  style={{
                    borderColor: current.isPro ? theme.emerald : theme.border,
                    marginBottom: 16,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.7 }}>
                        CURRENT MEMBERSHIP
                      </Text>
                      <Text style={{ fontSize: 20, fontWeight: '900', color: theme.text, marginTop: 3 }}>
                        {current.planName || current.planCode}
                      </Text>
                    </View>
                    <Badge label={current.status} tone={current.isPro ? 'success' : 'neutral'} theme={theme} />
                  </View>

                  {current.currentPeriodEnd ? (
                    <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 8 }}>
                      {current.cancelAtPeriodEnd ? 'Ends on ' : 'Renews / Valid until '}
                      {String(current.currentPeriodEnd).slice(0, 10)}
                      {current.provider && current.provider !== 'NONE' ? ` • via ${current.provider}` : ''}
                    </Text>
                  ) : null}

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    {!current.trialUsed && !current.isPro ? (
                      <AppButton
                        title="Start 14-Day Free Pro Trial"
                        variant="emerald"
                        size="sm"
                        disabled={busy}
                        onPress={handleStartTrial}
                        theme={theme}
                      />
                    ) : null}
                    {current.isPro && !current.cancelAtPeriodEnd ? (
                      <AppButton
                        title="Cancel Auto-Renewal"
                        variant="dangerSoft"
                        size="sm"
                        disabled={busy}
                        onPress={() => setConfirmCancelPlan(true)}
                        theme={theme}
                      />
                    ) : null}
                  </View>
                </Card>

                {pendingOrder ? (
                  <Card theme={theme} style={{ backgroundColor: theme.indigoSoft, borderColor: theme.primary, marginBottom: 16 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, flex: 1 }}>
                        Complete {pendingOrder.provider} Checkout ({pendingOrder.planName})
                      </Text>
                      {pendingOrder.reusedOrder ? (
                        <Badge label="RESUMED ORDER" tone="primary" theme={theme} />
                      ) : null}
                    </View>
                    <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 4 }}>
                      Order {pendingOrder.orderId} • {pendingOrder.currency} {pendingOrder.amount}
                      {pendingOrder.updatedAt ? ` • Updated ${String(pendingOrder.updatedAt).slice(0, 10)}` : ''}
                    </Text>
                    {pendingOrder.planDescription ? (
                      <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 4 }}>
                        {pendingOrder.planDescription}
                      </Text>
                    ) : null}
                    <View style={styles.actionsRow}>
                      {pendingOrder.mode === 'demo' ? (
                        <AppButton
                          title="Approve Sandbox Payment"
                          size="sm"
                          variant="emerald"
                          loading={busy}
                          onPress={() => handleVerifyPending(true)}
                          theme={theme}
                        />
                      ) : (
                        <>
                          <AppButton
                            title={
                              pendingOrder.provider === 'RAZORPAY'
                                ? 'Pay Now with Razorpay'
                                : 'Open Checkout'
                            }
                            size="sm"
                            variant="primary"
                            loading={busy}
                            onPress={() => {
                              if (Platform.OS === 'web' && pendingOrder.provider !== 'RAZORPAY' && pendingOrder.checkoutUrl) {
                                Linking.openURL(pendingOrder.checkoutUrl).catch(() => {});
                              } else {
                                launchCheckoutUi(pendingOrder);
                              }
                            }}
                            theme={theme}
                          />
                          <AppButton
                            title="Verify Payment Status"
                            size="sm"
                            variant="secondary"
                            loading={busy}
                            onPress={() => handleVerifyPending(false)}
                            theme={theme}
                          />
                        </>
                      )}
                    </View>
                  </Card>
                ) : null}

                <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 8 }]}>Choose Payment Gateway</Text>
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  {[
                    { key: 'RAZORPAY', title: 'Razorpay', sub: providersCfg.razorpay ? 'UPI / Cards Live' : 'UPI / Cards (Test Mode)' },
                    { key: 'STRIPE', title: 'Stripe', sub: providersCfg.stripe ? 'Global Cards Live' : 'Cards / Pay (Test Mode)' },
                  ].map((gw) => {
                    const active = provider === gw.key;
                    return (
                      <Pressable
                        key={gw.key}
                        onPress={() => setProvider(gw.key)}
                        style={[
                          styles.gwCard,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.surface,
                            borderColor: active ? theme.primary : theme.border,
                          },
                          webCursor,
                        ]}
                      >
                        <Text style={{ fontSize: 14, fontWeight: '900', color: active ? theme.primary : theme.text }}>
                          {gw.title}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textMuted, marginTop: 2 }}>
                          {gw.sub}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={isWide ? styles.plansGridWide : { gap: 12 }}>
                  {plans.map((p) => {
                    const isCurrent = current.planCode === p.code && current.isPro === (p.code !== 'FREE');
                    const priceText =
                      p.code === 'FREE'
                        ? 'Free'
                        : isCurrencyUsd
                          ? `$${p.priceUsd} / ${p.billingCycle === 'YEARLY' ? 'yr' : 'mo'}`
                          : `₹${p.priceInr} / ${p.billingCycle === 'YEARLY' ? 'yr' : 'mo'}`;
                    return (
                      <Card
                        key={p.code}
                        theme={theme}
                        style={[
                          isWide ? { flex: 1 } : undefined,
                          {
                            borderColor: p.recommended ? theme.primary : isCurrent ? theme.emerald : theme.border,
                            justifyContent: 'space-between',
                          },
                        ]}
                      >
                        <View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text }}>{p.name}</Text>
                              {p.recommended ? (
                                <Badge label="BEST VALUE" tone="primary" theme={theme} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
                              ) : null}
                            </View>
                            <Text style={{ fontSize: 16, fontWeight: '900', color: theme.primary, fontVariant: ['tabular-nums'] }}>
                              {priceText}
                            </Text>
                          </View>

                          <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 6 }}>{p.tagline}</Text>
                          {p.description && p.description !== p.tagline ? (
                            <Text style={{ fontSize: 11, color: theme.textSubtle, marginTop: 3, lineHeight: 16 }}>
                              {p.description}
                            </Text>
                          ) : null}

                          <View style={{ marginTop: 12, gap: 6 }}>
                            {(p.features || []).map((f) => (
                              <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                                <Ionicons name="checkmark-circle" size={15} color={theme.emerald} />
                                <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1 }}>{f}</Text>
                              </View>
                            ))}
                          </View>
                        </View>

                        {p.code !== 'FREE' ? (
                          <AppButton
                            title={
                              isCurrent && !current.cancelAtPeriodEnd
                                ? 'Current Active Plan'
                                : `Subscribe via ${provider === 'RAZORPAY' ? 'Razorpay' : 'Stripe'}`
                            }
                            variant={isCurrent && !current.cancelAtPeriodEnd ? 'secondary' : 'primary'}
                            disabled={busy || (isCurrent && !current.cancelAtPeriodEnd)}
                            onPress={() => handleStartCheckout(p.code)}
                            theme={theme}
                            style={{ marginTop: 16 }}
                          />
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>

      <ConfirmModal
        visible={Boolean(confirmDeleteItem)}
        title="Delete recurring tracker?"
        message={`Remove ${confirmDeleteItem?.name}? Past transactions already logged stay in your Ledger.`}
        confirmLabel="Delete Tracker"
        destructive
        onCancel={() => setConfirmDeleteItem(null)}
        onConfirm={() => {
          const target = confirmDeleteItem;
          setConfirmDeleteItem(null);
          if (target) handleDeleteRecurring(target);
        }}
        theme={theme}
      />

      <ConfirmModal
        visible={confirmCancelPlan}
        title="Cancel auto-renewal?"
        message="Your Pro benefits remain active until the end of your current billing period."
        confirmLabel="Cancel Auto-Renewal"
        destructive
        onCancel={() => setConfirmCancelPlan(false)}
        onConfirm={() => {
          setConfirmCancelPlan(false);
          handleCancelMembership();
        }}
        theme={theme}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  outerWrap: { flex: 1 },
  wrap: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '900' },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  gwCard: { flex: 1, padding: 14, borderRadius: RADII.md, borderWidth: 1.5 },
  twoColGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  plansGridWide: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
});
