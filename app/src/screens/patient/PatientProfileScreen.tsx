import { Ionicons } from '@expo/vector-icons';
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
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { ErrorState, LoadingSkeleton } from '../../components/StateViews';
import { usePatientById } from '../../hooks/useMyDocQueries';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import { formatPhoneMask, maskIin } from '../../utils/format';

export const PatientProfileScreen: React.FC = () => {
  const { patient, availableRoles, switchRole, logout } = useAuth();
  const patientQuery = usePatientById(patient?.id ?? null);
  const [switching, setSwitching] = useState(false);

  const profile = patientQuery.data || patient;

  const handleSwitchToDoctor = async () => {
    setSwitching(true);
    try {
      const res = await switchRole('doctor');
      if (!res.ok) {
        Alert.alert('Переключение роли', res.error || 'Профиль врача недоступен.');
      }
    } finally {
      setSwitching(false);
    }
  };

  return (
    <ScreenWrapper title="Профиль пациента" showBranchSelector={false}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={patientQuery.isRefetching}
            onRefresh={() => void patientQuery.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        {patientQuery.isLoading && !profile ? (
          <LoadingSkeleton count={2} />
        ) : patientQuery.isError && !profile ? (
          <ErrorState
            message={patientQuery.error.message}
            onRetry={() => void patientQuery.refetch()}
          />
        ) : profile ? (
          <View style={styles.card}>
            <View style={styles.avatarRow}>
              <View style={styles.avatarCircle}>
                <Ionicons name="person" size={28} color={colors.primaryDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fio}>{profile.fio}</Text>
                <Text style={styles.idText}>ID пациента в МИС: #{profile.id}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Телефон</Text>
              <Text style={styles.infoValue}>{formatPhoneMask(profile.phone)}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>ИИН</Text>
              <Text style={styles.infoValue}>{maskIin(profile.iin)}</Text>
            </View>

            {profile.dob ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Дата рождения</Text>
                <Text style={styles.infoValue}>{profile.dob}</Text>
              </View>
            ) : null}

            {profile.sex !== undefined ? (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Пол</Text>
                <Text style={styles.infoValue}>
                  {String(profile.sex) === '1' ? 'Мужской' : 'Женский'}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {availableRoles.includes('doctor') ? (
          <TouchableOpacity
            style={styles.switchBtn}
            onPress={() => void handleSwitchToDoctor()}
            disabled={switching}
          >
            <Ionicons name="swap-horizontal" size={20} color={colors.primaryDark} />
            <Text style={styles.switchBtnText}>
              {switching ? 'Переключение...' : 'Переключиться в режим врача'}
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
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fio: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  idText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
  },
  infoLabel: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  switchBtn: {
    marginTop: spacing.lg,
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
    marginTop: spacing.md,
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