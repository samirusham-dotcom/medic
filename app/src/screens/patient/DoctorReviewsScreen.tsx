import { RouteProp, useRoute } from '@react-navigation/native';
import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LoadingSkeleton } from '../../components/StateViews';
import { useReviews } from '../../hooks/useMyDocQueries';
import { PatientStackParamList } from '../../navigation/types';
import { colors } from '../../theme/theme';

export const DoctorReviewsScreen: React.FC = () => {
  const { params } = useRoute<RouteProp<PatientStackParamList, 'DoctorReviews'>>();
  const staff = params.staff;
  const reviews = useReviews(staff.id);
  const list = (Array.isArray(reviews.data) ? reviews.data : []) as any[];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.name}>{staff.fullname}</Text>
        {staff.position ? <Text style={styles.muted}>{staff.position}</Text> : null}
        <Text style={styles.rating}>
          {staff.rating ? `★ ${staff.rating}/5` : 'Нет оценок'} · отзывов: {staff.reviews_count || 0}
        </Text>
      </View>

      {reviews.isLoading ? (
        <LoadingSkeleton count={3} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item, i) => String(item.id ?? i)}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={<Text style={styles.muted}>Отзывов пока нет</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.stars}>{'★'.repeat(Math.max(0, Math.min(5, Number(item.rating || item.stars || 0))))}</Text>
              <Text style={styles.text}>{item.comment || item.text || item.review || '—'}</Text>
              <Text style={styles.muted}>
                {item.patient_name || item.author || item.client_name || 'Пациент'}
                {item.created_at || item.date_added ? ` · ${item.created_at || item.date_added}` : ''}
              </Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
  rating: { marginTop: 6, color: colors.primary, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, marginBottom: 10 },
  stars: { color: '#F5A623', fontSize: 16 },
  text: { color: colors.text, marginVertical: 6, fontSize: 14 },
});