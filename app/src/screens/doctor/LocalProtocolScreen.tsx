import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DoctorStackParamList } from '../../navigation/types';
import { colors, radius, spacing } from '../../theme/theme';
import { LOCAL_PROTOCOLS_STORAGE_KEY, LocalProtocolNote } from './PatientCardScreen';

export const LocalProtocolScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<DoctorStackParamList, 'LocalProtocol'>>();
  const { patientId, patientName, appointmentId } = route.params;

  const [complaints, setComplaints] = useState('');
  const [status, setStatus] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotes, setSavedNotes] = useState<LocalProtocolNote[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(LOCAL_PROTOCOLS_STORAGE_KEY);
        if (raw) {
          const all = JSON.parse(raw) as LocalProtocolNote[];
          setSavedNotes(all.filter((n) => n.patientId === patientId));
        }
      } catch {
        // Ignore storage read error
      }
    })();
  }, [patientId]);

  const handleSave = async () => {
    if (!complaints.trim() && !diagnosis.trim() && !recommendations.trim()) {
      Alert.alert('Пустая заметка', 'Заполните хотя бы одно поле протокола.');
      return;
    }

    setSaving(true);
    try {
      const raw = await AsyncStorage.getItem(LOCAL_PROTOCOLS_STORAGE_KEY);
      const all: LocalProtocolNote[] = raw ? (JSON.parse(raw) as LocalProtocolNote[]) : [];

      const newNote: LocalProtocolNote = {
        id: `proto-${Date.now()}`,
        patientId,
        patientName: patientName || `Пациент #${patientId}`,
        appointmentId,
        complaints: complaints.trim(),
        status: status.trim(),
        diagnosis: diagnosis.trim(),
        recommendations: recommendations.trim(),
        createdAtIso: new Date().toISOString(),
      };

      const next = [newNote, ...all];
      await AsyncStorage.setItem(LOCAL_PROTOCOLS_STORAGE_KEY, JSON.stringify(next));
      setSavedNotes(next.filter((n) => n.patientId === patientId));
      setComplaints('');
      setStatus('');
      setDiagnosis('');
      setRecommendations('');

      Alert.alert(
        'Сохранено локально',
        'Заметка сохранена на устройстве (в МИС MyDoc не отправлена, так как метод API отсутствует).',
        [{ text: 'ОК', onPress: () => navigation.goBack() }]
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.warningBanner}>
            <Ionicons name="warning-outline" size={20} color={colors.demoBannerText} />
            <Text style={styles.warningText}>
              Раздел «Протоколы» работает как локальный черновик: заметка сохраняется на
              устройстве и не синхронизируется с MyDoc — нужен метод API для протоколов и
              шаблонов.
            </Text>
          </View>

          <Text style={styles.patientTitle}>
            Пациент: {patientName || `#${patientId}`}
          </Text>

          <Text style={styles.label}>Жалобы</Text>
          <TextInput
            style={styles.textarea}
            multiline
            placeholder="Опишите жалобы пациента..."
            placeholderTextColor={colors.textMuted}
            value={complaints}
            onChangeText={setComplaints}
          />

          <Text style={styles.label}>Объективный осмотр</Text>
          <TextInput
            style={styles.textarea}
            multiline
            placeholder="АД, ЧСС, температура, статус..."
            placeholderTextColor={colors.textMuted}
            value={status}
            onChangeText={setStatus}
          />

          <Text style={styles.label}>Предварительный диагноз</Text>
          <TextInput
            style={styles.input}
            placeholder="Например: J06.9 Острая инфекция ВДП"
            placeholderTextColor={colors.textMuted}
            value={diagnosis}
            onChangeText={setDiagnosis}
          />

          <Text style={styles.label}>Рекомендации</Text>
          <TextInput
            style={styles.textarea}
            multiline
            placeholder="Назначения и план наблюдения..."
            placeholderTextColor={colors.textMuted}
            value={recommendations}
            onChangeText={setRecommendations}
          />

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={() => void handleSave()}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>Сохранить заметку локально</Text>
          </TouchableOpacity>

          {savedNotes.length > 0 ? (
            <View style={styles.historyBox}>
              <Text style={styles.historyTitle}>
                Сохранённые локальные черновики ({savedNotes.length})
              </Text>
              {savedNotes.map((n) => (
                <View key={n.id} style={styles.noteItem}>
                  <Text style={styles.noteDate}>
                    {new Date(n.createdAtIso).toLocaleString('ru-RU')}
                  </Text>
                  {n.diagnosis ? <Text style={styles.noteText}>Диагноз: {n.diagnosis}</Text> : null}
                  {n.complaints ? <Text style={styles.noteText}>Жалобы: {n.complaints}</Text> : null}
                  {n.recommendations ? (
                    <Text style={styles.noteText}>Рекомендации: {n.recommendations}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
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
  warningBanner: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.demoBannerBg,
    borderWidth: 1,
    borderColor: colors.demoBannerBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  warningText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.demoBannerText,
    lineHeight: 18,
  },
  patientTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    fontSize: 14,
    color: colors.text,
  },
  textarea: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 82,
    textAlignVertical: 'top',
    fontSize: 14,
    color: colors.text,
  },
  saveBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  historyBox: {
    marginTop: spacing.xl,
    gap: spacing.sm,
  },
  historyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  noteItem: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  noteDate: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  noteText: {
    fontSize: 13,
    color: colors.text,
  },
});