import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { JournalRecord, PatientSeeingRecord } from '../api/types';
import { colors, radius, spacing } from '../theme/theme';
import { formatDurationSeconds, formatYmdToRu, resolveRecordTimes } from '../utils/date';
import { formatMoneyKzt } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface AppointmentCardProps {
  item: JournalRecord;
  branchName?: string;
  doctorName?: string;
  serviceNames?: string[];
  seeing?: PatientSeeingRecord;
  isUpcoming?: boolean;
  onReschedule?: () => void;
  onCancel?: () => void;
  cancelBusy?: boolean;
}

export const AppointmentCard: React.FC<AppointmentCardProps> = ({
  item,
  branchName,
  doctorName,
  serviceNames,
  seeing,
  isUpcoming = false,
  onReschedule,
  onCancel,
  cancelBusy = false,
}) => {
  const { dateYmd, startHm, endHm } = resolveRecordTimes(item);
  const totalCost = (item.details || []).reduce((sum, d) => sum + (d.cost || 0), 0);
  const totalDuration = (item.details || []).reduce((sum, d) => sum + (d.duration || 0), 0);

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.dateRow}>
          <Ionicons name="calendar-outline" size={16} color={colors.primary} />
          <Text style={styles.dateText}>{formatYmdToRu(dateYmd)}</Text>
          <Text style={styles.timeText}>
            {startHm}–{endHm}
          </Text>
        </View>
        <StatusBadge status={item.status} recStatus={item.rec_status} />
      </View>

      <Text style={styles.doctorName}>
        {doctorName || item.master_name || `Врач #${item.master_id}`}
      </Text>

      {branchName ? (
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.metaText}>{branchName}</Text>
        </View>
      ) : null}

      <View style={styles.servicesBox}>
        {serviceNames && serviceNames.length > 0 ? (
          serviceNames.map((name, idx) => (
            <Text key={idx} style={styles.serviceLine}>
              • {name}
            </Text>
          ))
        ) : (
          <Text style={styles.serviceLine}>• Консультация / приём</Text>
        )}
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.durationText}>{formatDurationSeconds(totalDuration)}</Text>
        <Text style={styles.costText}>{totalCost > 0 ? formatMoneyKzt(totalCost) : 'По прайсу'}</Text>
      </View>

      {item.comment ? <Text style={styles.comment}>Комментарий: {item.comment}</Text> : null}

      {seeing ? (
        <View style={styles.seeingBox}>
          <Text style={styles.seeingTitle}>Данные осмотра (MyDoc)</Text>
          {seeing.diagnosis ? (
            <Text style={styles.seeingLine}>
              <Text style={styles.seeingLabel}>Диагноз: </Text>
              {seeing.diagnosis}
            </Text>
          ) : null}
          {seeing.complaints ? (
            <Text style={styles.seeingLine}>
              <Text style={styles.seeingLabel}>Жалобы: </Text>
              {seeing.complaints}
            </Text>
          ) : null}
          {seeing.recommendations ? (
            <Text style={styles.seeingLine}>
              <Text style={styles.seeingLabel}>Рекомендации: </Text>
              {seeing.recommendations}
            </Text>
          ) : null}
          {Array.isArray(seeing.details) && seeing.details.length > 0 ? (
            <View style={styles.seeingDetails}>
              {seeing.details.map((d, idx) => (
                <Text key={idx} style={styles.seeingDetailLine}>
                  • {d.title || d.name || 'Параметр'}: {d.value || d.text || d.description || '—'}
                </Text>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {isUpcoming && item.rec_status === 1 ? (
        <View style={styles.actionsRow}>
          {onReschedule ? (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={onReschedule}
              activeOpacity={0.75}
            >
              <Ionicons name="time-outline" size={16} color={colors.primaryDark} />
              <Text style={styles.secondaryBtnText}>Перенести</Text>
            </TouchableOpacity>
          ) : null}
          {onCancel ? (
            <TouchableOpacity
              style={[styles.dangerBtn, cancelBusy && styles.disabledBtn]}
              onPress={onCancel}
              disabled={cancelBusy}
              activeOpacity={0.75}
            >
              <Ionicons name="close-circle-outline" size={16} color={colors.danger} />
              <Text style={styles.dangerBtnText}>
                {cancelBusy ? 'Отмена...' : 'Отменить'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    flex: 1,
  },
  servicesBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm + 2,
    borderRadius: radius.sm,
    gap: 3,
  },
  serviceLine: {
    fontSize: 13,
    color: colors.text,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm + 2,
  },
  durationText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  costText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  comment: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.xs + 2,
    fontStyle: 'italic',
  },
  seeingBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#99F6E4',
    gap: 4,
  },
  seeingTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primaryDark,
    marginBottom: 2,
  },
  seeingLine: {
    fontSize: 13,
    color: colors.text,
    lineHeight: 18,
  },
  seeingLabel: {
    fontWeight: '700',
  },
  seeingDetails: {
    marginTop: 4,
    gap: 2,
  },
  seeingDetailLine: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
    marginTop: spacing.md,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  dangerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.dangerBg,
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  disabledBtn: {
    opacity: 0.6,
  },
});