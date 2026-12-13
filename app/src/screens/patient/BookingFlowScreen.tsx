import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { createAppointment } from '../../api/endpoints';
import { BookingService, BookingStaff } from '../../api/types';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/StateViews';
import {
  useBookingAvailability,
  useBookingServices,
  useBookingStaff,
  useCountries,
  usePatientSources,
} from '../../hooks/useMyDocQueries';
import { PatientStackParamList, PatientTabParamList } from '../../navigation/types';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import {
  addDaysYmd,
  formatDurationSeconds,
  formatWeekdayShort,
  formatYmdDayMonth,
  formatYmdToRu,
  getAlmatyTodayYmd,
  sliceAvailabilitySlots,
} from '../../utils/date';
import { formatPriceRangeKzt } from '../../utils/format';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<PatientTabParamList, 'BookingFlow'>,
  NativeStackNavigationProp<PatientStackParamList>
>;

export const BookingFlowScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProp<PatientTabParamList, 'BookingFlow'>>();
  const queryClient = useQueryClient();
  const { patient, selectedBranchId } = useAuth();

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedService, setSelectedService] = useState<BookingService | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<BookingStaff | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getAlmatyTodayYmd());
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [slotStep, setSlotStep] = useState<15 | 30>(15);
  const [comment, setComment] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Защита от двойного нажатия (идемпотентность на клиенте)
  const submitLockRef = useRef(false);

  const servicesQuery = useBookingServices(selectedBranchId);
  const staffQuery = useBookingStaff(
    selectedBranchId,
    selectedService ? String(selectedService.id) : undefined
  );
  const countriesQuery = useCountries();
  const sourcesQuery = usePatientSources();

  const availabilityQuery = useBookingAvailability({
    branchId: selectedBranchId,
    serviceIds: selectedService ? String(selectedService.id) : '',
    staffId: selectedStaff?.id ?? null,
    datetime: selectedDate,
  });

  // При смене филиала полностью сбрасываем выбор, чтобы данные разных клиник не смешивались
  useEffect(() => {
    setSelectedCategoryId(null);
    setSelectedService(null);
    setSelectedStaff(null);
    setSelectedDate(getAlmatyTodayYmd());
    setSelectedTime(null);
    setBookingError(null);
  }, [selectedBranchId]);

  // Предвыбор врача, если перешли с Главной
  useEffect(() => {
    const staffId = route.params?.preselectedStaffId;
    if (staffId && staffQuery.data) {
      const match = staffQuery.data.find((d) => d.id === staffId);
      if (match) setSelectedStaff(match);
    }
  }, [route.params?.preselectedStaffId, staffQuery.data]);

  const categories = servicesQuery.data?.categories || [];
  const services = useMemo(() => {
    const all = servicesQuery.data?.services || [];
    if (!selectedCategoryId) return all;
    return all.filter((s) => s.cat_id === selectedCategoryId);
  }, [selectedCategoryId, servicesQuery.data?.services]);

  const availableDates = useMemo(() => {
    const apiDates = availabilityQuery.data?.available_dates || [];
    if (apiDates.length > 0) return apiDates;
    const today = getAlmatyTodayYmd();
    return Array.from({ length: 7 }, (_, i) => addDaysYmd(today, i));
  }, [availabilityQuery.data?.available_dates]);

  const slicedTimes = useMemo(() => {
    if (!selectedService || !selectedStaff) return [];
    const windows = availabilityQuery.data?.slots || [];
    const duration = selectedService.duration || selectedStaff.duration || 1800;
    return sliceAvailabilitySlots(windows, duration, selectedDate, slotStep);
  }, [availabilityQuery.data?.slots, selectedDate, selectedService, selectedStaff, slotStep]);

  const handleConfirmBooking = async () => {
    if (submitLockRef.current || isSubmitting) return;
    if (!selectedBranchId || !patient || !selectedService || !selectedStaff || !selectedTime) {
      setBookingError('Выберите услугу, врача, дату и время приёма.');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setBookingError(null);

    try {
      const countryList = countriesQuery.data || [];
      const kz = countryList.find((c) => c.name.toLowerCase().includes('казах'));
      const countryId = kz?.id ?? countryList[0]?.id ?? 1;
      const sourceId = sourcesQuery.data?.[0]?.id ?? 1;

      const res = await createAppointment({
        branch_id: selectedBranchId,
        master_id: selectedStaff.id,
        service_ids: String(selectedService.id),
        day: selectedDate,
        time_from: selectedTime,
        country_id: countryId,
        source: sourceId,
        cl_id: patient.id,
        comment: comment.trim() || undefined,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['journal', 'patient', selectedBranchId] }),
        queryClient.invalidateQueries({ queryKey: ['bookingavailability', selectedBranchId] }),
      ]);

      Alert.alert(
        'Запись подтверждена',
        `${selectedService.name}\nВрач: ${selectedStaff.fullname}\nДата: ${formatYmdToRu(
          res.day || selectedDate
        )} в ${res.time_from || selectedTime}`,
        [
          {
            text: 'К моим записям',
            onPress: () => {
              setSelectedTime(null);
              setComment('');
              navigation.navigate('MyAppointments');
            },
          },
        ]
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось создать запись.';
      setBookingError(msg);
      // Если время занято — сбрасываем слот и обновляем расписание
      setSelectedTime(null);
      void availabilityQuery.refetch();
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  return (
    <ScreenWrapper title="Запись на приём" subtitle="Шаг за шагом к нужному врачу">
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={servicesQuery.isRefetching || staffQuery.isRefetching}
            onRefresh={() => {
              void servicesQuery.refetch();
              void staffQuery.refetch();
              if (selectedService && selectedStaff) void availabilityQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* ШАГ 1: Категория и Услуга */}
        <Text style={styles.stepTitle}>1. Категория и услуга</Text>

        {servicesQuery.isLoading ? (
          <LoadingSkeleton count={2} />
        ) : servicesQuery.isError ? (
          <ErrorState
            message={servicesQuery.error.message}
            onRetry={() => void servicesQuery.refetch()}
          />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              <TouchableOpacity
                style={[styles.chip, !selectedCategoryId && styles.chipActive]}
                onPress={() => setSelectedCategoryId(null)}
              >
                <Text style={[styles.chipText, !selectedCategoryId && styles.chipTextActive]}>
                  Все категории
                </Text>
              </TouchableOpacity>
              {categories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedCategoryId(cat.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {services.length === 0 ? (
              <EmptyState
                icon="list-outline"
                title="Услуги не найдены"
                subtitle="В выбранном филиале или категории нет доступных услуг онлайн-записи"
              />
            ) : (
              <View style={{ gap: spacing.sm }}>
                {services.map((svc) => {
                  const active = selectedService?.id === svc.id;
                  return (
                    <TouchableOpacity
                      key={svc.id}
                      style={[styles.selectCard, active && styles.selectCardActive]}
                      onPress={() => {
                        setSelectedService(svc);
                        setSelectedTime(null);
                        setBookingError(null);
                      }}
                      activeOpacity={0.75}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{svc.name}</Text>
                        <Text style={styles.cardMeta}>
                          Длительность: {formatDurationSeconds(svc.duration)} •{' '}
                          {formatPriceRangeKzt(svc.cost, svc.minCost, svc.maxCost)}
                        </Text>
                      </View>
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={active ? colors.primary : colors.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}

        {/* ШАГ 2: Выбор врача */}
        {selectedService ? (
          <View style={styles.sectionBlock}>
            <Text style={styles.stepTitle}>2. Выберите врача</Text>
            {staffQuery.isLoading ? (
              <LoadingSkeleton count={2} />
            ) : staffQuery.isError ? (
              <ErrorState
                message={staffQuery.error.message}
                onRetry={() => void staffQuery.refetch()}
              />
            ) : (staffQuery.data || []).length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="Нет доступных врачей"
                subtitle="Попробуйте выбрать другую услугу"
              />
            ) : (
              <View style={{ gap: spacing.sm }}>
                {(staffQuery.data || []).map((doc) => {
                  const active = selectedStaff?.id === doc.id;
                  return (
                    <TouchableOpacity
                      key={doc.id}
                      style={[styles.selectCard, active && styles.selectCardActive]}
                      onPress={() => {
                        setSelectedStaff(doc);
                        setSelectedTime(null);
                        setBookingError(null);
                      }}
                      activeOpacity={0.75}
                    >
                      {doc.photo ? (
                        <Image source={{ uri: doc.photo }} style={styles.avatar} />
                      ) : (
                        <View style={styles.avatarPlaceholder}>
                          <Ionicons name="person" size={20} color={colors.primaryDark} />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{doc.fullname}</Text>
                        {doc.position ? <Text style={styles.cardMeta}>{doc.position}</Text> : null}
                        <View style={styles.docInline}>
                          <Ionicons name="star" size={13} color="#F59E0B" />
                          <Text style={styles.docRating}>
                            {(doc.rating ?? 5.0).toFixed(1)} ({doc.reviews_count ?? 0})
                          </Text>
                          <TouchableOpacity
                            onPress={() => navigation.navigate('DoctorReviews', { staff: doc })}
                          >
                            <Text style={styles.reviewsLink}>Отзывы</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Ionicons
                        name={active ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={active ? colors.primary : colors.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* ШАГ 3: Дата и свободные слоты */}
        {selectedService && selectedStaff ? (
          <View style={styles.sectionBlock}>
            <View style={styles.stepHeaderRow}>
              <Text style={styles.stepTitle}>3. Дата и время</Text>
              <View style={styles.stepToggle}>
                {([15, 30] as const).map((step) => (
                  <TouchableOpacity
                    key={step}
                    style={[styles.stepPill, slotStep === step && styles.stepPillActive]}
                    onPress={() => {
                      setSlotStep(step);
                      setSelectedTime(null);
                    }}
                  >
                    <Text
                      style={[styles.stepPillText, slotStep === step && styles.stepPillTextActive]}
                    >
                      {step} мин
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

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
                title="На эту дату нет свободных слотов"
                subtitle="Выберите другой день или врача"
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
                        setBookingError(null);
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
          </View>
        ) : null}

        {/* ШАГ 4: Подтверждение */}
        {selectedService && selectedStaff && selectedTime ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>4. Подтверждение записи</Text>
            <Text style={styles.confirmLine}>Услуга: {selectedService.name}</Text>
            <Text style={styles.confirmLine}>Врач: {selectedStaff.fullname}</Text>
            <Text style={styles.confirmLine}>
              Дата и время: {formatYmdToRu(selectedDate)} в {selectedTime}
            </Text>
            <Text style={styles.confirmLine}>
              Стоимость:{' '}
              {formatPriceRangeKzt(
                selectedStaff.cost ?? selectedService.cost,
                selectedService.minCost,
                selectedService.maxCost
              )}
            </Text>

            <TextInput
              style={styles.commentInput}
              placeholder="Комментарий к записи (необязательно)"
              placeholderTextColor={colors.textMuted}
              value={comment}
              onChangeText={setComment}
              multiline
            />

            {bookingError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={styles.errorBannerText}>{bookingError}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.confirmBtn, isSubmitting && styles.confirmBtnDisabled]}
              onPress={() => void handleConfirmBooking()}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.confirmBtnText}>Подтвердить запись</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm + 2,
  },
  sectionBlock: {
    marginTop: spacing.xl,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  selectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 64,
  },
  selectCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  cardMeta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  docRating: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  reviewsLink: {
    marginLeft: spacing.sm,
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  stepToggle: {
    flexDirection: 'row',
    gap: 6,
  },
  stepPill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepPillActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  stepPillTextActive: {
    color: colors.primaryDark,
  },
  datesRow: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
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
    fontWeight: '600',
    color: colors.textSecondary,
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
  confirmBox: {
    marginTop: spacing.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primaryDark,
    marginBottom: spacing.sm,
  },
  confirmLine: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 4,
  },
  commentInput: {
    marginTop: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 68,
    textAlignVertical: 'top',
    fontSize: 14,
    color: colors.text,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.danger,
  },
  confirmBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.7,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});