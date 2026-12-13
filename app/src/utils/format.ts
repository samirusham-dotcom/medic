import { colors } from '../theme/theme';

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) {
    return `7${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `7${digits}`;
  }
  return digits.slice(0, 11);
}

export function formatPhoneMask(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('8')) {
    digits = `7${digits.slice(1)}`;
  } else if (!digits.startsWith('7')) {
    digits = `7${digits}`;
  }
  digits = digits.slice(0, 11);

  const p1 = digits.slice(1, 4);
  const p2 = digits.slice(4, 7);
  const p3 = digits.slice(7, 9);
  const p4 = digits.slice(9, 11);

  let out = '+7';
  if (p1.length > 0) out += ` (${p1}`;
  if (p1.length === 3) out += ')';
  if (p2.length > 0) out += ` ${p2}`;
  if (p3.length > 0) out += `-${p3}`;
  if (p4.length > 0) out += `-${p4}`;
  return out;
}

export function isValidKzPhone(raw: string): boolean {
  const normalized = normalizePhone(raw);
  return /^7\d{10}$/.test(normalized);
}

export function maskIin(iin?: string | null): string {
  if (!iin) return 'Не указан';
  const clean = iin.replace(/\D/g, '');
  if (clean.length < 6) return '••••••';
  return `${clean.slice(0, 4)} •••••• ${clean.slice(-2)}`;
}

export function formatMoneyKzt(amount?: number | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return '—';
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} ₸`;
}

export function formatPriceRangeKzt(
  cost?: number,
  minCost?: number,
  maxCost?: number
): string {
  if (minCost && maxCost && minCost !== maxCost) {
    return `${formatMoneyKzt(minCost)} – ${formatMoneyKzt(maxCost)}`;
  }
  if (cost && cost > 0) return formatMoneyKzt(cost);
  if (minCost && minCost > 0) return formatMoneyKzt(minCost);
  if (maxCost && maxCost > 0) return formatMoneyKzt(maxCost);
  return 'По прайсу клиники';
}

export interface AppointmentStatusInfo {
  label: string;
  color: string;
  bg: string;
}

export function getAppointmentStatusInfo(
  status?: number,
  recStatus?: number
): AppointmentStatusInfo {
  if (recStatus === 0) {
    return { label: 'Отменена', color: colors.danger, bg: colors.dangerBg };
  }
  switch (status) {
    case 1:
      return { label: 'Ожидание', color: colors.warning, bg: colors.warningBg };
    case 2:
      return { label: 'Пришёл', color: colors.success, bg: colors.successBg };
    case 3:
      return { label: 'Не пришёл', color: colors.danger, bg: colors.dangerBg };
    case 4:
      return { label: 'Подтверждён', color: colors.info, bg: colors.infoBg };
    case 5:
      return { label: 'Есть предоплата', color: colors.primaryDark, bg: colors.primaryLight };
    default:
      return { label: 'Запланирован', color: colors.textSecondary, bg: colors.surfaceMuted };
  }
}