import { Platform } from 'react-native';

let nativeAnalytics = null;

function getAnalyticsInstance() {
  if (Platform.OS === 'web') return null;
  if (nativeAnalytics) return nativeAnalytics;

  try {
    const mod = require('@react-native-firebase/analytics');
    const fn = mod?.default || mod;
    if (typeof fn === 'function') {
      nativeAnalytics = fn();
      return nativeAnalytics;
    }
  } catch (error) {
    if (__DEV__) {
      console.warn('[analytics] Failed to initialize Firebase Analytics:', error?.message || error);
    }
  }
  return null;
}

export async function logScreen(screenName, screenClass) {
  try {
    const analytics = getAnalyticsInstance();
    if (!analytics || !screenName) return;
    await analytics.logScreenView({
      screen_name: String(screenName),
      screen_class: String(screenClass || screenName),
    });
  } catch (error) {
    if (__DEV__) {
      console.warn('[analytics] logScreen error:', error?.message || error);
    }
  }
}

export async function logEvent(eventName, params = {}) {
  try {
    const analytics = getAnalyticsInstance();
    if (!analytics || !eventName) return;
    await analytics.logEvent(String(eventName), params);
  } catch (error) {
    if (__DEV__) {
      console.warn('[analytics] logEvent error:', error?.message || error);
    }
  }
}

export async function setUser(userId) {
  try {
    const analytics = getAnalyticsInstance();
    if (!analytics) return;
    await analytics.setUserId(userId ? String(userId) : null);
  } catch (error) {
    if (__DEV__) {
      console.warn('[analytics] setUser error:', error?.message || error);
    }
  }
}
