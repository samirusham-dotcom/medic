import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/StateViews';
import { StatusBadge } from '../../components/StatusBadge';
import {
  useBookingServices,
  useDoctorJournal,
  usePatientsList,
  useServicesCatalog,
} from '../../hooks/useMyDocQueries';
import { DoctorStackParamList, DoctorTabParamList } from '../../navigation/types';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import {
  addDaysYmd,
  formatDurationSeconds,
  formatWeekdayShort,
  formatYmdDayMonth,
  formatYmdToRu,
  getAlmatyTodayYmd,
  unixToAlmatyTimeHm,
} from '../../utils/date';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<DoctorTabParamList, 'DoctorSchedule'>,
  NativeStackNavigationProp<DoctorStackParamList>
>;

export const DoctorScheduleScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { doctor, selectedBranchId } = useAuth();
  const today = getAlmatyTodayYmd();

  const [selectedDay, setSelectedDay] = useState<string>(today);

  const calendarDays = useMemo(
    () => Array.from({ length: 14 }, (_, idx) => addDaysYmd(today, idx - 2)),
    [today]
  );

  const journalQuery = useDoctorJournal(selectedBranchId, doctor?.id ?? null, selectedDay);
  const patientsQuery = usePatientsList(selectedBranchId);
  const bookingServicesQuery = useBookingServices(selectedBranchId);
  const servicesCatalogQuery = useServicesCatalog(selectedBranchId);

  const patientsMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of patientsQuery.data || []) {
      map.set(p.id, p.fio);
    }
    return map;
  }, [patientsQuery.data]);

  const serviceNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of servicesCatalogQuery.data || []) map.set(s.id, s.name);
    for (const s of bookingServicesQuery.data?.services || []) map.set(s.id, s.name);
    return map;
  }, [bookingServicesQuery.data?.services, servicesCatalogQuery.data]);

  const appointments = journalQuery.data || [];

  return (
    <ScreenWrapper
      title="Расписание"
      subtitle={doctor ? doctor.fullname : 'Кабинет врача'}
    >
      {/* Календарная полоса */}
      <View style={styles.calendarBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.calendarRow}
        >
          {calendarDays.map((ymd) => {
            const active = ymd === selectedDay;
            const isToday = ymd === today;
            return (
              <TouchableOpacity
                key={ymd}
                style={[styles.dayPill, active && styles.dayPillActive]}
                onPress={() => setSelectedDay(ymd)}
              >
                <Text style={[styles.dayWeekday, active && styles.dayTextActive]}>
                  {isToday ? 'Сег' : formatWeekdayShort(ymd)}
                </Text>
                <Text style={[styles.dayDate, active && styles.dayTextActive]}>
                  {formatYmdDayMonth(ymd)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={journalQuery.isRefetching}
            onRefresh={() => void journalQuery.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        <Text style={styles.dayHeader}>
          Приёмы на {formatYmdToRu(selectedDay)} ({appointments.length})
        </Text>

        {journalQuery.isLoading ? (
          <LoadingSkeleton count={3} />
        ) : journalQuery.isError ? (
          <ErrorState
            message={journalQuery.error.message}
            onRetry={() => void journalQuery.refetch()}
          />
        ) : appointments.length === 0 ? (
          <EmptyState
            icon="calendar-clear-outline"
            title="На этот день записей нет"
            subtitle="Выберите другую дату в календарной полосе выше"
          />
        ) : (
          appointments.map((item) => {
            const startHm = unixToAlmatyTimeHm(item.timefrom);
            const endHm = unixToAlmatyTimeHm(item.timeto);
            const totalDuration = (item.details || []).reduce(
              (sum, d) => sum + (d.duration || 0),
              0
            );
            const patientName =
              item.patient_fio ||
              patientsMap.get(item.patient_id) ||
              `Пациент #${item.patient_id}`;
            const serviceList = (item.details || []).map(
              (d) => d.service_name || serviceNameMap.get(d.service_id) || `Услуга #${d.service_id}`
            );

            return (
              <TouchableOpacity
                key={item.id}
                style={styles.card}
                activeOpacity={0.8}
                onPress={() =>
                  navigation.navigate('PatientCard', {
                    patientId: item.patient_id,
                    patientName,
                  })
                }
              >
                <View style={styles.cardTop}>
                  <View style={styles.timeBadge}>
                    <Ionicons name="time-outline" size={15} color={colors.primaryDark} />
                    <Text style={styles.timeText}>
                      {startHm}–{endHm}
                    </Text>
                    <Text style={styles.durationText}>
                      ({formatDurationSeconds(totalDuration)})
                    </Text>
                  </View>
                  <StatusBadge status={item.status} recStatus={item.rec_status} />
                </View>

                <Text style={styles.patientName}>{patientName}</Text>

                <View style={styles.servicesBox}>
                  {serviceList.length > 0 ? (
                    serviceList.map((name, idx) => (
                      <Text key={idx} style={styles.serviceItem}>
                        • {name}
                      </Text>
                    ))
                  ) : (
                    <Text style={styles.serviceItem}>• Консультация</Text>
                  )}
                </View>

                {item.comment ? (
                  <Text style={styles.commentText}>Комментарий: {item.comment}</Text>
                ) : null}

                <View style={styles.cardFooter}>
                  <TouchableOpacity
                    style={styles.footerBtn}
                    onPress={() =>
                      navigation.navigate('PatientCard', {
                        patientId: item.patient_id,
                        patientName,
                      })
                    }
                  >
                    <Ionicons name="person-outline" size={15} color={colors.primaryDark} />
                    <Text style={styles.footerBtnText}>Карта пациента</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.footerBtnOutline}
                    onPress={() =>
                      navigation.navigate('LocalProtocol', {
                        patientId: item.patient_id,
                        patientName,
                        appointmentId: item.id,
                      })
                    }
                  >
                    <Ionicons name="document-text-outline" size={15} color={colors.textSecondary} />
                    <Text style={styles.footerBtnOutlineText}>Протокол</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  calendarBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm + 2,
  },
  calendarRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  dayPill: {
    minWidth: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  dayPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dayWeekday: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  dayDate: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
    marginTop: 2,
  },
  dayTextActive: {
    color: '#FFFFFF',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  dayHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  timeText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  durationText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sm + 2,
  },
  servicesBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm + 2,
    borderRadius: radius.sm,
    gap: 3,
  },
  serviceItem: {
    fontSize: 13,
    color: colors.text,
  },
  commentText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.xs + 2,
    fontStyle: 'italic',
  },
  cardFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  footerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  footerBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  footerBtnOutlineText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
});