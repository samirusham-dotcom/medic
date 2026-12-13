import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PatientSeeingRecord } from '../../api/types';
import { AppointmentCard } from '../../components/AppointmentCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/StateViews';
import {
  useBookingServices,
  useBookingStaff,
  useBranches,
  usePatientById,
  usePatientJournal,
  usePatientSeeing,
  useServicesCatalog,
} from '../../hooks/useMyDocQueries';
import { DoctorStackParamList } from '../../navigation/types';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import { formatPhoneMask, maskIin } from '../../utils/format';

export const LOCAL_PROTOCOLS_STORAGE_KEY = 'mydoc_local_protocols_v1';

export interface LocalProtocolNote {
  id: string;
  patientId: number;
  patientName: string;
  appointmentId?: number;
  complaints: string;
  status: string;
  diagnosis: string;
  recommendations: string;
  createdAtIso: string;
}

export const PatientCardScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<DoctorStackParamList>>();
  const route = useRoute<RouteProp<DoctorStackParamList, 'PatientCard'>>();
  const { patientId, patientName } = route.params;
  const { selectedBranchId } = useAuth();

  const patientQuery = usePatientById(patientId);
  const journalQuery = usePatientJournal(null, patientId);
  const seeingQuery = usePatientSeeing(null, patientId);
  const branchesQuery = useBranches();
  const staffQuery = useBookingStaff(selectedBranchId);
  const bookingServicesQuery = useBookingServices(selectedBranchId);
  const servicesCatalogQuery = useServicesCatalog(selectedBranchId);

  const [localProtocols, setLocalProtocols] = useState<LocalProtocolNote[]>([]);

  const loadLocalProtocols = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(LOCAL_PROTOCOLS_STORAGE_KEY);
      if (!raw) {
        setLocalProtocols([]);
        return;
      }
      const parsed = JSON.parse(raw) as LocalProtocolNote[];
      setLocalProtocols(parsed.filter((n) => n.patientId === patientId));
    } catch {
      setLocalProtocols([]);
    }
  }, [patientId]);

  useFocusEffect(
    useCallback(() => {
      void loadLocalProtocols();
    }, [loadLocalProtocols])
  );

  const branchesMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of branchesQuery.data || []) map.set(b.id, b.short_name || b.name);
    return map;
  }, [branchesQuery.data]);

  const staffMap = useMemo(() => {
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

  const patient = patientQuery.data;
  const displayFio = patient?.fio || patientName || `Пациент #${patientId}`;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={
              patientQuery.isRefetching || journalQuery.isRefetching || seeingQuery.isRefetching
            }
            onRefresh={() => {
              void patientQuery.refetch();
              void journalQuery.refetch();
              void seeingQuery.refetch();
              void loadLocalProtocols();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Карточка пациента */}
        {patientQuery.isLoading && !patient ? (
          <LoadingSkeleton count={1} />
        ) : patientQuery.isError && !patient ? (
          <ErrorState
            message={patientQuery.error.message}
            onRetry={() => void patientQuery.refetch()}
          />
        ) : (
          <View style={styles.profileCard}>
            <Text style={styles.fio}>{displayFio}</Text>
            <Text style={styles.metaText}>ID в МИС: #{patientId}</Text>
            {patient ? (
              <View style={styles.metaGrid}>
                <Text style={styles.metaRow}>Телефон: {formatPhoneMask(patient.phone)}</Text>
                <Text style={styles.metaRow}>ИИН: {maskIin(patient.iin)}</Text>
                {patient.dob ? (
                  <Text style={styles.metaRow}>Дата рождения: {patient.dob}</Text>
                ) : null}
                {patient.sex !== undefined ? (
                  <Text style={styles.metaRow}>
                    Пол: {String(patient.sex) === '1' ? 'Мужской' : 'Женский'}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.protocolBtn}
              onPress={() =>
                navigation.navigate('LocalProtocol', {
                  patientId,
                  patientName: displayFio,
                })
              }
            >
              <Ionicons name="create-outline" size={18} color="#FFFFFF" />
              <Text style={styles.protocolBtnText}>Создать заметку протокола (локально)</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Локальные заметки протоколов */}
        {localProtocols.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Локальные заметки протоколов</Text>
            <Text style={styles.localWarning}>
              Хранятся только на устройстве — не синхронизируются с MyDoc.
            </Text>
            {localProtocols.map((note) => (
              <View key={note.id} style={styles.localNoteCard}>
                <Text style={styles.localNoteDate}>
                  {new Date(note.createdAtIso).toLocaleString('ru-RU')}
                </Text>
                {note.diagnosis ? (
                  <Text style={styles.localNoteLine}>
                    <Text style={{ fontWeight: '700' }}>Диагноз: </Text>
                    {note.diagnosis}
                  </Text>
                ) : null}
                {note.complaints ? (
                  <Text style={styles.localNoteLine}>
                    <Text style={{ fontWeight: '700' }}>Жалобы: </Text>
                    {note.complaints}
                  </Text>
                ) : null}
                {note.recommendations ? (
                  <Text style={styles.localNoteLine}>
                    <Text style={{ fontWeight: '700' }}>Рекомендации: </Text>
                    {note.recommendations}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* История обращений и осмотров */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>История обращений и осмотров</Text>
          {journalQuery.isLoading ? (
            <LoadingSkeleton count={2} />
          ) : journalQuery.isError ? (
            <ErrorState
              message={journalQuery.error.message}
              onRetry={() => void journalQuery.refetch()}
            />
          ) : (journalQuery.data || []).length === 0 ? (
            <EmptyState
              icon="folder-open-outline"
              title="Обращений не найдено"
              subtitle="У этого пациента пока нет записей в журнале МИС"
            />
          ) : (
            (journalQuery.data || []).map((item) => (
              <AppointmentCard
                key={item.id}
                item={item}
                branchName={branchesMap.get(item.branch_id)}
                doctorName={staffMap.get(item.master_id) || item.master_name}
                serviceNames={(item.details || []).map(
                  (d) =>
                    d.service_name || serviceNameMap.get(d.service_id) || `Услуга #${d.service_id}`
                )}
                seeing={seeingByJournalId.get(item.id)}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fio: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  metaGrid: {
    marginTop: spacing.md,
    gap: 5,
  },
  metaRow: {
    fontSize: 14,
    color: colors.text,
  },
  protocolBtn: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    minHeight: 46,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  protocolBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  section: {
    marginTop: spacing.xl,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  localWarning: {
    fontSize: 12,
    color: colors.demoBannerText,
    marginBottom: spacing.sm,
  },
  localNoteCard: {
    backgroundColor: colors.demoBannerBg,
    borderWidth: 1,
    borderColor: colors.demoBannerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: 4,
  },
  localNoteDate: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.demoBannerText,
  },
  localNoteLine: {
    fontSize: 13,
    color: colors.text,
  },
});