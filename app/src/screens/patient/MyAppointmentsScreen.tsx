import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { cancelAppointment } from '../../api/endpoints';
import { JournalRecord, PatientSeeingRecord } from '../../api/types';
import { AppointmentCard } from '../../components/AppointmentCard';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/StateViews';
import {
  useBookingServices,
  useBookingStaff,
  useBranches,
  usePatientJournal,
  usePatientSeeing,
  useServicesCatalog,
} from '../../hooks/useMyDocQueries';
import { PatientStackParamList, PatientTabParamList } from '../../navigation/types';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import { normalizeUnixSeconds } from '../../utils/date';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<PatientTabParamList, 'MyAppointments'>,
  NativeStackNavigationProp<PatientStackParamList>
>;

export function MyAppointmentsScreen() {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { patient, selectedBranchId } = useAuth();

  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const branchesQuery = useBranches();
  const staffQuery = useBookingStaff(selectedBranchId);
  const bookingServicesQuery = useBookingServices(selectedBranchId);
  const servicesCatalogQuery = useServicesCatalog(selectedBranchId);
  const journalQuery = usePatientJournal(selectedBranchId, patient?.id ?? null);
  const seeingQuery = usePatientSeeing(selectedBranchId, patient?.id ?? null);

  const branchesMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of branchesQuery.data || []) map.set(b.id, b.short_name || b.name);
    return map;
  }, [branchesQuery.data]);

  const staffNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of staffQuery.data || []) map.set(s.id, s.fullname);
    return map;
  }, [staffQuery.data]);

  const serviceNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of servicesCatalogQuery.data || []) map.set(s.id, s.name);
    for (const s of bookingServicesQuery.data?.services || []) map.set(s.id, s.name);
    return map;
  }, [bookingServicesQuery.data?.services, servicesCatalogQuery.data]);

  const seeingByJournalId = useMemo(() => {
    const map = new Map<number, PatientSeeingRecord>();
    for (const s of seeingQuery.data || []) {
      if (s.journal_id) map.set(s.journal_id, s);
    }
    return map;
  }, [seeingQuery.data]);

  const { upcoming, history } = useMemo(() => {
    const nowSec = Math.floor(Date.now() / 1000) - 1800;
    const all = journalQuery.data || [];

    const up = all
      .filter((j) => j.rec_status === 1 && normalizeUnixSeconds(j.timefrom) >= nowSec)
      .sort((a, b) => normalizeUnixSeconds(a.timefrom) - normalizeUnixSeconds(b.timefrom));

    const hist = all
      .filter((j) => j.rec_status === 0 || normalizeUnixSeconds(j.timefrom) < nowSec)
      .sort((a, b) => normalizeUnixSeconds(b.timefrom) - normalizeUnixSeconds(a.timefrom));

    return { upcoming: up, history: hist };
  }, [journalQuery.data]);

  const handleCancel = (item: JournalRecord) => {
    Alert.alert(
      'Отмена записи',
      'Вы уверены, что хотите отменить эту запись?',
      [
        { text: 'Нет', style: 'cancel' },
        {
          text: 'Отменить запись',
          style: 'destructive',
          onPress: async () => {
            setCancellingId(item.id);
            try {
              await cancelAppointment(item.id, {
                branch_id: item.branch_id || selectedBranchId || 1,
                calling_res: 1,
                comment: 'Отменено пациентом через мобильное приложение',
              });
              await Promise.all([
                queryClient.invalidateQueries({
                  queryKey: ['journal', 'patient', selectedBranchId],
                }),
                queryClient.invalidateQueries({
                  queryKey: ['bookingavailability', selectedBranchId],
                }),
              ]);
            } catch (err) {
              Alert.alert(
                'Не удалось отменить',
                err instanceof Error ? err.message : 'Попробуйте позже.'
              );
            } finally {
              setCancellingId(null);
            }
          },
        },
      ]
    );
  };

  const activeList = tab === 'upcoming' ? upcoming : history;

  return (
    <ScreenWrapper title="Мои записи" subtitle="Управление визитами и история осмотров">
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'upcoming' && styles.segmentBtnActive]}
          onPress={() => setTab('upcoming')}
        >
          <Text style={[styles.segmentText, tab === 'upcoming' && styles.segmentTextActive]}>
            Предстоящие ({upcoming.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'history' && styles.segmentBtnActive]}
          onPress={() => setTab('history')}
        >
          <Text style={[styles.segmentText, tab === 'history' && styles.segmentTextActive]}>
            История ({history.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={journalQuery.isRefetching || seeingQuery.isRefetching}
            onRefresh={() => {
              void journalQuery.refetch();
              void seeingQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {journalQuery.isLoading ? (
          <LoadingSkeleton count={3} />
        ) : journalQuery.isError ? (
          <ErrorState
            message={journalQuery.error.message}
            onRetry={() => void journalQuery.refetch()}
          />
        ) : activeList.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title={tab === 'upcoming' ? 'Предстоящих записей нет' : 'История посещений пуста'}
            subtitle={
              tab === 'upcoming'
                ? 'Запишитесь на удобное время во вкладке «Запись»'
                : 'Завершённые приёмы и данные осмотров появятся здесь'
            }
            actionLabel={tab === 'upcoming' ? 'Записаться' : undefined}
            onAction={
              tab === 'upcoming' ? () => navigation.navigate('BookingFlow') : undefined
            }
          />
        ) : (
          activeList.map((item) => (
            <AppointmentCard
              key={item.id}
              item={item}
              branchName={branchesMap.get(item.branch_id)}
              doctorName={staffNameMap.get(item.master_id) || item.master_name}
              serviceNames={(item.details || []).map(
                (d) => d.service_name || serviceNameMap.get(d.service_id) || `Услуга #${d.service_id}`
              )}
              seeing={tab === 'history' ? seeingByJournalId.get(item.id) : undefined}
              isUpcoming={tab === 'upcoming'}
              cancelBusy={cancellingId === item.id}
              onReschedule={() => navigation.navigate('Reschedule', { appointment: item })}
              onCancel={() => handleCancel(item)}
            />
          ))
        )}

        {tab === 'history' &&
        (seeingQuery.data || []).some((s) => !s.journal_id) ? (
          <View style={styles.extraSeeingSection}>
            <Text style={styles.extraSeeingTitle}>Осмотры из МИС (/patient-seeing)</Text>
            {(seeingQuery.data || [])
              .filter((s) => !s.journal_id)
              .map((s) => (
                <View key={s.id} style={styles.extraSeeingCard}>
                  <Text style={styles.extraSeeingDate}>
                    Осмотр #{s.id} {s.date ? `• ${String(s.date)}` : ''}
                  </Text>
                  {s.diagnosis ? <Text style={styles.extraSeeingText}>Диагноз: {s.diagnosis}</Text> : null}
                  {s.complaints ? <Text style={styles.extraSeeingText}>Жалобы: {s.complaints}</Text> : null}
                  {s.recommendations ? (
                    <Text style={styles.extraSeeingText}>Рекомендации: {s.recommendations}</Text>
                  ) : null}
                </View>
              ))}
          </View>
        ) : null}
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  extraSeeingSection: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  extraSeeingTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  extraSeeingCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#99F6E4',
    gap: 4,
  },
  extraSeeingDate: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  extraSeeingText: {
    fontSize: 13,
    color: colors.text,
  },
});