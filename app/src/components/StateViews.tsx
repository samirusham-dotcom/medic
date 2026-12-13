import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing } from '../theme/theme';

export const LoadingSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
  return (
    <View style={styles.skeletonWrap}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.skeletonCard}>
          <View style={[styles.skeletonLine, { width: '42%', height: 14 }]} />
          <View style={[styles.skeletonLine, { width: '78%', height: 18, marginTop: 10 }]} />
          <View style={[styles.skeletonLine, { width: '58%', height: 14, marginTop: 8 }]} />
        </View>
      ))}
    </View>
  );
};

export const EmptyState: React.FC<{
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon = 'calendar-outline', title, subtitle, actionLabel, onAction }) => (
  <View style={styles.centerBox}>
    <View style={styles.iconCircle}>
      <Ionicons name={icon} size={30} color={colors.primary} />
    </View>
    <Text style={styles.stateTitle}>{title}</Text>
    {subtitle ? <Text style={styles.stateSubtitle}>{subtitle}</Text> : null}
    {actionLabel && onAction ? (
      <TouchableOpacity style={styles.primaryBtn} onPress={onAction} activeOpacity={0.8}>
        <Text style={styles.primaryBtnText}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry: () => void;
}> = ({ message, onRetry }) => (
  <View style={styles.centerBox}>
    <View style={[styles.iconCircle, { backgroundColor: colors.dangerBg }]}>
      <Ionicons name="alert-circle-outline" size={30} color={colors.danger} />
    </View>
    <Text style={styles.stateTitle}>Не удалось загрузить данные</Text>
    <Text style={styles.stateSubtitle}>{message}</Text>
    <TouchableOpacity style={styles.primaryBtn} onPress={onRetry} activeOpacity={0.8}>
      <Text style={styles.primaryBtnText}>Повторить</Text>
    </TouchableOpacity>
  </View>
);

export const DemoBanner: React.FC = () => (
  <View style={styles.demoBanner}>
    <Ionicons name="flask-outline" size={16} color={colors.demoBannerText} />
    <Text style={styles.demoBannerText}>
      Демо-данные • работает локальный симулятор клиник MyDoc
    </Text>
  </View>
);

export const OfflineBanner: React.FC = () => (
  <View style={styles.offlineBanner}>
    <Ionicons name="cloud-offline-outline" size={16} color={colors.danger} />
    <Text style={styles.offlineBannerText}>Нет подключения к интернету</Text>
  </View>
);

const styles = StyleSheet.create({
  skeletonWrap: {
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  skeletonLine: {
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
  },
  centerBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: spacing.md,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    lineHeight: 20,
  },
  primaryBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    minHeight: 46,
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.demoBannerBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.demoBannerBorder,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
  },
  demoBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.demoBannerText,
    flex: 1,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.dangerBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
  },
  offlineBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
});