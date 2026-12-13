import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getWorktime } from '../../api/endpoints';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';

export const DoctorProfileScreen: React.FC = () => {
  const { doctor, selectedBranchId, availableRoles, switchRole, logout } = useAuth();
  const [switching, setSwitching] = useState(false);

  const worktimeQuery = useQuery({
    queryKey: ['worktime', selectedBranchId, doctor?.id],
    queryFn: () =>
      getWorktime({
        branch_id: selectedBranchId ?? undefined,
        master_id: doctor?.id,
      }),
    enabled: Boolean(doctor?.id),
    staleTime: 5 * 60 * 1000,
  });

  const handleSwitchToPatient = async () => {
    setSwitching(true);
    try {
      const res = await switchRole('patient');
      if (!res.ok) {
        Alert.alert('Переключение роли', res.error || 'Профиль пациента не связан с номером.');
      }
    } finally {
      setSwitching(false);
    }
  };

  return (
    <ScreenWrapper title="Профиль врача">
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={worktimeQuery.isRefetching}
            onRefresh={() => void worktimeQuery.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatar}>
              <Ionicons name="medkit" size={26} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{doctor?.fullname || 'Врач клиники'}</Text>
              {doctor?.position ? <Text style={styles.pos}>{doctor.position}</Text> : null}
              <Text style={styles.meta}>
                ID специалиста: #{doctor?.id} • Источник:{' '}
                {doctor?.source === 'bookingstaff' ? 'bookingstaff (тест)' : 'users'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Рабочий график (/worktime)</Text>
          {(worktimeQuery.data || []).length === 0 ? (
            <Text style={styles.emptyText}>Данные графика отсутствуют или не заданы в МИС.</Text>
          ) : (
            (worktimeQuery.data || []).slice(0, 7).map((w, idx) => (
              <View key={w.id ?? idx} style={styles.workRow}>
                <Text style={styles.workDay}>{w.day || 'Рабочая смена'}</Text>
                <Text style={styles.workTime}>
                  {w.time_from || '09:00'} – {w.time_to || '18:00'}
                </Text>
              </View>
            ))
          )}
        </View>

        {availableRoles.includes('patient') ? (
          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => void handleSwitchToPatient()}
            disabled={switching}
          >
            <Ionicons name="swap-horizontal" size={20} color={colors.primaryDark} />
            <Text style={styles.switchBtnText}>
              {switching ? 'Переключение...' : 'Переключиться в режим пациента'}
            </Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity style={styles.logoutBtn} onPress={() => void logout()}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={styles.logoutBtnText}>Выйти из аккаунта</Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  pos: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  meta: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  workRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  workDay: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  workTime: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  switchBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.dangerBg,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
});