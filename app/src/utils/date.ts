const ALMATY_OFFSET_MS = 5 * 60 * 60 * 1000;

const MONTHS_RU = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

const WEEKDAYS_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toAlmatyDate(unixMs: number): Date {
  return new Date(unixMs + ALMATY_OFFSET_MS);
}

export function normalizeUnixSeconds(ts: number): number {
  if (!Number.isFinite(ts) || ts <= 0) return 0;
  return ts > 1_000_000_000_000 ? Math.floor(ts / 1000) : Math.floor(ts);
}

export function getAlmatyNowSecondsOfDay(): number {
  const shifted = toAlmatyDate(Date.now());
  return (
    shifted.getUTCHours() * 3600 +
    shifted.getUTCMinutes() * 60 +
    shifted.getUTCSeconds()
  );
}

export function getAlmatyTodayYmd(): string {
  const shifted = toAlmatyDate(Date.now());
  const y = shifted.getUTCFullYear();
  const m = pad2(shifted.getUTCMonth() + 1);
  const d = pad2(shifted.getUTCDate());
  return `${y}-${m}-${d}`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const utcMs = Date.UTC(y, (m || 1) - 1, d || 1) + days * 86_400_000;
  const dt = new Date(utcMs);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function unixToAlmatyDateYmd(unixTs: number): string {
  const sec = normalizeUnixSeconds(unixTs);
  if (!sec) return '';
  const shifted = toAlmatyDate(sec * 1000);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(
    shifted.getUTCDate()
  )}`;
}

export function unixToAlmatyTimeHm(unixTs: number): string {
  const sec = normalizeUnixSeconds(unixTs);
  if (!sec) return '--:--';
  const shifted = toAlmatyDate(sec * 1000);
  return `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
}

export function almatyYmdHmToUnixSeconds(ymd: string, hm: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  const [hh, mm] = hm.split(':').map(Number);
  const utcMs = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0) - ALMATY_OFFSET_MS;
  return Math.floor(utcMs / 1000);
}

export function formatYmdToRu(ymd: string): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd || '—';
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS_RU[(m || 1) - 1]} ${y}`;
}

export function formatYmdDayMonth(ymd: string): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd || '—';
  const [, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS_RU[(m || 1) - 1]}`;
}

export function formatWeekdayShort(ymd: string): string {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return WEEKDAYS_RU[dt.getUTCDay()];
}

export function formatDurationSeconds(seconds?: number): string {
  if (!seconds || seconds <= 0) return '30 мин';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} мин`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${h} ч ${rem} мин` : `${h} ч`;
}

export function secondsFromMidnightToHm(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${pad2(h)}:${pad2(m)}`;
}

export function hmToSecondsFromMidnight(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return (h || 0) * 3600 + (m || 0) * 60;
}

export interface AvailabilityWindowInput {
  from: number;
  to: number;
  from_time?: string;
  to_time?: string;
}

/**
 * Нарезает свободные окна /bookingavailability на конкретные времена старта.
 * Гарантирует: старт + durationSec <= конец окна.
 * Если дата — сегодня (по Asia/Almaty), отсекает прошедшее время.
 */
export function sliceAvailabilitySlots(
  windows: AvailabilityWindowInput[],
  serviceDurationSeconds: number,
  targetYmd: string,
  stepMinutes: 15 | 30 = 15
): string[] {
  const durationSec = serviceDurationSeconds > 0 ? serviceDurationSeconds : 1800;
  const stepSec = stepMinutes * 60;
  const isToday = targetYmd === getAlmatyTodayYmd();
  const minStartTodaySec = getAlmatyNowSecondsOfDay() + 300;
  const results = new Set<string>();

  for (const w of windows) {
    const startSec =
      typeof w.from === 'number' && w.from >= 0
        ? w.from
        : w.from_time
        ? hmToSecondsFromMidnight(w.from_time)
        : 0;
    const endSec =
      typeof w.to === 'number' && w.to > 0
        ? w.to
        : w.to_time
        ? hmToSecondsFromMidnight(w.to_time)
        : 0;

    if (endSec <= startSec) continue;

    // Выравниваем старт по сетке шага
    const alignedStart = Math.ceil(startSec / stepSec) * stepSec;
    for (let cursor = alignedStart; cursor + durationSec <= endSec; cursor += stepSec) {
      if (isToday && cursor < minStartTodaySec) {
        continue;
      }
      results.add(secondsFromMidnightToHm(cursor));
    }
  }

  return Array.from(results).sort();
}
const MIN_FULL_TS = 1_000_000_000; // всё меньше этого — секунды от начала суток

export function isFullUnix(ts: unknown): boolean {
  const n = Number(ts);
  return Number.isFinite(n) && n >= MIN_FULL_TS;
}

function dayToYmd(day: unknown): string {
  if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}/.test(day)) return day.slice(0, 10);
  return unixToAlmatyDateYmd(Number(day));
}

function timeToHm(v: unknown): string {
  if (typeof v === 'string' && /^\d{1,2}:\d{2}/.test(v)) return v.slice(0, 5).padStart(5, '0');
  const n = Number(v);
  if (v === null || v === undefined || !Number.isFinite(n) || n < 0) return '--:--';
  return secondsFromMidnightToHm(n);
}

export function resolveRecordTimes(item: { day?: any; timefrom?: any; timeto?: any }) {
  if (isFullUnix(item.timefrom)) {
    const from = Number(item.timefrom);
    return {
      dateYmd: unixToAlmatyDateYmd(from),
      startHm: unixToAlmatyTimeHm(from),
      endHm: isFullUnix(item.timeto) ? unixToAlmatyTimeHm(Number(item.timeto)) : '--:--',
      startUnix: normalizeUnixSeconds(from),
    };
  }
  const dateYmd = dayToYmd(item.day);
  const startHm = timeToHm(item.timefrom);
  const endHm = timeToHm(item.timeto);
  const startUnix =
    dateYmd && startHm !== '--:--' ? almatyYmdHmToUnixSeconds(dateYmd, startHm) : 0;
  return { dateYmd, startHm, endHm, startUnix };
}