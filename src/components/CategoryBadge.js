import React from 'react';
import { View } from 'react-native';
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

export function getCategoryVisual(name = '') {
  for (const [re, icon, color] of CATEGORY_MAP) {
    if (re.test(name)) return { icon, color };
  }
  return { icon: 'wallet-outline', color: '#64748B' };
}

export function CategoryBadge({ name, size = 38, iconSize = 18 }) {
  const { icon, color } = getCategoryVisual(name);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.34),
        backgroundColor: `${color}1A`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={iconSize} color={color} />
    </View>
  );
}
