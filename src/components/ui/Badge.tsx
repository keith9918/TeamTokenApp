import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface BadgeProps {
  text: string;
  variant?: 'success' | 'warning' | 'error' | 'info';
}

export function Badge({ text, variant = 'info' }: BadgeProps) {
  return (
    <View style={[styles.badge, styles[variant]]}>
      <Text style={[styles.text, styles[`${variant}Text` as keyof typeof styles]]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  success: { backgroundColor: 'rgba(0, 206, 109, 0.15)' },
  warning: { backgroundColor: 'rgba(253, 203, 110, 0.15)' },
  error: { backgroundColor: 'rgba(214, 48, 49, 0.15)' },
  info: { backgroundColor: 'rgba(108, 92, 231, 0.15)' },
  text: { fontSize: 12, fontWeight: '600' },
  successText: { color: '#00CE6D' },
  warningText: { color: '#FDCB6E' },
  errorText: { color: '#D63031' },
  infoText: { color: '#6C5CE7' },
});
