import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { rescheduleAppointment } from '../../api/endpoints';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/StateViews';
import { useBookingAvailability } from '../../hooks/useMyDocQueries';
import { PatientStackParamList } from '../../navigation/types';
import { colors, radius, spacing } from '../../theme/theme';
import {
  addDaysYmd,
  formatWeekdayShort,
  formatYmdDayMonth,
  formatYmdToRu,
  getAlmatyTodayYmd,
  sliceAvailabilitySlots,
  unixToAlmatyDateYmd,
  unixToAlmatyTimeHm,
} from '../../utils/date';

export function RescheduleScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<PatientStackParamList, 'Reschedule'>>();
  const queryClient = useQueryClient();
  const { appointment } = route.params;

  const serviceIdsCsv = useMemo(() => {
    const ids = (appointment.details || []).map((d) => d.service_id).filter(Boolean);
    return ids.length > 0 ? ids.join(',') : '101';
  }, [appointment.details]);

  const totalDuration = useMemo(() => {
    const sum = (appointment.details || []).reduce((acc, d) => acc + (d.duration || 0), 0);
    return sum > 0 ? sum : 1800;
  }, [appointment.details]);

  const [selectedDate, setSelectedDate] = useState<string>(
    unixToAlmatyDateYmd(appointment.timefrom) || getAlmatyTodayYmd()
  );
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  const availabilityQuery = useBookingAvailability({
    branchId: appointment.branch_id,
    serviceIds: serviceIdsCsv,
    staffId: appointment.master_id,
    datetime: selectedDate,
  });

  const availableDates = useMemo(() => {
    const apiDates = availabilityQuery.data?.available_dates || [];
    if (apiDates.length > 0) return apiDates;
    const today = getAlmatyTodayYmd();
    return Array.from({ length: 7 }, (_, i) => addDaysYmd(today, i));
  }, [availabilityQuery.data?.available_dates]);

  const slicedTimes = useMemo(() => {
    const windows = availabilityQuery.data?.slots || [];
    return sliceAvailabilitySlots(windows, totalDuration, selectedDate, 15);
  }, [availabilityQuery.data?.slots, selectedDate, totalDuration]);

  const handleSave = async () => {
    if (lockRef.current || submitting || !selectedTime) return;
    lockRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      await rescheduleAppointment(appointment.id, {
        day: selectedDate,
        time_from: selectedTime,
        master_id: appointment.master_id,
        service_ids: serviceIdsCsv,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['journal', 'patient', appointment.branch_id] }),
        queryClient.invalidateQueries({
          queryKey: ['bookingavailability', appointment.branch_id],
        }),
      ]);

      Alert.alert(
        'Запись перенесена',
        `Новое время: ${formatYmdToRu(selectedDate)} в ${selectedTime}`,
        [{ text: 'ОК', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не удалось перенести запись.');
      setSelectedTime(null);
      void availabilityQuery.refetch();
    } finally {
      setSubmitting(false);
      lockRef.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.currentBox}>
          <Text style={styles.currentLabel}>Текущая запись</Text>
          <Text style={styles.currentVal}>
            {formatYmdToRu(unixToAlmatyDateYmd(appointment.timefrom))} в{' '}
            {unixToAlmatyTimeHm(appointment.timefrom)}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Выберите новую дату</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.datesRow}
        >
          {availableDates.map((ymd) => {
            const active = selectedDate === ymd;
            return (
              <TouchableOpacity
                key={ymd}
                style={[styles.datePill, active && styles.datePillActive]}
                onPress={() => {
                  setSelectedDate(ymd);
                  setSelectedTime(null);
                }}
              >
                <Text style={[styles.dateWeekday, active && styles.dateTextActive]}>
                  {formatWeekdayShort(ymd)}
                </Text>
                <Text style={[styles.dateDay, active && styles.dateTextActive]}>
                  {formatYmdDayMonth(ymd)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionTitle}>Доступное время</Text>
        {availabilityQuery.isLoading ? (
          <LoadingSkeleton count={1} />
        ) : availabilityQuery.isError ? (
          <ErrorState
            message={availabilityQuery.error.message}
            onRetry={() => void availabilityQuery.refetch()}
          />
        ) : slicedTimes.length === 0 ? (
          <EmptyState
            icon="time-outline"
            title="Нет свободных слотов"
            subtitle="Выберите другую дату"
          />
        ) : (
          <View style={styles.slotsGrid}>
            {slicedTimes.map((timeHm) => {
              const active = selectedTime === timeHm;
              return (
                <TouchableOpacity
                  key={timeHm}
                  style={[styles.slotBtn, active && styles.slotBtnActive]}
                  onPress={() => {
                    setSelectedTime(timeHm);
                    setErrorMsg(null);
                  }}
                >
                  <Text style={[styles.slotText, active && styles.slotTextActive]}>
                    {timeHm}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={[
            styles.submitBtn,
            (!selectedTime || submitting) && styles.submitBtnDisabled,
          ]}
          disabled={!selectedTime || submitting}
          onPress={() => void handleSave()}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Сохранить перенос</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  currentBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  currentLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  currentVal: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  datesRow: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  datePill: {
    minWidth: 74,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  datePillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateWeekday: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  dateDay: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    marginTop: 2,
  },
  dateTextActive: {
    color: '#FFFFFF',
  },
  slotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  slotBtn: {
    width: '23%',
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  slotText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  slotTextActive: {
    color: '#FFFFFF',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.lg,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.danger,
  },
  submitBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.55,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});