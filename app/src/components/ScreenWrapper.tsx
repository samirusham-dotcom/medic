import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBranches } from '../hooks/useMyDocQueries';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useAuth } from '../store/authStore';
import { colors, radius, spacing } from '../theme/theme';
import { BranchSelectorModal } from './BranchSelectorModal';
import { DemoBanner, OfflineBanner } from './StateViews';

interface ScreenWrapperProps {
  title: string;
  subtitle?: string;
  showBranchSelector?: boolean;
  rightElement?: React.ReactNode;
  children: React.ReactNode;
}

export const ScreenWrapper: React.FC<ScreenWrapperProps> = ({
  title,
  subtitle,
  showBranchSelector = true,
  rightElement,
  children,
}) => {
  const { isDemoMode, selectedBranchId, setSelectedBranchId, activeRole } = useAuth();
  const { isOnline } = useNetworkStatus();
  const { data: branches = [] } = useBranches(showBranchSelector);
  const [branchModalOpen, setBranchModalOpen] = useState(false);

  // Автовыбор первого доступного филиала, если ещё не выбран
  useEffect(() => {
    if (showBranchSelector && branches.length > 0 && !selectedBranchId) {
      void setSelectedBranchId(branches[0].id);
    }
  }, [branches, selectedBranchId, setSelectedBranchId, showBranchSelector]);

  const currentBranch = branches.find((b) => b.id === selectedBranchId) || branches[0];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {isDemoMode ? <DemoBanner /> : null}
      {!isOnline ? <OfflineBanner /> : null}

      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.titleBlock}>
            <View style={styles.roleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.rolePill}>
                <Text style={styles.rolePillText}>
                  {activeRole === 'doctor' ? 'Врач' : 'Пациент'}
                </Text>
              </View>
            </View>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {rightElement}
        </View>

        {showBranchSelector ? (
          <TouchableOpacity
            style={styles.branchSelector}
            onPress={() => setBranchModalOpen(true)}
            activeOpacity={0.75}
          >
            <Ionicons name="business-outline" size={16} color={colors.primary} />
            <Text style={styles.branchText} numberOfLines={1}>
              {currentBranch ? currentBranch.short_name || currentBranch.name : 'Выбор филиала...'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.body}>{children}</View>

      <BranchSelectorModal
        visible={branchModalOpen}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onSelect={(id) => void setSelectedBranchId(id)}
        onClose={() => setBranchModalOpen(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleBlock: {
    flex: 1,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.text,
    flexShrink: 1,
  },
  rolePill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  branchSelector: {
    marginTop: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    minHeight: 40,
  },
  branchText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  body: {
    flex: 1,
  },
});