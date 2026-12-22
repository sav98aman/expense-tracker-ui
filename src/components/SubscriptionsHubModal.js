import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { WebView } from 'react-native-webview';
import { api } from '../services/api';
import { ENV_CONFIG } from '../config/env';
import { formatMoney, todayIsoDate } from '../utils/format';
import { FINLEY_CHECKOUT_LOGO_URI, FINLEY_CHECKOUT_THEME_COLOR } from '../utils/checkoutBrand';
import { RADII, useResponsive, webCursor } from '../theme';
import { useWebModalBehavior } from './BottomSheet';
import { OptionDropdown } from './OptionDropdown';
import { LegalDocumentModal } from './LegalDocumentModal';
import {
  AlertBanner,
  AppButton,
  Badge,
  Card,
  ConfirmModal,
  EmptyState,
  InputField,
  StatTile,
} from './ui/AppPrimitives';
import { FinleyLogo } from './ui/FinleyLogo';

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
  onSaveCategory,
  onSavePaymentMethod,
  onRefreshBootstrap,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [subOverview, setSubOverview] = useState(data?.subscription || null);
  const [livePlans, setLivePlans] = useState(data?.subscription?.plans || []);
  const [recurringItems, setRecurringItems] = useState(data?.recurringSubscriptions || []);
  const [recurringSummary, setRecurringSummary] = useState(data?.recurringSummary || {});
  const paymentProvider = 'RAZORPAY';
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [pendingOrder, setPendingOrder] = useState(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(null);
  const [confirmCancelPlan, setConfirmCancelPlan] = useState(false);
  const [rzpCheckoutOpen, setRzpCheckoutOpen] = useState(false);
  const [gatewayWebViewOpen, setGatewayWebViewOpen] = useState(false);
  const [mobileCheckoutUrl, setMobileCheckoutUrl] = useState('');
  const [billingName, setBillingName] = useState(data?.user?.displayName || '');
  const [billingEmail, setBillingEmail] = useState(data?.user?.email || '');
  const [billingPhone, setBillingPhone] = useState(data?.user?.phoneNumber || data?.settings?.Phone || '');
  const [editingBilling, setEditingBilling] = useState(false);
  const [legalModal, setLegalModal] = useState({ visible: false, tab: 'terms', focus: null });
  const [openCouponPlan, setOpenCouponPlan] = useState('');
  const [couponDrafts, setCouponDrafts] = useState({});
  const [appliedCoupons, setAppliedCoupons] = useState({});
  const [couponFeedback, setCouponFeedback] = useState({});

  function openLegal(tab = 'terms', focus = null) {
    setLegalModal({ visible: true, tab, focus });
  }

  const [showForm, setShowForm] = useState(false);
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCycle, setRecCycle] = useState('MONTHLY');
  const [recCategory, setRecCategory] = useState('Bills & Utilities');
  const [recNextDate, setRecNextDate] = useState(() => todayIsoDate());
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
      setBillingName((prev) => prev || data?.user?.displayName || '');
      setBillingEmail((prev) => prev || data?.user?.email || '');
      setBillingPhone((prev) => prev || data?.user?.phoneNumber || data?.settings?.Phone || '');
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

  function formatExactMoney(val, isUsd = false) {
    const n = Number(val || 0);
    if (!Number.isFinite(n)) return isUsd ? '$0.00' : '₹0.00';
    const hasFraction = Math.abs(n - Math.round(n)) > 0.001;
    const formatted = n.toLocaleString('en-IN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    });
    return `${isUsd ? '$' : '₹'}${formatted}`;
  }

  function formatPerDayMoney(val, days, isUsd = false) {
    const d = Math.max(1, Number(days || 30));
    const perDay = Number(val || 0) / d;
    const sym = isUsd ? '$' : '₹';
    return `${sym}${perDay.toFixed(2)}/day`;
  }

  function resolvePlanDurationDays(p) {
    const raw = Number(p?.durationDays || 0);
    if (raw > 0) return raw;
    const cycle = String(p?.billingCycle || '').toUpperCase();
    if (cycle === 'YEARLY' || cycle === 'ANNUAL') return 365;
    if (cycle === 'HALF_YEARLY') return 180;
    if (cycle === 'QUARTERLY') return 90;
    return 30;
  }

  function handleApplyCoupon(planObj) {
    const code = String(couponDrafts[planObj.code] || '').trim().toUpperCase();
    if (!code) {
      setCouponFeedback((prev) => ({
        ...prev,
        [planObj.code]: { type: 'err', text: 'Enter a coupon code to validate.' },
      }));
      return;
    }
    const serverLabel = String(planObj.offerLabel || '').trim().toUpperCase();
    const serverDiscount = Number(planObj.discountPercent || 0);
    const offerValid = Boolean(planObj.offerValid && serverDiscount > 0);
    if (offerValid && (!serverLabel || code === serverLabel || serverLabel.includes(code))) {
      setAppliedCoupons((prev) => ({ ...prev, [planObj.code]: code }));
      setCouponFeedback((prev) => ({
        ...prev,
        [planObj.code]: {
          type: 'ok',
          text: `✓ ${serverDiscount}% discount (${code}) applied successfully.`,
        },
      }));
    } else {
      setCouponFeedback((prev) => ({
        ...prev,
        [planObj.code]: {
          type: 'err',
          text: offerValid
            ? `Coupon "${code}" is not eligible for ${planObj.name}. Active offer: ${planObj.offerLabel || `${serverDiscount}% OFF`}.`
            : `Coupon "${code}" is invalid or not active for ${planObj.name}.`,
        },
      }));
    }
  }

  function handleRemoveCoupon(planCode) {
    setAppliedCoupons((prev) => {
      const next = { ...prev };
      delete next[planCode];
      return next;
    });
    setCouponFeedback((prev) => ({ ...prev, [planCode]: null }));
    setCouponDrafts((prev) => ({ ...prev, [planCode]: '' }));
  }

  async function handleStartTrial() {
    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.startProTrial();
      setSubOverview(res);
      setBanner({ type: 'ok', text: '3-day Finley Pro Trial activated! (One-time trial)' });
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

  function formatCheckoutAmount(amountVal, currencyCode = 'INR') {
    const num = Number(amountVal || 0);
    const fixed = Number.isFinite(num) ? num.toFixed(2) : '0.00';
    const [intPart, decPart] = fixed.split('.');
    if (String(currencyCode || 'INR').toUpperCase() === 'USD') {
      return `$${Number(intPart).toLocaleString('en-US')}.${decPart}`;
    }
    return `₹${Number(intPart).toLocaleString('en-IN')}.${decPart}`;
  }

  function formatNextRenewalDate(planObj, orderObj) {
    const cycle = String(planObj?.billingCycle || (String(orderObj?.planCode || '').includes('YEAR') ? 'YEARLY' : 'MONTHLY')).toUpperCase();
    const d = new Date();
    if (cycle === 'YEARLY' || cycle === 'ANNUAL') {
      d.setFullYear(d.getFullYear() + 1);
      return `Billed every 12 months • Next renewal on ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    if (cycle === 'HALF_YEARLY') {
      d.setMonth(d.getMonth() + 6);
      return `Billed every 6 months • Next renewal on ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    if (cycle === 'QUARTERLY') {
      d.setMonth(d.getMonth() + 3);
      return `Billed every 3 months • Next renewal on ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    d.setMonth(d.getMonth() + 1);
    return `Billed monthly • Next renewal on ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }

  function validateBillingDetails() {
    const cleanName = String(billingName || '').trim() || `${ENV_CONFIG.appName} Member`;
    const cleanEmail = String(billingEmail || '').trim();
    const cleanDigits = String(billingPhone || '').replace(/[^0-9]/g, '');
    if (!cleanEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setEditingBilling(true);
      Alert.alert('Email Required', 'Please enter a valid email address in Account & Billing Details before proceeding.');
      return null;
    }
    if (cleanDigits.length < 10) {
      setEditingBilling(true);
      Alert.alert('Phone Number Required', 'Please add your 10-digit mobile number in Account & Billing Details for UPI/Card checkout prefill.');
      return null;
    }
    return { name: cleanName, email: cleanEmail, contact: cleanDigits };
  }

  async function launchGatewayPayment(checkout) {
    if (!checkout) return;
    const prefill = validateBillingDetails();
    if (!prefill) return;

    if (checkout.mode === 'demo') {
      await handleVerifyPending(true);
      return;
    }

    if (Platform.OS === 'web') {
      // If backend provides a hosted checkout URL on a different origin (e.g. approved livegmp.com/pay/* proxy),
      // open that hosted page so Razorpay validates against the approved domain instead of finley.livegmp.com.
      if (checkout.checkoutUrl && typeof window !== 'undefined') {
        try {
          const targetOrigin = new URL(checkout.checkoutUrl).origin;
          if (targetOrigin && targetOrigin !== window.location.origin) {
            const sep = checkout.checkoutUrl.includes('?') ? '&' : '?';
            const hostedUrl =
              `${checkout.checkoutUrl}${sep}name=${encodeURIComponent(prefill.name)}` +
              `&email=${encodeURIComponent(prefill.email)}` +
              `&contact=${encodeURIComponent(prefill.contact)}` +
              `&autoOpen=1`;
            window.open(hostedUrl, '_blank', 'noopener,noreferrer');
            setBanner({
              type: 'ok',
              text: 'Secure checkout opened in a new tab on the approved domain. After paying, tap "Verify Payment Status".',
            });
            return;
          }
        } catch {
          // fall through to inline Razorpay popup
        }
      }
      if (checkout.provider === 'RAZORPAY' && checkout.keyId && checkout.providerOrderId) {
        setBusy(true);
        try {
          const RazorpayCtor = await loadRazorpayWebScript();
          const rzp = new RazorpayCtor({
            key: checkout.keyId,
            amount: String(Math.round(Number(checkout.amount || 0) * 100)),
            currency: checkout.currency || 'INR',
            name: ENV_CONFIG.appName,
            description: checkout.planName || checkout.planCode,
            image: FINLEY_CHECKOUT_LOGO_URI,
            order_id: checkout.providerOrderId,
            theme: { color: FINLEY_CHECKOUT_THEME_COLOR },
            prefill: {
              name: prefill.name,
              email: prefill.email,
              contact: prefill.contact,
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
              setGatewayWebViewOpen(false);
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
                Alert.alert('Verification Failed', err.message || 'Payment verification failed.');
                setBanner({ type: 'err', text: err.message || 'Payment verification failed.' });
              } finally {
                setBusy(false);
              }
            },
            modal: {
              ondismiss: () => {
                setBusy(false);
                setBanner({
                  type: 'ok',
                  text: 'Payment paused. Tap "Pay Now" to resume or "Verify Payment Status" if debited.',
                });
              },
            },
          });
          setBusy(false);
          rzp.open();
          return;
        } catch (err) {
          setBusy(false);
          Alert.alert('Checkout Unavailable', err?.message || 'Could not open Razorpay payment gateway.');
        }
      }
      return;
    }

    if (!checkout.checkoutUrl) {
      Alert.alert('Checkout Unavailable', 'Payment gateway URL is missing. Please retry order creation.');
      return;
    }
    const sep = checkout.checkoutUrl.includes('?') ? '&' : '?';
    const urlWithPrefill =
      `${checkout.checkoutUrl}${sep}name=${encodeURIComponent(prefill.name)}` +
      `&email=${encodeURIComponent(prefill.email)}` +
      `&contact=${encodeURIComponent(prefill.contact)}` +
      `&autoOpen=1`;
    setMobileCheckoutUrl(urlWithPrefill);
    setGatewayWebViewOpen(true);
  }

  async function launchCheckoutUi(checkout) {
    if (!checkout) return;
    setGatewayWebViewOpen(false);
    if (checkout.checkoutUrl) {
      setMobileCheckoutUrl(checkout.checkoutUrl);
    }
    setRzpCheckoutOpen(true);
  }

  async function handleStartCheckout(planOrCode, forceNewOrder = false) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const planCode = typeof planOrCode === 'string' ? planOrCode : planOrCode?.code;
    const planObj =
      (typeof planOrCode === 'object' && planOrCode) ||
      plans.find((x) => x.code === planCode);
    const currencyCode = isCurrencyUsd ? 'USD' : (ENV_CONFIG.defaultCurrency || 'INR');
    const expectedAmount =
      planObj != null
        ? Number(currencyCode === 'USD' ? planObj.priceUsd : planObj.priceInr)
        : undefined;
    const expectedDiscountPercent =
      planObj != null ? Number(planObj.discountPercent || 0) : undefined;

    setBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const checkout = await api.createSubscriptionCheckout({
        provider: paymentProvider,
        planCode,
        currency: currencyCode,
        expectedAmount,
        expectedDiscountPercent,
        ...(forceNewOrder ? { forceNewOrder: true } : {}),
      });
      if (checkout?.alreadyPaid) {
        setSubOverview(checkout.overview);
        setPendingOrder(null);
        await refreshAll();
        await onRefreshBootstrap?.();
        setBanner({ type: 'ok', text: 'Your Finley Pro membership is now active!' });
        Alert.alert('Membership Active', 'Your recent payment succeeded and your membership is active.');
        return;
      }
      setPendingOrder(checkout);
      await launchCheckoutUi(checkout);
    } catch (err) {
      const errCode = String(err?.code || '');
      if (errCode === 'ORDER_ALREADY_PAID') {
        setRzpCheckoutOpen(false);
        setGatewayWebViewOpen(false);
        setMobileCheckoutUrl('');
        setPendingOrder(null);
        await refreshAll();
        await onRefreshBootstrap?.();
        setBanner({ type: 'ok', text: err?.message || 'Your Finley Pro membership is now active!' });
        Alert.alert('Membership Active', err?.message || 'Your Finley Pro membership is now active!');
        return;
      }
      setRzpCheckoutOpen(false);
      setGatewayWebViewOpen(false);
      setMobileCheckoutUrl('');
      const msg = err?.message || 'Checkout initialization failed.';
      if (errCode.includes('PRICE') || errCode.includes('OFFER')) {
        refreshAll();
      }
      Alert.alert('Checkout Error', msg);
      setBanner({ type: 'err', text: msg });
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
      setRzpCheckoutOpen(false);
      setGatewayWebViewOpen(false);
      setMobileCheckoutUrl('');
      setBanner({ type: 'ok', text: `${res.overview?.current?.planName || 'Pro'} membership is now ACTIVE!` });
      await onRefreshBootstrap?.();
    } catch (err) {
      const errCode = String(err?.code || '');
      const msg = err?.message || 'Payment not verified yet.';
      if (errCode === 'ORDER_EXPIRED' || err?.status === 410) {
        setPendingOrder(null);
        setGatewayWebViewOpen(false);
        setMobileCheckoutUrl('');
        setRzpCheckoutOpen(false);
      }
      if (rzpCheckoutOpen) Alert.alert('Payment Status', msg);
      setBanner({ type: 'err', text: msg });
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
  const isCurrencyUsd = settings.Currency === 'USD';

  useWebModalBehavior(Boolean(visible && !rzpCheckoutOpen && !legalModal.visible), onClose);
  useWebModalBehavior(Boolean(rzpCheckoutOpen && pendingOrder && !legalModal.visible), () => {
    if (gatewayWebViewOpen) {
      setGatewayWebViewOpen(false);
    } else {
      setRzpCheckoutOpen(false);
      setMobileCheckoutUrl('');
    }
  });

  return (
    <>
    <Modal
      visible={visible && !rzpCheckoutOpen}
      transparent={isWide}
      animationType={isWide ? 'fade' : 'slide'}
      onRequestClose={() => {
        if (legalModal.visible) {
          setLegalModal((s) => ({ ...s, visible: false }));
        } else {
          onClose();
        }
      }}
    >
      <SafeAreaView
        edges={isWide ? [] : ['top', 'bottom']}
        style={[
          styles.outerWrap,
          !isWide && { backgroundColor: theme.surface },
          isWide && { backgroundColor: theme.overlay, justifyContent: 'center', alignItems: 'center', padding: 24 },
        ]}
      >
        {isWide ? <Pressable style={StyleSheet.absoluteFill} onPress={onClose} /> : null}
        <View
          style={[
            styles.wrap,
            { backgroundColor: theme.bg },
            isWide && {
              maxWidth: 1080,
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
          {/* Header with Back Navigation */}
          <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onClose?.();
                }}
                hitSlop={10}
                style={({ hovered }) => [
                  styles.backBtn,
                  {
                    backgroundColor: hovered ? theme.surfaceHover : theme.surfaceAlt,
                    borderColor: theme.border,
                  },
                  webCursor,
                ]}
              >
                <Ionicons name="arrow-back" size={18} color={theme.text} />
              </Pressable>
              <FinleyLogo size={26} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
                  {activeTab === 'membership' ? 'Membership & Plans' : 'Recurring Bills & SIPs'}
                </Text>
                <Text style={{ fontSize: 12, color: theme.textMuted, fontWeight: '500' }} numberOfLines={1}>
                  {activeTab === 'membership'
                    ? 'Finley Starter & Finley Pro Plans'
                    : 'Auto-log monthly bills, EMIs & SIP reminders'}
                </Text>
              </View>
            </View>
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
                    label="MONTHLY"
                    value={formatMoney(recurringSummary.monthlyTotal || 0, settings, false)}
                    toneColor={theme.primary}
                    theme={theme}
                  />
                  <StatTile
                    label="YEARLY"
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

                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                      <OptionDropdown
                        inline
                        label="Category"
                        kind="category"
                        value={recCategory}
                        placeholder="Select category"
                        options={categories.map((cat) => ({
                          key: cat.category,
                          label: cat.category,
                          icon: cat.icon,
                          badgeLabel: cat.type === 'Investment' ? 'Invest' : 'Debit',
                          badgeTone: cat.type === 'Investment' ? 'success' : 'neutral',
                        }))}
                        onSelect={(val) => setRecCategory(val)}
                        onCreateCustom={
                          onSaveCategory
                            ? async ({ category: catName, type: catType, subcategories: subs = [] }) => {
                                const saved = await onSaveCategory({
                                  category: catName,
                                  type: catType,
                                  subcategories: subs,
                                });
                                setRecCategory(saved.category);
                                return saved.category;
                              }
                            : undefined
                        }
                        theme={theme}
                        style={{ flex: 1.15, minWidth: 0 }}
                      />

                      <OptionDropdown
                        inline
                        label="Payment Mode"
                        kind="payment"
                        value={recPaymentMode}
                        placeholder="Select mode"
                        options={(paymentMethods.length ? paymentMethods.map((p) => p.name) : ['UPI', 'Card', 'NetBanking']).map((pm) => ({
                          key: pm,
                          label: pm,
                        }))}
                        onSelect={(val) => setRecPaymentMode(val)}
                        onCreateCustom={
                          onSavePaymentMethod
                            ? async ({ name }) => {
                                const saved = await onSavePaymentMethod({ name });
                                setRecPaymentMode(saved.name);
                                return saved.name;
                              }
                            : undefined
                        }
                        theme={theme}
                        style={{ flex: 1, minWidth: 0 }}
                      />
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
                        title="Start 3-Day Free Pro Trial"
                        variant="emerald"
                        size="sm"
                        disabled={busy}
                        onPress={handleStartTrial}
                        theme={theme}
                      />
                    ) : !current.isPro && current.trialUsed ? (
                      <Text style={{ fontSize: 11.5, color: theme.textMuted, fontWeight: '600', alignSelf: 'center' }}>
                        One-time 3-day free trial already used on this account.
                      </Text>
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
                            title="Continue Payment"
                            size="sm"
                            variant="primary"
                            loading={busy}
                            onPress={() => launchCheckoutUi(pendingOrder)}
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

                {/* Per-Day Value Banner (computed dynamically from live backend plans — no per-month pricing) */}
                {(() => {
                  const monthlyP = plans.find((x) => x.code === 'PRO_MONTHLY');
                  const yearlyP = plans.find((x) => x.code === 'PRO_YEARLY');
                  if (!monthlyP || !yearlyP) return null;
                  const mDays = resolvePlanDurationDays(monthlyP);
                  const yDays = resolvePlanDurationDays(yearlyP);
                  const mTotal = Number(isCurrencyUsd ? monthlyP.priceUsd : monthlyP.priceInr);
                  const yTotal = Number(isCurrencyUsd ? yearlyP.priceUsd : yearlyP.priceInr);
                  const mPerDay = mDays > 0 ? mTotal / mDays : 0;
                  const yPerDay = yDays > 0 ? yTotal / yDays : 0;
                  const savePct = mPerDay > 0 ? Math.max(0, Math.round(((mPerDay - yPerDay) / mPerDay) * 100)) : 0;
                  const sym = isCurrencyUsd ? '$' : '₹';
                  return (
                    <View
                      style={{
                        borderRadius: RADII.lg,
                        borderWidth: 1,
                        borderColor: theme.primary,
                        backgroundColor: theme.primarySoft,
                        padding: 13,
                        marginBottom: 14,
                        gap: 5,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name="sparkles" size={14} color={theme.primary} />
                          <Text style={{ fontSize: 12, fontWeight: '900', color: theme.primary, letterSpacing: 0.4 }}>
                            BEST DAILY VALUE
                          </Text>
                        </View>
                        {savePct > 0 ? (
                          <Badge label={`SAVE ${savePct}% / DAY`} tone="success" theme={theme} />
                        ) : null}
                      </View>
                      <Text style={{ fontSize: 12.5, color: theme.text, lineHeight: 18 }}>
                        Finley Annual costs just{' '}
                        <Text style={{ fontWeight: '900', color: theme.primary }}>
                          {sym}{yPerDay.toFixed(2)}/day
                        </Text>{' '}
                        vs <Text style={{ fontWeight: '700' }}>{sym}{mPerDay.toFixed(2)}/day</Text> on the 30-day plan — exact total shown before checkout.
                      </Text>
                    </View>
                  );
                })()}

                {/* Paid Plan Cards (Per-day primary highlight, NO per-month pricing) */}
                <View style={isWide ? styles.plansGridWide : { gap: 12 }}>
                  {plans
                    .filter((p) => p.code !== 'FAMILY_YEARLY' && p.active !== false)
                    .map((p) => {
                      const isCurrent = current.planCode === p.code && current.isPro === (p.code !== 'FREE');
                      const isFree = p.code === 'FREE';
                      const isRecommended = Boolean(p.recommended || p.code === 'PRO_YEARLY');
                      const days = resolvePlanDurationDays(p);
                      const basePrice = Number(isCurrencyUsd ? (p.basePriceUsd ?? p.priceUsd) : (p.basePriceInr ?? p.priceInr));
                      const finalPrice = Number(isCurrencyUsd ? p.priceUsd : p.priceInr);
                      const hasOffer = Boolean(!isFree && p.offerValid && Number(p.discountPercent || 0) > 0 && basePrice > finalPrice);
                      const discountAmt = hasOffer ? Math.max(0, basePrice - finalPrice) : 0;
                      const isCouponRemoved = appliedCoupons[p.code] === '__REMOVED__';
                      const displayFinal = hasOffer && !isCouponRemoved ? finalPrice : basePrice;
                      const dailyRateText = !isFree && displayFinal > 0 ? formatPerDayMoney(displayFinal, days, isCurrencyUsd) : '';
                      const couponOpen = openCouponPlan === p.code;
                      const fb = couponFeedback[p.code];

                      return (
                        <Card
                          key={p.code}
                          theme={theme}
                          style={[
                            isWide ? { flexGrow: 1, flexBasis: '31%', minWidth: 270 } : undefined,
                            {
                              borderWidth: isRecommended ? 2 : 1,
                              borderColor: isRecommended
                                ? theme.primary
                                : isCurrent
                                  ? theme.emerald
                                  : theme.border,
                              backgroundColor: isRecommended ? '#F7FCF9' : theme.surface,
                              justifyContent: 'space-between',
                            },
                          ]}
                        >
                          <View>
                            {/* 1. Plan Name + 2. Badges */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                              <Text style={{ fontSize: 15, fontWeight: '900', color: theme.text, flex: 1, letterSpacing: 0.2 }}>
                                {p.name.toUpperCase()}
                              </Text>
                              {isRecommended ? (
                                <Badge label="RECOMMENDED" tone="primary" theme={theme} />
                              ) : null}
                            </View>

                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                              {hasOffer && !isCouponRemoved ? (
                                <Badge
                                  label={`SAVE ${p.discountPercent}%`}
                                  tone="success"
                                  theme={theme}
                                />
                              ) : null}
                              {hasOffer && !isCouponRemoved && p.offerLabel ? (
                                <Badge label={p.offerLabel} tone="info" theme={theme} />
                              ) : null}
                              {isCurrent ? (
                                <Badge label="ACTIVE" tone="success" theme={theme} />
                              ) : null}
                            </View>

                            {/* 3. Original Price Strikethrough */}
                            {isFree ? (
                              <Text style={{ fontSize: 28, fontWeight: '900', color: theme.text, marginTop: 12 }}>
                                Free
                              </Text>
                            ) : (
                              <View style={{ marginTop: 12 }}>
                                {hasOffer && !isCouponRemoved ? (
                                  <Text style={{ fontSize: 12, color: theme.textSubtle, textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>
                                    Original price: {formatExactMoney(basePrice, isCurrencyUsd)}
                                  </Text>
                                ) : null}

                                {/* 4. Discounted Total Price */}
                                <Text
                                  style={{
                                    fontSize: 28,
                                    fontWeight: '900',
                                    color: theme.text,
                                    fontVariant: ['tabular-nums'],
                                    marginTop: hasOffer && !isCouponRemoved ? 2 : 0,
                                  }}
                                >
                                  {formatExactMoney(displayFinal, isCurrencyUsd)}
                                </Text>

                                {/* 5. Prominent Daily Price Highlight */}
                                <View
                                  style={{
                                    alignSelf: 'flex-start',
                                    marginTop: 6,
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                    borderRadius: 99,
                                    backgroundColor: theme.emeraldSoft,
                                    borderWidth: 1,
                                    borderColor: `${theme.emerald}28`,
                                  }}
                                >
                                  <Text style={{ fontSize: 14, fontWeight: '900', color: theme.emerald, fontVariant: ['tabular-nums'] }}>
                                    {dailyRateText}
                                  </Text>
                                </View>

                                {/* 6. Billing Disclosure */}
                                <Text style={{ fontSize: 11.5, color: theme.textMuted, marginTop: 8, fontWeight: '600' }}>
                                  Billed as {formatExactMoney(displayFinal, isCurrencyUsd)} for {days} days.
                                </Text>
                              </View>
                            )}

                            <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 8, lineHeight: 17 }}>
                              {isRecommended
                                ? 'Get the best value with a full year of Finley Plus.'
                                : p.tagline}
                            </Text>

                            {/* Features List */}
                            <View style={{ marginTop: 12, gap: 6 }}>
                              {(p.features || []).map((f) => (
                                <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                                  <Ionicons name="checkmark-circle" size={15} color={theme.emerald} />
                                  <Text style={{ fontSize: 12, color: theme.textMuted, flex: 1 }}>{f}</Text>
                                </View>
                              ))}
                            </View>

                            {/* 7. Expandable Coupon Section */}
                            {!isFree ? (
                              <View style={{ marginTop: 12 }}>
                                <Pressable
                                  onPress={() => setOpenCouponPlan(couponOpen ? '' : p.code)}
                                  style={[{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4 }, webCursor]}
                                >
                                  <Ionicons name="pricetag-outline" size={14} color={theme.primary} />
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary }}>
                                    {couponOpen ? 'Hide coupon' : 'Apply coupon'}
                                  </Text>
                                </Pressable>

                                {couponOpen ? (
                                  <View
                                    style={{
                                      marginTop: 6,
                                      padding: 10,
                                      borderRadius: RADII.md,
                                      backgroundColor: theme.surfaceAlt,
                                      borderWidth: 1,
                                      borderColor: theme.border,
                                      gap: 8,
                                    }}
                                  >
                                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                                      <TextInput
                                        value={couponDrafts[p.code] ?? ''}
                                        onChangeText={(txt) =>
                                          setCouponDrafts((prev) => ({ ...prev, [p.code]: txt }))
                                        }
                                        placeholder={hasOffer && p.offerLabel ? `e.g. ${p.offerLabel}` : 'Enter coupon code'}
                                        placeholderTextColor={theme.textSubtle}
                                        autoCapitalize="characters"
                                        style={{
                                          flex: 1,
                                          minWidth: 0,
                                          paddingHorizontal: 10,
                                          paddingVertical: 8,
                                          borderRadius: 10,
                                          borderWidth: 1,
                                          borderColor: theme.border,
                                          backgroundColor: theme.surface,
                                          color: theme.text,
                                          fontSize: 12.5,
                                          fontWeight: '700',
                                        }}
                                      />
                                      <AppButton
                                        title="Apply"
                                        size="sm"
                                        variant="primary"
                                        onPress={() => handleApplyCoupon(p)}
                                        theme={theme}
                                      />
                                    </View>

                                    {fb?.text ? (
                                      <Text
                                        style={{
                                          fontSize: 11.5,
                                          fontWeight: '700',
                                          color: fb.type === 'ok' ? theme.emerald : theme.rose,
                                        }}
                                      >
                                        {fb.text}
                                      </Text>
                                    ) : null}

                                    {hasOffer && !isCouponRemoved ? (
                                      <View style={{ gap: 2 }}>
                                        <Text style={{ fontSize: 11, color: theme.textMuted }}>
                                          Original price: {formatExactMoney(basePrice, isCurrencyUsd)}
                                        </Text>
                                        <Text style={{ fontSize: 11, color: theme.emerald, fontWeight: '700' }}>
                                          Discount: -{formatExactMoney(discountAmt, isCurrencyUsd)} ({p.discountPercent}%)
                                        </Text>
                                        <Text style={{ fontSize: 11.5, color: theme.text, fontWeight: '900' }}>
                                          Final price: {formatExactMoney(finalPrice, isCurrencyUsd)} • Only {dailyRateText}
                                        </Text>
                                        {appliedCoupons[p.code] && appliedCoupons[p.code] !== '__REMOVED__' ? (
                                          <Pressable
                                            onPress={() => handleRemoveCoupon(p.code)}
                                            style={[{ alignSelf: 'flex-start', marginTop: 4 }, webCursor]}
                                          >
                                            <Text style={{ fontSize: 11, fontWeight: '800', color: theme.rose, textDecorationLine: 'underline' }}>
                                              Remove coupon
                                            </Text>
                                          </Pressable>
                                        ) : null}
                                      </View>
                                    ) : null}
                                  </View>
                                ) : null}
                              </View>
                            ) : null}
                          </View>

                          {/* 8. Subscription CTA */}
                          {!isFree ? (
                            <AppButton
                              title={
                                isCurrent && !current.cancelAtPeriodEnd
                                  ? 'Current Active Plan'
                                  : `Get Finley Plus — ${formatExactMoney(finalPrice, isCurrencyUsd)}`
                              }
                              variant={isCurrent && !current.cancelAtPeriodEnd ? 'secondary' : 'primary'}
                              disabled={busy || (isCurrent && !current.cancelAtPeriodEnd)}
                              onPress={() => handleStartCheckout(p)}
                              theme={theme}
                              style={{ marginTop: 14 }}
                            />
                          ) : null}
                        </Card>
                      );
                    })}
                </View>

                {/* Finley Family Plan — Coming Soon (separate card, no coupon or active purchase flow) */}
                {(() => {
                  const fam = plans.find((x) => x.code === 'FAMILY_YEARLY');
                  const famPrice = Number(isCurrencyUsd ? (fam?.basePriceUsd ?? fam?.priceUsd ?? 29) : (fam?.basePriceInr ?? fam?.priceInr ?? 1999));
                  return (
                    <Card
                      theme={theme}
                      style={{
                        marginTop: 14,
                        borderColor: theme.border,
                        backgroundColor: theme.surfaceAlt,
                        opacity: 0.92,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                            <Text style={{ fontSize: 16, fontWeight: '900', color: theme.text }}>
                              {fam?.name || 'Finley Family'}
                            </Text>
                            <Badge label="COMING SOON" tone="warning" theme={theme} />
                          </View>
                          <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 5, lineHeight: 17 }}>
                            Shared household expense tracking, combined family budgets, and multi-member insights for up to 5 members.
                          </Text>
                        </View>
                        <Text style={{ fontSize: 15, fontWeight: '800', color: theme.textMuted, fontVariant: ['tabular-nums'] }}>
                          {formatExactMoney(famPrice, isCurrencyUsd)}/yr
                        </Text>
                      </View>
                      <AppButton
                        title="Coming Soon"
                        variant="secondary"
                        disabled
                        theme={theme}
                        style={{ marginTop: 12 }}
                      />
                    </Card>
                  );
                })()}

                {/* Responsive Feature Comparison Table */}
                <Card theme={theme} style={{ marginTop: 14 }}>
                  <Text style={{ fontSize: 14, fontWeight: '900', color: theme.text, marginBottom: 10 }}>
                    Plan Feature Comparison
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ minWidth: 460 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingBottom: 8,
                          borderBottomWidth: 1,
                          borderBottomColor: theme.border,
                        }}
                      >
                        <Text style={{ width: 220, fontSize: 10.5, fontWeight: '800', color: theme.textMuted, letterSpacing: 0.6 }}>
                          FEATURE
                        </Text>
                        {['FREE', 'PLUS', 'FAMILY'].map((col) => (
                          <Text
                            key={col}
                            style={{ width: 80, textAlign: 'center', fontSize: 10.5, fontWeight: '900', color: col === 'PLUS' ? theme.primary : theme.textMuted, letterSpacing: 0.6 }}
                          >
                            {col}
                          </Text>
                        ))}
                      </View>
                      {[
                        { label: 'Manual Expense & Budget Tracking', free: true, plus: true, family: true },
                        { label: 'Auto Bank SMS Capture & Dedup', free: false, plus: true, family: true },
                        { label: 'Unlimited Categories & Sub-Categories', free: false, plus: true, family: true },
                        { label: 'Unlimited Recurring Bills & SIPs', free: false, plus: true, family: true },
                        { label: 'Deep Analytics, PDF & Excel Export', free: false, plus: true, family: true },
                        { label: 'Shared Household (up to 5 members)', free: false, plus: false, family: 'Soon' },
                      ].map((row, idx) => (
                        <View
                          key={row.label}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingVertical: 8,
                            borderTopWidth: idx === 0 ? 0 : 1,
                            borderTopColor: theme.border,
                          }}
                        >
                          <Text style={{ width: 220, fontSize: 12, fontWeight: '600', color: theme.text }}>
                            {row.label}
                          </Text>
                          {[row.free, row.plus, row.family].map((cell, cIdx) => (
                            <View key={cIdx} style={{ width: 80, alignItems: 'center' }}>
                              {cell === true ? (
                                <Ionicons name="checkmark-circle" size={16} color={theme.emerald} />
                              ) : cell === false ? (
                                <Ionicons name="remove-outline" size={16} color={theme.textSubtle} />
                              ) : (
                                <Text style={{ fontSize: 10.5, fontWeight: '800', color: theme.amber }}>{cell}</Text>
                              )}
                            </View>
                          ))}
                        </View>
                      ))}
                    </View>
                  </ScrollView>
                </Card>

                <View
                  style={{
                    marginTop: 14,
                    padding: 13,
                    borderRadius: RADII.md,
                    backgroundColor: theme.surfaceAlt,
                    borderWidth: 1,
                    borderColor: theme.border,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="alert-circle-outline" size={15} color={theme.amber} />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.text }}>
                      Non-Refundable Subscription Billing
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11.5, color: theme.textMuted, lineHeight: 17 }}>
                    All paid Finley Pro subscriptions are non-refundable once activated (verified duplicate debits excepted). Review{' '}
                    <Text
                      onPress={() => openLegal('terms', 'billing')}
                      style={{ fontWeight: '800', color: theme.primary, textDecorationLine: 'underline' }}
                    >
                      Terms &amp; Billing Policy
                    </Text>{' '}
                    and{' '}
                    <Text
                      onPress={() => openLegal('privacy')}
                      style={{ fontWeight: '800', color: theme.primary, textDecorationLine: 'underline' }}
                    >
                      Privacy Policy
                    </Text>{' '}
                    (A4 document).
                  </Text>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>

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
      <LegalDocumentModal
        visible={legalModal.visible && visible && !rzpCheckoutOpen}
        initialTab={legalModal.tab}
        focusSection={legalModal.focus}
        onClose={() => setLegalModal((s) => ({ ...s, visible: false }))}
        theme={theme}
        asPortalOverlay
      />
    </Modal>
    <Modal
      visible={Boolean(rzpCheckoutOpen && pendingOrder)}
      animationType="slide"
      onRequestClose={() => {
        if (legalModal.visible) {
          setLegalModal((s) => ({ ...s, visible: false }));
        } else if (gatewayWebViewOpen) {
          setGatewayWebViewOpen(false);
        } else {
          setRzpCheckoutOpen(false);
          setMobileCheckoutUrl('');
        }
      }}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top', 'bottom']}>
        <StatusBar style="dark" backgroundColor={theme.surface} />
        {/* Top Checkout Bar */}
        <View
          style={{
            minHeight: 56,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
            backgroundColor: theme.surface,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              onPress={() => {
                if (gatewayWebViewOpen) {
                  setGatewayWebViewOpen(false);
                } else {
                  setRzpCheckoutOpen(false);
                  setMobileCheckoutUrl('');
                }
              }}
              hitSlop={10}
              style={[
                {
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: theme.surfaceAlt,
                  borderWidth: 1,
                  borderColor: theme.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                webCursor,
              ]}
            >
              <Ionicons name="arrow-back" size={18} color={theme.text} />
            </Pressable>
            <FinleyLogo size={28} />
            <View>
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
                {gatewayWebViewOpen ? 'Payment Checkout' : 'Secure Checkout'}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '600' }}>
                {pendingOrder?.orderId ? `Order ${pendingOrder.orderId}` : `${ENV_CONFIG.appName} Pro Membership`}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99, backgroundColor: theme.emeraldSoft, borderWidth: 1, borderColor: `${theme.emerald}35` }}>
            <Ionicons name="lock-closed" size={12} color={theme.emerald} />
            <Text style={{ color: theme.emerald, fontSize: 10, fontWeight: '800' }}>SSL</Text>
          </View>
        </View>

        {gatewayWebViewOpen && mobileCheckoutUrl ? (
          <WebView
            source={{ uri: mobileCheckoutUrl }}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            javaScriptCanOpenWindowsAutomatically
            allowsInlineMediaPlayback
            startInLoadingState
            style={{ flex: 1, backgroundColor: theme.bg }}
            onMessage={(event) => {
              try {
                const payload = JSON.parse(event?.nativeEvent?.data || '{}');
                if (payload?.type === 'RAZORPAY_VERIFIED' && payload?.ok) {
                  handleVerifyPending(false);
                } else if (payload?.type === 'RAZORPAY_FAILED') {
                  setGatewayWebViewOpen(false);
                  const reason = payload?.reason || 'Payment could not be completed. Try again or start a fresh order.';
                  setBanner({ type: 'err', text: reason });
                  Alert.alert('Payment Not Completed', reason);
                } else if (payload?.type === 'RAZORPAY_DISMISSED') {
                  setGatewayWebViewOpen(false);
                }
              } catch {
                // Ignore non-JSON messages
              }
            }}
            onShouldStartLoadWithRequest={({ url }) => {
              if (!url || /^(about:blank|https?:|data:|blob:)/i.test(url)) return true;
              Linking.openURL(url).catch(() => {});
              return false;
            }}
            renderLoading={() => (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
                <ActivityIndicator size="small" color={theme.primary} />
                <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 10 }}>Opening secure payment gateway…</Text>
              </View>
            )}
          />
        ) : (
          (() => {
            const selectedPlan = plans.find((p) => p.code === pendingOrder?.planCode) || {};
            const formattedTotal = formatCheckoutAmount(pendingOrder?.amount || 0, pendingOrder?.currency || 'INR');
            const planBadge = String(pendingOrder?.planName || pendingOrder?.planCode || 'FINLEY PRO').toUpperCase();
            const keyBenefits = (selectedPlan.features || [
              'Unlimited SMS & manual expense auto-tracking',
              'Deep Analytics Studio, Payday Spike & XIRR simulator',
              'Automated recurring bills, SIP alerts & priority backup',
            ]).slice(0, 3);
            const cleanDigits = String(billingPhone || '').replace(/[^0-9]/g, '');

            return (
              <>
                <ScrollView
                  style={{ flex: 1, backgroundColor: theme.bg }}
                  contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 14 }}
                  showsVerticalScrollIndicator={false}
                >
                  {/* 1. Account & Billing Details Card */}
                  <View style={[styles.checkoutCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Ionicons name="person-circle-outline" size={18} color={theme.primary} />
                        <Text style={{ color: theme.text, fontSize: 14, fontWeight: '800' }}>
                          Account &amp; Billing Details
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => setEditingBilling((v) => !v)}
                        hitSlop={8}
                        style={webCursor}
                      >
                        <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                          {editingBilling ? 'Done' : 'Edit'}
                        </Text>
                      </Pressable>
                    </View>

                    {editingBilling ? (
                      <View style={{ gap: 10 }}>
                        <View>
                          <Text style={[styles.checkoutLabel, { color: theme.textMuted }]}>FULL NAME</Text>
                          <TextInput
                            value={billingName}
                            onChangeText={setBillingName}
                            placeholder="Your full name"
                            placeholderTextColor={theme.textSubtle}
                            style={[styles.checkoutInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                          />
                        </View>
                        <View>
                          <Text style={[styles.checkoutLabel, { color: theme.textMuted }]}>EMAIL ADDRESS</Text>
                          <TextInput
                            value={billingEmail}
                            onChangeText={setBillingEmail}
                            placeholder="name@example.com"
                            placeholderTextColor={theme.textSubtle}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            style={[styles.checkoutInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                          />
                        </View>
                        <View>
                          <Text style={[styles.checkoutLabel, { color: theme.textMuted }]}>PHONE NUMBER (FOR UPI / GATEWAY PREFILL)</Text>
                          <TextInput
                            value={billingPhone}
                            onChangeText={setBillingPhone}
                            placeholder="10-digit mobile number"
                            placeholderTextColor={theme.textSubtle}
                            keyboardType="phone-pad"
                            style={[styles.checkoutInput, { backgroundColor: theme.surfaceAlt, borderColor: theme.border, color: theme.text }]}
                          />
                        </View>
                      </View>
                    ) : (
                      <View style={{ gap: 8 }}>
                        <View style={styles.checkoutDetailRow}>
                          <Text style={[styles.checkoutDetailKey, { color: theme.textMuted }]}>Name</Text>
                          <Text style={[styles.checkoutDetailVal, { color: theme.text }]} numberOfLines={1}>
                            {billingName?.trim() || `${ENV_CONFIG.appName} Member`}
                          </Text>
                        </View>
                        <View style={styles.checkoutDetailRow}>
                          <Text style={[styles.checkoutDetailKey, { color: theme.textMuted }]}>Email</Text>
                          <Text style={[styles.checkoutDetailVal, { color: theme.text }]} numberOfLines={1}>
                            {billingEmail?.trim() || 'Tap Edit to add email'}
                          </Text>
                        </View>
                        <View style={styles.checkoutDetailRow}>
                          <Text style={[styles.checkoutDetailKey, { color: theme.textMuted }]}>Phone</Text>
                          <Text
                            style={[
                              styles.checkoutDetailVal,
                              { color: cleanDigits.length < 10 ? theme.amber : theme.text },
                            ]}
                            numberOfLines={1}
                          >
                            {cleanDigits.length >= 10 ? billingPhone.trim() : 'Tap Edit to add phone'}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>

                  {/* 2. Plan & Order Summary Card */}
                  <View style={[styles.checkoutCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: theme.primarySoft }}>
                        <Text style={{ color: theme.primary, fontSize: 10, fontWeight: '800', letterSpacing: 0.7 }}>
                          {planBadge}
                        </Text>
                      </View>
                      {pendingOrder?.reusedOrder ? (
                        <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border }}>
                          <Text style={{ color: theme.textMuted, fontSize: 10, fontWeight: '700' }}>RESUMED ORDER</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={{ gap: 7, marginBottom: 14 }}>
                      {keyBenefits.map((feat) => (
                        <View key={feat} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Ionicons name="checkmark-circle" size={16} color={theme.emerald} />
                          <Text style={{ color: theme.text, fontSize: 12.5, flex: 1, lineHeight: 18 }}>{feat}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 12, gap: 8 }}>
                      <View style={styles.checkoutDetailRow}>
                        <Text style={[styles.checkoutDetailKey, { color: theme.textMuted }]}>Base Plan Price</Text>
                        <Text style={[styles.checkoutDetailVal, { color: theme.text }]}>{formattedTotal}</Text>
                      </View>
                      <View style={styles.checkoutDetailRow}>
                        <Text style={[styles.checkoutDetailKey, { color: theme.textMuted }]}>Taxes / GST</Text>
                        <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '600' }}>Included</Text>
                      </View>
                      <View style={{ borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 10, marginTop: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }}>Total Payable</Text>
                        <Text style={{ color: theme.emerald, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] }}>
                          {formattedTotal}
                        </Text>
                      </View>
                    </View>

                    <Text style={{ color: theme.textMuted, fontSize: 11.5, marginTop: 10 }}>
                      {formatNextRenewalDate(selectedPlan, pendingOrder)}
                    </Text>
                  </View>

                  {/* 3. Supported Payment Methods & Trust Strip */}
                  <View style={[styles.checkoutCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
                    <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 10 }}>
                      ACCEPTED PAYMENT METHODS
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                      {[
                        { icon: 'qr-code-outline', label: 'UPI' },
                        { icon: 'card-outline', label: 'Cards' },
                        { icon: 'business-outline', label: 'Net Banking' },
                        { icon: 'wallet-outline', label: 'Wallets' },
                      ].map((m) => (
                        <View
                          key={m.label}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 10,
                            backgroundColor: theme.surfaceAlt,
                            borderWidth: 1,
                            borderColor: theme.border,
                          }}
                        >
                          <Ionicons name={m.icon} size={14} color={theme.primary} />
                          <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>{m.label}</Text>
                        </View>
                      ))}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Ionicons name="shield-checkmark-outline" size={15} color={theme.emerald} />
                      <Text style={{ color: theme.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                        256-bit SSL Encrypted • Secure Payment Partner
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.checkoutCard,
                      { backgroundColor: theme.surfaceAlt, borderColor: theme.border, marginBottom: 4 },
                    ]}
                  >
                    <Text style={{ color: theme.textMuted, fontSize: 11.5, lineHeight: 17 }}>
                      <Text style={{ fontWeight: '800', color: theme.text }}>Non-Refundable Billing Notice: </Text>
                      All Finley Pro payments are final and non-refundable once Pro access is activated (except verified double-charges). By tapping Pay, you agree to our{' '}
                      <Text
                        onPress={() => openLegal('terms', 'billing')}
                        style={{ color: theme.primary, fontWeight: '800', textDecorationLine: 'underline' }}
                      >
                        Terms &amp; Non-Refundable Policy
                      </Text>{' '}
                      and{' '}
                      <Text
                        onPress={() => openLegal('privacy')}
                        style={{ color: theme.primary, fontWeight: '800', textDecorationLine: 'underline' }}
                      >
                        Privacy Policy
                      </Text>
                      .
                    </Text>
                  </View>
                </ScrollView>

                {/* Fixed Bottom Action Area */}
                <View
                  style={{
                    paddingHorizontal: 16,
                    paddingTop: 12,
                    paddingBottom: Platform.OS === 'ios' ? 8 : 14,
                    borderTopWidth: 1,
                    borderTopColor: theme.border,
                    backgroundColor: theme.surface,
                    gap: 10,
                  }}
                >
                  <Pressable
                    disabled={busy}
                    onPress={() => launchGatewayPayment(pendingOrder)}
                    style={({ pressed }) => [
                      {
                        backgroundColor: theme.primary,
                        opacity: busy ? 0.65 : pressed ? 0.88 : 1,
                        borderRadius: 14,
                        paddingVertical: 15,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexDirection: 'row',
                        gap: 8,
                      },
                      webCursor,
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
                    )}
                    <Text style={{ color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' }}>
                      {pendingOrder?.mode === 'demo'
                        ? `Approve Sandbox (${formattedTotal})`
                        : `Pay ${formattedTotal} Now`}
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!pendingOrder || busy}
                    onPress={() => handleVerifyPending(false)}
                    style={({ pressed }) => [
                      {
                        borderRadius: 12,
                        paddingVertical: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: theme.border,
                        backgroundColor: pressed ? theme.surfaceAlt : theme.surface,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ color: theme.text, fontSize: 13.5, fontWeight: '700' }}>
                      Verify Payment Status
                    </Text>
                  </Pressable>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
                    <Text style={{ color: theme.textMuted, fontSize: 11, flex: 1 }}>
                      Already paid? Tap Verify above.
                    </Text>
                    {pendingOrder?.planCode ? (
                      <Pressable
                        disabled={busy}
                        onPress={() => handleStartCheckout(pendingOrder.planCode, true)}
                        hitSlop={8}
                        style={webCursor}
                      >
                        <Text style={{ color: theme.primary, fontSize: 11.5, fontWeight: '700' }}>
                          Start Fresh Order
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </>
            );
          })()
        )}
      </SafeAreaView>
      <LegalDocumentModal
        visible={legalModal.visible && Boolean(rzpCheckoutOpen && pendingOrder)}
        initialTab={legalModal.tab}
        focusSection={legalModal.focus}
        onClose={() => setLegalModal((s) => ({ ...s, visible: false }))}
        theme={theme}
        asPortalOverlay
      />
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  outerWrap: { flex: 1 },
  wrap: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  twoColGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  plansGridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'stretch' },
  checkoutCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
  },
  checkoutDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  checkoutDetailKey: { fontSize: 13, fontWeight: '600' },
  checkoutDetailVal: { fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  checkoutLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6, marginBottom: 5 },
  checkoutInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontWeight: '600',
  },
});
