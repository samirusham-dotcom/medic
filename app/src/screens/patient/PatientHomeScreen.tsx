import { useNavigation } from '@react-navigation/native';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AppointmentCard } from '../../components/AppointmentCard';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { LoadingSkeleton } from '../../components/StateViews';
import { useBookingStaff, usePatientJournal } from '../../hooks/useMyDocQueries';
import { useAuth } from '../../store/authStore';
import { colors } from '../../theme/theme';
import { normalizeUnixSeconds } from '../../utils/date';

export const PatientHomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { patient, selectedBranchId } = useAuth();
  const patientId = (patient as any)?.id ?? null;
  const name: string = (patient as any)?.fio ?? (patient as any)?.name ?? '';

  const journal = usePatientJournal(selectedBranchId, patientId);
  const staff = useBookingStaff(selectedBranchId);
const [query, setQuery] = useState('');
  const nextAppointment = useMemo(() => {
    const records = (Array.isArray(journal.data) ? journal.data : []) as any[];
    const now = Math.floor(Date.now() / 1000);
    return (
      records
        .filter((r) => r.rec_status !== 0 && normalizeUnixSeconds(r.timefrom) >= now)
        .sort((a, b) => normalizeUnixSeconds(a.timefrom) - normalizeUnixSeconds(b.timefrom))[0] || null
    );
  }, [journal.data]);

const doctors = ((Array.isArray(staff.data) ? staff.data : []) as any[])
  .filter((d) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${d.fullname || ''} ${d.position || ''}`.toLowerCase().includes(q);
  })
  .slice(0, 30);
  return (
    <ScreenWrapper title="Главная" subtitle={name ? `Здравствуйте, ${name.split(' ')[1] || name}` : undefined}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"></ScrollView>
        <TouchableOpacity style={styles.cta} onPress={() => navigation.navigate('BookingFlow')}>
          <Text style={styles.ctaTitle}>Записаться к врачу</Text>
          <Text style={styles.ctaSub}>Выберите услугу, врача и удобное время</Text>
        </TouchableOpacity>

        <Text style={styles.section}>Ближайшая запись</Text>
        {journal.isLoading ? (
          <LoadingSkeleton count={1} />
        ) : nextAppointment ? (
          <AppointmentCard item={nextAppointment} isUpcoming />
        ) : (
          <Text style={styles.muted}>Предстоящих записей нет</Text>
        )}

        <Text style={styles.section}>Врачи клиники</Text>
        <TextInput
  style={styles.search}
  value={query}
  onChangeText={setQuery}
  placeholder="Поиск врача или специальности"
  autoCorrect={false}
/>
        {staff.isLoading ? (
          <LoadingSkeleton count={3} />
        ) : doctors.length === 0 ? (
          <Text style={styles.muted}>Нет доступных врачей для онлайн-записи</Text>
        ) : (
          doctors.map((d) => (
            <View key={d.id} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.docName}>{d.fullname}</Text>
                {d.position ? <Text style={styles.muted}>{d.position}</Text> : null}
                <Text style={styles.muted}>
                  {d.rating ? `Рейтинг ${d.rating}/5` : 'Нет оценок'} · отзывов: {d.reviews_count || 0}
                </Text>
              </View>
              <View style={styles.actions}>
                <TouchableOpacity onPress={() => navigation.navigate('BookingFlow', { preselectedStaffId: d.id })}>
                  <Text style={styles.link}>Записаться</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => navigation.navigate('DoctorReviews', { staff: d })}>
                  <Text style={[styles.link, { color: colors.textMuted }]}>Отзывы</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  cta: { backgroundColor: colors.primary, borderRadius: 16, padding: 18, marginBottom: 8 },
  ctaTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  ctaSub: { color: '#fff', opacity: 0.9, marginTop: 4 },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 20, marginBottom: 10 },
  search: {
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 12,
  paddingHorizontal: 14,
  paddingVertical: 10,
  fontSize: 15,
  color: colors.text,
  marginBottom: 12,
},
  muted: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  docName: { fontSize: 15, fontWeight: '700', color: colors.text },
  actions: { justifyContent: 'space-between', alignItems: 'flex-end' },
  link: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});