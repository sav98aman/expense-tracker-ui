import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const CATEGORY_MAP = [
  [/food|dining|restaurant|chai|coffee/i, 'restaurant', '#F59E0B'],
  [/travel|fuel|uber|cab|transport/i, 'car-sport', '#06B6D4'],
  [/rent|housing|home/i, 'home', '#6366F1'],
  [/bill|util|electric|wifi/i, 'flash', '#8B5CF6'],
  [/shop|cloth|amazon/i, 'bag-handle', '#EC4899'],
  [/health|med|doctor|gym/i, 'medkit', '#EF4444'],
  [/sip|mutual|fund/i, 'trending-up', '#10B981'],
  [/stock|share|invest/i, 'stats-chart', '#3B82F6'],
];

const EXTRA_COLORS = ['#0D9488', '#D97706', '#7C3AED', '#2563EB', '#DB2777', '#059669'];

export function getCategoryVisual(name = '') {
  for (const [re, icon, color] of CATEGORY_MAP) {
    if (re.test(name)) return { icon, color, matched: true };
  }
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return { icon: 'wallet-outline', color: EXTRA_COLORS[hash % EXTRA_COLORS.length], matched: false };
}

export function CategoryBadge({ name, icon: customIcon, size = 38, iconSize = 18, inverted = false }) {
  const { icon, color, matched } = getCategoryVisual(name);
  const showEmoji = !matched && customIcon && customIcon !== '📌';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.34),
        backgroundColor: inverted ? 'rgba(255,255,255,0.22)' : `${color}1A`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {showEmoji ? (
        <Text style={{ fontSize: Math.max(12, iconSize) }}>{customIcon}</Text>
      ) : (
        <Ionicons name={icon} size={iconSize} color={inverted ? '#FFFFFF' : color} />
      )}
    </View>
  );
}
