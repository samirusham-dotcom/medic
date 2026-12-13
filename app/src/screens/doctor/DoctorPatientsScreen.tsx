import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenWrapper } from '../../components/ScreenWrapper';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../components/StateViews';
import { usePatientsList } from '../../hooks/useMyDocQueries';
import { DoctorStackParamList, DoctorTabParamList } from '../../navigation/types';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import { formatPhoneMask, maskIin } from '../../utils/format';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<DoctorTabParamList, 'DoctorPatients'>,
  NativeStackNavigationProp<DoctorStackParamList>
>;

export const DoctorPatientsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { selectedBranchId } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const patientsQuery = usePatientsList(selectedBranchId, appliedQuery);

  return (
    <ScreenWrapper title="Пациенты" subtitle="Поиск по ФИО или номеру телефона">
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="ФИО или телефон..."
            placeholderTextColor={colors.textMuted}
            value={searchInput}
            onChangeText={setSearchInput}
            onSubmitEditing={() => setAppliedQuery(searchInput.trim())}
            returnKeyType="search"
          />
          {searchInput ? (
            <TouchableOpacity
              onPress={() => {
                setSearchInput('');
                setAppliedQuery('');
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.searchBtn}
          onPress={() => setAppliedQuery(searchInput.trim())}
        >
          <Text style={styles.searchBtnText}>Найти</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={patientsQuery.isRefetching}
            onRefresh={() => void patientsQuery.refetch()}
            tintColor={colors.primary}
          />
        }
      >
        {patientsQuery.isLoading ? (
          <LoadingSkeleton count={4} />
        ) : patientsQuery.isError ? (
          <ErrorState
            message={patientsQuery.error.message}
            onRetry={() => void patientsQuery.refetch()}
          />
        ) : (patientsQuery.data || []).length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="Пациенты не найдены"
            subtitle="Попробуйте изменить поисковый запрос или выбрать другой филиал"
          />
        ) : (
          (patientsQuery.data || []).map((p) => (
            <TouchableOpacity
              key={p.id}
              style={styles.patientCard}
              activeOpacity={0.75}
              onPress={() =>
                navigation.navigate('PatientCard', {
                  patientId: p.id,
                  patientName: p.fio,
                })
              }
            >
              <View style={styles.avatar}>
                <Ionicons name="person" size={20} color={colors.primaryDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fio}>{p.fio}</Text>
                <Text style={styles.meta}>
                  {formatPhoneMask(p.phone)} • ИИН: {maskIin(p.iin)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  searchBarWrap: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  searchBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  patientCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm + 2,
    minHeight: 64,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fio: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  meta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
});