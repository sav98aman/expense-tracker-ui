import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { ENV_CONFIG } from '../config/env';
import { api } from '../services/api';
import { auth, isFirebaseConfigured } from '../services/firebase';
import { signInWithGoogle } from '../services/googleSignIn';
import { setSession } from '../services/session';
import { RADII, useResponsive, webCursor } from '../theme';
import { getCurrencySymbol } from '../utils/format';
import {
  validateEmailAddress,
  validateFullName,
  validateStrongPassword,
} from '../utils/authValidation';
import {
  AlertBanner,
  AppButton,
  Card,
  InputField,
  SegmentedControl,
} from '../components/ui/AppPrimitives';
import { FinleyLogo } from '../components/ui/FinleyLogo';
import { WebLandingShowcase } from '../components/WebLandingShowcase';
import { LegalDocumentModal } from '../components/LegalDocumentModal';
import {
  WebAboutPage,
  WebCareersPage,
  WebContactPage,
  WebDownloadPage,
  WebFooter,
  WebPlansPage,
} from '../components/WebPublicPages';

const PUBLIC_NAV_ITEMS = [
  { key: 'home', path: '/', label: 'Home' },
  { key: 'about', path: '/about', label: 'About' },
  { key: 'download', path: '/download', label: 'Download' },
  { key: 'plans', path: '/plans', label: 'Plans' },
  { key: 'careers', path: '/careers', label: 'Careers' },
  { key: 'contact', path: '/contact', label: 'Contact' },
];

function resolveInitialPublicPage() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'home';
  const raw = String(window.location?.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const match = PUBLIC_NAV_ITEMS.find((i) => i.path === raw);
  return match ? match.key : 'home';
}

function resolveInitialLegalModal() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { visible: false, tab: 'terms', focus: null };
  }
  const raw = String(window.location?.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (raw === '/privacy') return { visible: true, tab: 'privacy', focus: null };
  if (raw === '/terms') return { visible: true, tab: 'terms', focus: null };
  return { visible: false, tab: 'terms', focus: null };
}

const HIGHLIGHTS = [
  {
    icon: 'flash-outline',
    tone: 'primary',
    title: 'Automatic Expense Capture',
    desc: 'Detects bank & UPI debit alerts on Android with merchant, category, and timestamp.',
  },
  {
    icon: 'pie-chart-outline',
    tone: 'indigo',
    title: 'Daily Safe-to-Spend',
    desc: 'Track real-time spend pace against monthly income, category budgets, and savings targets.',
  },
  {
    icon: 'repeat-outline',
    tone: 'amber',
    title: 'Bills & Cashflow Clarity',
    desc: 'Stay ahead of recurring renewals, SIPs, and month-end forecasts without spreadsheets.',
  },
];

const QUICK_TRUST_CHIPS = [
  { icon: 'flash-outline', label: 'Auto SMS Sync' },
  { icon: 'speedometer-outline', label: 'Safe-to-Spend' },
  { icon: 'cloud-done-outline', label: 'Cloud Sync' },
];

const BG_RUPEE_ICONS = [
  { top: '4%', left: '6%', tone: 'green', size: 34, rotate: '-14deg', opacity: 0.42, floatY: 7, delay: 0 },
  { top: '6%', left: '84%', tone: 'red', size: 30, rotate: '16deg', opacity: 0.38, floatY: -7, delay: 300 },
  { top: '14%', left: '16%', tone: 'red', size: 22, rotate: '-8deg', opacity: 0.30, floatY: 5, delay: 550 },
  { top: '15%', left: '76%', tone: 'green', size: 26, rotate: '12deg', opacity: 0.34, floatY: -6, delay: 200 },
  { top: '28%', left: '3%', tone: 'green', size: 28, rotate: '18deg', opacity: 0.32, floatY: 8, delay: 750 },
  { top: '31%', left: '90%', tone: 'red', size: 32, rotate: '-16deg', opacity: 0.34, floatY: -8, delay: 400 },
  { top: '52%', left: '2%', tone: 'red', size: 26, rotate: '-12deg', opacity: 0.28, floatY: 6, delay: 150 },
  { top: '55%', left: '91%', tone: 'green', size: 28, rotate: '14deg', opacity: 0.32, floatY: -6, delay: 650 },
  { top: '76%', left: '4%', tone: 'green', size: 32, rotate: '10deg', opacity: 0.36, floatY: 7, delay: 450 },
  { top: '78%', left: '88%', tone: 'red', size: 28, rotate: '-14deg', opacity: 0.34, floatY: -7, delay: 100 },
  { top: '90%', left: '14%', tone: 'red', size: 24, rotate: '-10deg', opacity: 0.32, floatY: 5, delay: 500 },
  { top: '91%', left: '78%', tone: 'green', size: 30, rotate: '15deg', opacity: 0.38, floatY: -6, delay: 250 },
];

function AmbientRupeeBackdrop() {
  return null;
}

function GoogleMark({ size = 18 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.21-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1C6.23 6.87 8.88 4.76 12 4.76z"
      />
    </Svg>
  );
}

export function LoginScreen({ theme, onSessionLogin }) {
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ name: false, email: false, password: false });
  const { isDesktop, isWide } = useResponsive();
  const isWeb = Platform.OS === 'web';
  const [publicPage, setPublicPage] = useState(resolveInitialPublicPage);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState(resolveInitialLegalModal);
  const scrollRef = useRef(null);
  const contentOffsetRef = useRef(0);
  const authOffsetRef = useRef(0);
  const previewOffsetRef = useRef(0);
  const sandboxOffsetRef = useRef(0);
  const plansOffsetRef = useRef(0);
  const downloadsOffsetRef = useRef(0);

  useEffect(() => {
    if (!isWeb || typeof window === 'undefined') return undefined;
    const onPop = () => {
      setPublicPage(resolveInitialPublicPage());
      setLegalModal(resolveInitialLegalModal());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isWeb]);

  function openLegalDocument(tab = 'terms', focus = null) {
    setMobileMenuOpen(false);
    setLegalModal({ visible: true, tab, focus });
  }

  function scrollToY(y) {
    scrollRef.current?.scrollTo?.({ y: Math.max(0, y - 16), animated: true });
  }

  function navigatePublicPage(nextKey) {
    setMobileMenuOpen(false);
    setPublicPage(nextKey);
    if (isWeb && typeof window !== 'undefined' && window.history?.pushState) {
      const target = PUBLIC_NAV_ITEMS.find((i) => i.key === nextKey)?.path || '/';
      if (window.location.pathname !== target) {
        window.history.pushState({}, '', target);
      }
    }
    scrollToY(0);
  }

  function goToSignIn() {
    setMobileMenuOpen(false);
    if (publicPage !== 'home') {
      navigatePublicPage('home');
      setTimeout(() => scrollToY(contentOffsetRef.current + authOffsetRef.current), 60);
      return;
    }
    scrollToY(contentOffsetRef.current + authOffsetRef.current);
  }
  const currencySymbol = useMemo(
    () => getCurrencySymbol(ENV_CONFIG.defaultCurrency).trim(),
    []
  );

  const nameResult = validateFullName(name);
  const emailResult = validateEmailAddress(email);
  const activePasswordResult = validateStrongPassword(password);

  const nameError = isSignUp && (name.length > 0 || touched.name) && !nameResult.valid ? nameResult.error : undefined;
  const emailError = (email.length > 0 || touched.email) && !emailResult.valid ? emailResult.error : undefined;
  const passwordError =
    (password.length > 0 || touched.password) && !activePasswordResult.valid
      ? activePasswordResult.error
      : undefined;

  function switchMode(signUpMode) {
    setError('');
    setTouched({ name: false, email: false, password: false });
    setIsSignUp(signUpMode);
  }

  async function handleGoogleLogin() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!isFirebaseConfigured || !auth) {
      setError('Google sign-in is not configured in this environment.');
      return;
    }
    setError('');
    setGoogleLoading(true);
    setLoading(true);
    try {
      const result = await signInWithGoogle(auth);
      if (result?.cancelled) return;
      const signedInUser = result?.user;
      if (!signedInUser) {
        throw new Error('Google sign-in completed without a Firebase user. Please try again.');
      }

      // Update the app's session immediately as well as relying on Firebase's
      // auth-state listener, so native sign-in leaves the login screen reliably.
      onSessionLogin?.(signedInUser);
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
      setLoading(false);
    }
  }

  async function handleEmailAuth() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setTouched({ name: true, email: true, password: true });

    if (isSignUp && !nameResult.valid) {
      setError(nameResult.error);
      return;
    }
    if (!emailResult.valid) {
      setError(emailResult.error);
      return;
    }
    if (!activePasswordResult.valid) {
      setError(activePasswordResult.error);
      return;
    }

    setError('');
    setLoading(true);
    try {
      const res = isSignUp
        ? await api.registerEmail({
            email: emailResult.email,
            password,
            displayName: nameResult.name,
            platform: Platform.OS,
          })
        : await api.loginEmail({
            email: emailResult.email,
            password,
            platform: Platform.OS,
          });
      setSession({ token: res.token, user: res.user });
      onSessionLogin?.(res.user);
    } catch (err) {
      setError(err.message || 'Could not sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: isWeb ? '#F5F5F7' : theme.bg, position: 'relative' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AmbientRupeeBackdrop theme={theme} />
      <SafeAreaView style={{ flex: 1, zIndex: 1 }} edges={isWeb ? [] : ['top', 'bottom']}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        contentContainerStyle={[
          styles.container,
          !isWeb && (isDesktop ? styles.containerDesktop : styles.containerMobile),
          isWeb && { justifyContent: 'flex-start', alignItems: 'stretch', paddingHorizontal: 0, paddingVertical: 0 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isWeb ? (
          <View
            style={{
              width: '100%',
              position: 'sticky',
              top: 0,
              zIndex: 50,
            }}
          >
            {/* Full-Width Edge-to-Edge Apple Glassmorphism Navbar */}
            <View
              style={{
                width: '100%',
                backgroundColor: 'rgba(255, 255, 255, 0.88)',
                backdropFilter: 'saturate(180%) blur(20px)',
                borderBottomWidth: 1,
                borderBottomColor: 'rgba(210, 210, 215, 0.8)',
                paddingHorizontal: isDesktop ? 36 : 16,
                paddingVertical: isWide ? 11 : 9,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <Pressable
                onPress={() => navigatePublicPage('home')}
                style={[{ flexDirection: 'row', alignItems: 'center', gap: 9 }, webCursor]}
              >
                <FinleyLogo size={26} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#1D1D1F', letterSpacing: -0.3 }}>
                  {ENV_CONFIG.appName}
                </Text>
              </Pressable>

              {isWide ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 22,
                    flexWrap: 'wrap',
                    flex: 1,
                    justifyContent: 'center',
                  }}
                >
                  {PUBLIC_NAV_ITEMS.map((item) => {
                    const active = publicPage === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => navigatePublicPage(item.key)}
                        style={[{ paddingVertical: 4 }, webCursor]}
                      >
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: active ? '700' : '500',
                            color: active ? '#103A30' : '#1D1D1F',
                          }}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: isWide ? 14 : 8 }}>
                {isWide ? (
                  <Pressable
                    onPress={() => openLegalDocument('terms')}
                    style={[{ paddingVertical: 4 }, webCursor]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '500', color: '#6E6E73' }}>
                      Privacy &amp; Terms
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={goToSignIn}
                  style={[
                    {
                      backgroundColor: '#103A30',
                      paddingHorizontal: isWide ? 15 : 13,
                      paddingVertical: 7,
                      borderRadius: 99,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' }}>Sign In</Text>
                </Pressable>
                {!isWide ? (
                  <Pressable
                    onPress={() => setMobileMenuOpen((v) => !v)}
                    accessibilityLabel={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                    style={[
                      {
                        width: 34,
                        height: 34,
                        borderRadius: 99,
                        backgroundColor: mobileMenuOpen ? '#D8F5E6' : '#F5F5F7',
                        borderWidth: 1,
                        borderColor: mobileMenuOpen ? '#103A30' : '#E5E5EA',
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      webCursor,
                    ]}
                  >
                    <Ionicons name={mobileMenuOpen ? 'close' : 'menu'} size={18} color="#103A30" />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Mobile Hamburger Dropdown Navigation */}
            {!isWide && mobileMenuOpen ? (
              <View
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(255, 255, 255, 0.96)',
                  backdropFilter: 'saturate(180%) blur(20px)',
                  borderBottomWidth: 1,
                  borderBottomColor: '#E5E5EA',
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  gap: 2,
                }}
              >
                {PUBLIC_NAV_ITEMS.map((item) => {
                  const active = publicPage === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => navigatePublicPage(item.key)}
                      style={[
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingVertical: 10,
                          paddingHorizontal: 10,
                          borderRadius: 12,
                          backgroundColor: active ? '#F2F9F6' : 'transparent',
                        },
                        webCursor,
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: active ? '700' : '500',
                          color: active ? '#103A30' : '#1D1D1F',
                        }}
                      >
                        {item.label}
                      </Text>
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'chevron-forward'}
                        size={16}
                        color={active ? '#103A30' : '#86868B'}
                      />
                    </Pressable>
                  );
                })}
                <View style={{ height: 1, backgroundColor: '#E5E5EA', marginVertical: 4 }} />
                <Pressable
                  onPress={() => openLegalDocument('terms')}
                  style={[
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 9,
                      paddingHorizontal: 10,
                    },
                    webCursor,
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '500', color: '#6E6E73' }}>
                    Privacy &amp; Terms (Billing Policy)
                  </Text>
                  <Ionicons name="document-text-outline" size={15} color="#6E6E73" />
                </Pressable>
              </View>
            ) : null}

            {/* Edge-to-Edge Offer / Announcement Ribbon */}
            <View
              style={{
                width: '100%',
                backgroundColor: '#FFFFFF',
                borderBottomWidth: 1,
                borderBottomColor: '#E5E5EA',
                paddingHorizontal: isWide ? 16 : 12,
                paddingVertical: isWide ? 10 : 7,
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: isWide ? 10 : 6,
              }}
            >
              <Text style={{ fontSize: isWide ? 12 : 11, color: '#1D1D1F', textAlign: 'center', fontWeight: '400' }}>
                {isWide
                  ? `Finley v${ENV_CONFIG.appVersion} is live — Scan, Download & Use on any device, plus save up to 33% on 12-Month Pro.`
                  : `Finley v${ENV_CONFIG.appVersion} live • Save 33% on Annual Pro`}
              </Text>
              <Pressable onPress={() => navigatePublicPage('plans')} style={webCursor}>
                <Text style={{ fontSize: isWide ? 12 : 11, fontWeight: '700', color: '#103A30' }}>See plans ›</Text>
              </Pressable>
              <Pressable onPress={() => navigatePublicPage('download')} style={webCursor}>
                <Text style={{ fontSize: isWide ? 12 : 11, fontWeight: '700', color: '#103A30' }}>
                  {isWide ? 'Scan & Download ›' : 'Get App ›'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View
          onLayout={(e) => {
            contentOffsetRef.current = e.nativeEvent.layout.y;
          }}
          style={{
            width: '100%',
            paddingHorizontal: isWeb ? (isDesktop ? 36 : 14) : 0,
            paddingTop: isWeb ? (isDesktop ? 26 : 16) : 0,
            paddingBottom: isWeb ? 36 : 0,
          }}
        >
        {!isWeb || publicPage === 'home' ? (
          <>
            <View
              style={[
                styles.mainGrid,
                isDesktop && styles.mainGridDesktop,
                isWeb && { maxWidth: '100%' },
              ]}
            >
          {/* Mobile: Compact Centered Brand Header | Desktop: Rich Feature Showcase */}
          {isDesktop ? (
            <View style={styles.leftPaneDesktop}>
              {!isWeb ? (
                <View style={styles.brandLockupDesktop}>
                  <FinleyLogo size={44} animated />
                  <View>
                    <Text style={[styles.brandNameDesktop, { color: theme.text }]}>
                      {ENV_CONFIG.appName}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary, letterSpacing: 0.4 }}>
                      PERSONAL FINANCE WORKSPACE
                    </Text>
                  </View>
                </View>
              ) : (
                <View
                  style={{
                    alignSelf: 'flex-start',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 11,
                    paddingVertical: 5,
                    borderRadius: 99,
                    backgroundColor: '#D8F5E6',
                    marginBottom: 14,
                  }}
                >
                  <Ionicons name="sparkles" size={12} color="#103A30" />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#103A30', letterSpacing: 0.4 }}>
                    ANDROID • iOS WEB • TABLET • DESKTOP
                  </Text>
                </View>
              )}

              <Text style={[styles.heroHeadingDesktop, { color: isWeb ? '#1D1D1F' : theme.text }]}>
                <Text style={{ color: isWeb ? '#1D1D1F' : theme.primary }}>Finley. </Text>
                <Text style={{ color: isWeb ? '#6E6E73' : theme.textSubtle }}>
                  Know exactly what&apos;s safe to spend today.
                </Text>
              </Text>
              <Text style={[styles.heroSubDesktop, { color: isWeb ? '#6E6E73' : theme.textMuted }]}>
                Track daily expenses, categorize bank &amp; UPI SMS automatically, and stay ahead of bills across Android, iOS, Tablet &amp; Web.
              </Text>

              {isWeb ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 18 }}>
                  <Pressable
                    onPress={() => scrollToY(contentOffsetRef.current + previewOffsetRef.current)}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: '#103A30',
                        paddingHorizontal: 18,
                        paddingVertical: 11,
                        borderRadius: 99,
                      },
                      webCursor,
                    ]}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>Explore Product Tour</Text>
                    <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
                  </Pressable>
                  <Pressable
                    onPress={() => scrollToY(contentOffsetRef.current + downloadsOffsetRef.current)}
                    style={[
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: '#FFFFFF',
                        paddingHorizontal: 18,
                        paddingVertical: 11,
                        borderRadius: 99,
                        borderWidth: 1,
                        borderColor: '#D2D2D7',
                      },
                      webCursor,
                    ]}
                  >
                    <Ionicons name="qr-code-outline" size={15} color="#1D1D1F" />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#1D1D1F' }}>Scan, Download &amp; Use</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => navigatePublicPage('contact')}
                    style={[{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 }, webCursor]}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#103A30' }}>
                      Connect with Support ›
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.propList}>
                {HIGHLIGHTS.map((item) => {
                  const toneBg =
                    item.tone === 'indigo'
                      ? theme.indigoSoft
                      : item.tone === 'amber'
                        ? theme.amberSoft
                        : theme.primarySoft;
                  const toneFg =
                    item.tone === 'indigo'
                      ? theme.indigo
                      : item.tone === 'amber'
                        ? theme.amber
                        : theme.primary;
                  return (
                    <View
                      key={item.title}
                      style={[
                        styles.propCard,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        theme.shadow,
                      ]}
                    >
                      <View style={[styles.propIcon, { backgroundColor: toneBg }]}>
                        <Ionicons name={item.icon} size={19} color={toneFg} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: theme.text }}>
                          {item.title}
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 3, lineHeight: 18 }}>
                          {item.desc}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={styles.mobileHeader}>
              {!isWeb ? (
                <>
                  <View style={[theme.shadow, { borderRadius: 16, marginBottom: 4 }]}>
                    <FinleyLogo size={60} animated />
                  </View>
                  <Text style={[styles.mobileBrandTitle, { color: theme.text }]}>
                    {ENV_CONFIG.appName}
                  </Text>
                </>
              ) : (
                <Text
                  style={{
                    fontSize: 24,
                    lineHeight: 29,
                    fontWeight: '700',
                    letterSpacing: -0.6,
                    textAlign: 'center',
                    color: '#1D1D1F',
                    marginBottom: 4,
                  }}
                >
                  Know what&apos;s{' '}
                  <Text style={{ color: '#103A30' }}>safe to spend</Text> today.
                </Text>
              )}
              <Text style={[styles.mobileSubtitle, { color: theme.textMuted }]}>
                Smart daily budgets &amp; effortless expense tracking
              </Text>
              <View style={styles.chipRow}>
                {QUICK_TRUST_CHIPS.map((chip) => (
                  <View
                    key={chip.label}
                    style={[
                      styles.trustChip,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                    ]}
                  >
                    <Ionicons name={chip.icon} size={12} color={theme.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>
                      {chip.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Auth Card */}
          <View
            onLayout={(e) => {
              authOffsetRef.current = e.nativeEvent.layout.y;
            }}
            style={[styles.rightPane, isDesktop && styles.rightPaneDesktop]}
          >
            <Card
              theme={theme}
              padding={isWide ? 26 : 20}
              style={{
                borderRadius: RADII.xl,
                borderColor: theme.border,
              }}
            >
              <SegmentedControl
                options={[
                  { key: 'signin', label: 'Sign In', icon: 'log-in-outline' },
                  { key: 'signup', label: 'Create Account', icon: 'person-add-outline' },
                ]}
                value={isSignUp ? 'signup' : 'signin'}
                onChange={(val) => switchMode(val === 'signup')}
                theme={theme}
                style={{ marginBottom: 18 }}
              />

              <Text style={{ fontSize: 21, fontWeight: '900', color: theme.text, letterSpacing: -0.3 }}>
                {isSignUp ? `Join ${ENV_CONFIG.appName}` : 'Welcome back'}
              </Text>
              <Text style={{ fontSize: 13, color: theme.textMuted, marginTop: 3, marginBottom: 16 }}>
                {isSignUp
                  ? 'Create your account to sync budgets & expenses everywhere.'
                  : 'Sign in to view your budgets, expenses & insights.'}
              </Text>

              {error ? (
                <AlertBanner
                  text={error}
                  tone="error"
                  onDismiss={() => setError('')}
                  theme={theme}
                  style={{ marginBottom: 14 }}
                />
              ) : null}

              {googleLoading ? (
                <AlertBanner
                  text="Connecting to Google... Please select your account in the chooser."
                  tone="info"
                  theme={theme}
                  style={{ marginBottom: 14 }}
                />
              ) : null}

              <>
                <Pressable
                  onPress={handleGoogleLogin}
                  disabled={loading}
                  style={({ pressed, hovered }) => [
                    styles.googleBtn,
                    {
                      backgroundColor: theme.surface,
                      borderColor: hovered ? theme.borderStrong : theme.border,
                      borderRadius: RADII.md,
                      opacity: loading ? 0.65 : pressed ? 0.88 : 1,
                    },
                    theme.shadow,
                    webCursor,
                  ]}
                >
                  <GoogleMark size={18} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>
                    {googleLoading ? 'Connecting with Google...' : 'Continue with Google'}
                  </Text>
                </Pressable>

                <View style={styles.dividerRow}>
                  <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textSubtle, letterSpacing: 0.5 }}>
                    OR CONTINUE WITH EMAIL
                  </Text>
                  <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                </View>
              </>

              <View style={{ gap: 12 }}>
                {isSignUp ? (
                  <InputField
                    label="Full Name"
                    icon="person-outline"
                    placeholder="Enter your full name"
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="next"
                    value={name}
                    onChangeText={setName}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    error={nameError}
                    theme={theme}
                  />
                ) : null}

                <InputField
                  label="Email Address"
                  icon="mail-outline"
                  placeholder="name@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  returnKeyType="next"
                  value={email}
                  onChangeText={setEmail}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  error={emailError}
                  right={
                    email.trim().length > 0 && emailResult.valid ? (
                      <Ionicons name="checkmark-circle" size={18} color={theme.emerald} />
                    ) : null
                  }
                  theme={theme}
                />

                <InputField
                  label="Password"
                  icon="lock-closed-outline"
                  placeholder="8+ chars, A-z, 0-9, !@#$"
                  secureTextEntry={!showPassword}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  returnKeyType="done"
                  onSubmitEditing={handleEmailAuth}
                  value={password}
                  onChangeText={setPassword}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  error={passwordError}
                  theme={theme}
                  right={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {password.length > 0 && activePasswordResult.valid ? (
                        <Ionicons name="checkmark-circle" size={18} color={theme.emerald} />
                      ) : null}
                      <Pressable
                        onPress={() => setShowPassword((v) => !v)}
                        hitSlop={10}
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        style={webCursor}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={18}
                          color={theme.textSubtle}
                        />
                      </Pressable>
                    </View>
                  }
                />

                <AppButton
                  title={isSignUp ? 'Create Account' : 'Sign In'}
                  icon={isSignUp ? 'sparkles-outline' : 'arrow-forward'}
                  variant="primary"
                  size="lg"
                  loading={loading}
                  onPress={handleEmailAuth}
                  theme={theme}
                  style={[
                    { marginTop: 4 },
                    isWeb && { backgroundColor: '#103A30', borderColor: '#103A30' },
                  ]}
                />
              </View>

              <Pressable
                onPress={() => switchMode(!isSignUp)}
                style={[styles.switchPromptRow, webCursor]}
              >
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
                  <Text style={{ fontWeight: '800', color: isWeb ? '#103A30' : theme.primary }}>
                    {isSignUp ? 'Sign In' : 'Create one'}
                  </Text>
                </Text>
              </Pressable>

              <View
                style={{
                  marginTop: 10,
                  paddingHorizontal: 8,
                  paddingVertical: 8,
                  borderRadius: RADII.md,
                  backgroundColor: theme.surfaceAlt,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text style={{ fontSize: 11, color: theme.textMuted, lineHeight: 16, textAlign: 'center' }}>
                  By signing in or creating an account, you agree to our{' '}
                  <Text
                    onPress={() => openLegalDocument('terms')}
                    style={{ fontWeight: '700', color: isWeb ? '#103A30' : theme.primary, textDecorationLine: 'underline' }}
                  >
                    Terms &amp; Conditions
                  </Text>{' '}
                  (incl.{' '}
                  <Text
                    onPress={() => openLegalDocument('terms', 'billing')}
                    style={{ fontWeight: '700', color: isWeb ? '#103A30' : theme.primary, textDecorationLine: 'underline' }}
                  >
                    non-refundable billing
                  </Text>
                  ) &amp;{' '}
                  <Text
                    onPress={() => openLegalDocument('privacy')}
                    style={{ fontWeight: '700', color: isWeb ? '#103A30' : theme.primary, textDecorationLine: 'underline' }}
                  >
                    Privacy Policy
                  </Text>
                  .
                </Text>
              </View>

              <View style={[styles.securityNote, { borderTopColor: theme.border }]}>
                <Ionicons name="lock-closed" size={12} color={theme.emerald} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: theme.textSubtle }}>
                  Private &amp; encrypted sync across your devices
                </Text>
              </View>
            </Card>
          </View>
        </View>

        {isWeb ? (
          <View
            style={{ width: '100%', marginTop: 14 }}
            onLayout={(e) => {
              previewOffsetRef.current = e.nativeEvent.layout.y;
            }}
          >
            <WebLandingShowcase
              theme={theme}
              onScrollToAuth={() => scrollToY(contentOffsetRef.current + authOffsetRef.current)}
              onScrollToDownloads={() => scrollToY(contentOffsetRef.current + previewOffsetRef.current + downloadsOffsetRef.current)}
              onScrollToSandbox={() => scrollToY(contentOffsetRef.current + previewOffsetRef.current + sandboxOffsetRef.current)}
              onOpenLegal={openLegalDocument}
              onNavigate={navigatePublicPage}
              sandboxLayoutRef={{
                set current(relY) {
                  sandboxOffsetRef.current = relY;
                },
              }}
              plansLayoutRef={{
                set current(relY) {
                  plansOffsetRef.current = relY;
                },
              }}
              downloadsLayoutRef={{
                set current(relY) {
                  downloadsOffsetRef.current = relY;
                },
              }}
            />
          </View>
        ) : null}
          </>
        ) : publicPage === 'about' ? (
          <WebAboutPage theme={theme} onNavigate={navigatePublicPage} onSignIn={goToSignIn} />
        ) : publicPage === 'download' ? (
          <WebDownloadPage theme={theme} onSignIn={goToSignIn} />
        ) : publicPage === 'plans' ? (
          <WebPlansPage theme={theme} onSignIn={goToSignIn} onOpenLegal={openLegalDocument} />
        ) : publicPage === 'careers' ? (
          <WebCareersPage theme={theme} onNavigate={navigatePublicPage} />
        ) : (
          <WebContactPage theme={theme} onSignIn={goToSignIn} onOpenLegal={openLegalDocument} />
        )}
        </View>

        {isWeb ? (
          <WebFooter
            theme={theme}
            onNavigate={navigatePublicPage}
            onSignIn={goToSignIn}
            onOpenLegal={openLegalDocument}
          />
        ) : null}
      </ScrollView>
      </SafeAreaView>

      <LegalDocumentModal
        visible={legalModal.visible}
        initialTab={legalModal.tab}
        focusSection={legalModal.focus}
        onClose={() => setLegalModal((prev) => ({ ...prev, visible: false }))}
        theme={theme}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  containerMobile: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 28,
  },
  containerDesktop: {
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  mainGrid: {
    width: '100%',
    gap: 18,
  },
  mainGridDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 44,
  },
  leftPaneDesktop: {
    flex: 1.25,
  },
  brandLockupDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  brandNameDesktop: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  heroHeadingDesktop: {
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '900',
    letterSpacing: -0.9,
  },
  heroSubDesktop: {
    fontSize: 15,
    lineHeight: 23,
    marginTop: 12,
    maxWidth: 580,
  },
  mobileHeader: {
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 2,
  },
  logoHalo: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  mobileBrandTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  mobileSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 3,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },
  trustChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  propList: {
    marginTop: 26,
    gap: 12,
  },
  propCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
  },
  propIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightPane: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  rightPaneDesktop: {
    flex: 0.95,
    maxWidth: 450,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 15,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  switchPromptRow: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  bgDecorLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 0,
  },
  bgRupeeCoin: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webTopNav: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 20,
    gap: 12,
  },
  webNavLink: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  webNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  webNavCta: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
  },
});
