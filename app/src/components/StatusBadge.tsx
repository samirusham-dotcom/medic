import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { radius, spacing } from '../theme/theme';
import { getAppointmentStatusInfo } from '../utils/format';

interface StatusBadgeProps {
  status?: number;
  recStatus?: number;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, recStatus }) => {
  const info = getAppointmentStatusInfo(status, recStatus);
  return (
    <View style={[styles.badge, { backgroundColor: info.bg }]}>
      <Text style={[styles.label, { color: info.color }]}>{info.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});