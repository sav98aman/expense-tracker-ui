import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';

export function LoginScreen({ theme, onToggleTheme }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleGoogleLogin() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase config is missing in mobile/.env.');
      return;
    }
    if (Platform.OS !== 'web') {
      setError('Use Email & Password below on Expo Go, or sign in with Google on Web (http://localhost:8081).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailAuth() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase config is missing in mobile/.env.');
      return;
    }
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and password (6+ characters).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={[styles.logoBox, { backgroundColor: theme.primary }]}>
            <Ionicons name="wallet" size={18} color="#fff" />
          </View>
          <View>
            <Text style={[styles.brandTitle, { color: theme.text }]}>Finley</Text>
            <Text style={{ fontSize: 10, fontWeight: '700', color: theme.textMuted }}>
              EXPENSE &amp; WEALTH TRACKER
            </Text>
          </View>
        </View>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onToggleTheme();
          }}
          style={[styles.themePill, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Ionicons
            name={theme.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
            size={15}
            color={theme.text}
          />
          <Text style={[styles.themePillText, { color: theme.text }]}>
            {theme.mode === 'dark' ? 'Light' : 'Dark'}
          </Text>
        </Pressable>
      </View>

      <View style={[styles.heroCard, { backgroundColor: theme.surface, borderColor: theme.border }, theme.shadow]}>
        <View style={[styles.pillBadge, { backgroundColor: theme.emeraldSoft, borderColor: `${theme.emerald}35` }]}>
          <View style={[styles.dot, { backgroundColor: theme.emerald }]} />
          <Text style={[styles.kicker, { color: theme.emerald }]}>POSTGRESQL + ROLE-BASED ACCESS</Text>
        </View>

        <Text style={[styles.title, { color: theme.text }]}>
          Sign in with Google or Email.
        </Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          Your profile, role (User / Admin), entries, metadata, and analytics are stored live in PostgreSQL.
        </Text>

        <Pressable
          style={[styles.googleBtn, { backgroundColor: theme.primary }]}
          onPress={handleGoogleLogin}
          disabled={loading}
        >
          <Ionicons name="logo-google" size={18} color="#fff" />
          <Text style={[styles.primaryBtnText, { color: '#fff' }]}>Continue with Google</Text>
        </Pressable>

        <View style={styles.dividerRow}>
          <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: theme.textMuted }}>OR EMAIL</Text>
          <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
        </View>

        <View style={[styles.authBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            placeholder="Email address"
            placeholderTextColor={theme.textSubtle}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            placeholder="Password (6+ chars)"
            placeholderTextColor={theme.textSubtle}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Pressable
            style={[styles.emailBtn, { backgroundColor: theme.emerald }]}
            onPress={handleEmailAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>{isSignUp ? 'Create Account' : 'Sign In with Email'}</Text>
            )}
          </Pressable>
          <Pressable onPress={() => setIsSignUp((v) => !v)} style={{ alignItems: 'center', marginTop: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.primary }}>
              {isSignUp ? 'Already have an account? Sign In' : 'New here? Create an Account'}
            </Text>
          </Pressable>
        </View>
      </View>

      {error ? <Text style={[styles.error, { color: theme.rose }]}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brandTitle: { fontSize: 19, fontWeight: '800', lineHeight: 21 },
  themePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  themePillText: { fontSize: 12, fontWeight: '700' },
  heroCard: { borderRadius: 16, padding: 18, borderWidth: 1, marginBottom: 14 },
  pillBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, borderWidth: 1, marginBottom: 10 },
  dot: { width: 6, height: 6, borderRadius: 99 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  title: { fontSize: 22, fontWeight: '800', lineHeight: 28, marginBottom: 6 },
  subtitle: { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  googleBtn: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  dividerLine: { flex: 1, height: 1 },
  authBox: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 8 },
  input: { padding: 11, borderRadius: 10, borderWidth: 1, fontSize: 14 },
  error: { fontSize: 13, marginBottom: 10, fontWeight: '600', textAlign: 'center' },
  emailBtn: { paddingVertical: 13, borderRadius: 10, alignItems: 'center', marginTop: 2 },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
