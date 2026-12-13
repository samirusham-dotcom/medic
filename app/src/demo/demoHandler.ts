import {
  AuthSessionResponse,
  CreateAppointmentPayload,
  CreatePatientPayload,
  JournalRecord,
  MyDocEnvelope,
  Patient,
  RescheduleAppointmentPayload,
  UserRole,
} from '../api/types';
import {
  addDaysYmd,
  almatyYmdHmToUnixSeconds,
  getAlmatyTodayYmd,
  hmToSecondsFromMidnight,
  secondsFromMidnightToHm,
  unixToAlmatyDateYmd,
  unixToAlmatyTimeHm,
} from '../utils/date';
import { normalizePhone } from '../utils/format';
import {
  createInitialDemoJournal,
  DEMO_BRANCHES,
  DEMO_CATEGORIES,
  DEMO_COMPILE_REVIEWS,
  DEMO_COUNTRIES,
  DEMO_PASSWORD,
  DEMO_PATIENT_SEEING,
  DEMO_PATIENTS,
  DEMO_POSITIONS,
  DEMO_REVIEWS,
  DEMO_SERVICES_BY_BRANCH,
  DEMO_SOURCES,
  DEMO_STAFF_BY_BRANCH,
  DEMO_USERS,
  DEMO_WORKTIME,
} from './demoData';

const demoPatientsState: Patient[] = [...DEMO_PATIENTS];
let demoJournalState: JournalRecord[] = createInitialDemoJournal();
let nextIdCounter = 7100;

function parsePathAndQuery(pathWithQuery: string): {
  path: string;
  query: Record<string, string>;
} {
  const [path, qs] = pathWithQuery.split('?');
  const query: Record<string, string> = {};
  if (qs) {
    for (const part of qs.split('&')) {
      if (!part) continue;
      const [k, v = ''] = part.split('=');
      query[decodeURIComponent(k)] = decodeURIComponent(v);
    }
  }
  return { path, query };
}

function ok<T>(Data: T, Pagination: MyDocEnvelope<T>['Pagination'] = null): MyDocEnvelope<T> {
  return { IsSuccess: true, Error: null, Data, Pagination };
}

function fail<T = null>(Error: string): MyDocEnvelope<T> {
  return { IsSuccess: false, Error, Data: null as T, Pagination: null };
}

export async function handleDemoRequest<T = unknown>(
  method: string,
  pathWithQuery: string,
  body?: unknown
): Promise<MyDocEnvelope<T>> {
  // Лёгкая имитация сети
  await new Promise((r) => setTimeout(r, 180));

  const upper = method.toUpperCase();
  const { path, query } = parsePathAndQuery(pathWithQuery);
  const apiPath = path.startsWith('/api/') ? path.slice(4) : path;

  // --- AUTH ---
  if (apiPath === '/auth/login' && upper === 'POST') {
    const payload = (body || {}) as {
      phone?: string;
      password?: string;
      role?: UserRole;
      doctorStaffId?: number;
    };
    const phone = normalizePhone(payload.phone || '');
    if (payload.password !== undefined && payload.password !== '' && payload.password !== DEMO_PASSWORD) {
      return fail(`Неверный демо-пароль. Используйте ${DEMO_PASSWORD}.`) as MyDocEnvelope<T>;
    }

    const patient = demoPatientsState.find((p) => normalizePhone(p.phone) === phone) || null;
    const matchedUser = DEMO_USERS.find((u) => normalizePhone(u.phone || '') === phone) || null;
    const allStaff = [...DEMO_STAFF_BY_BRANCH[1], ...DEMO_STAFF_BY_BRANCH[2]];
    const pickedStaff = payload.doctorStaffId
      ? allStaff.find((s) => s.id === payload.doctorStaffId) || null
      : null;

    const doctor = matchedUser
      ? {
          id: matchedUser.id,
          fullname: matchedUser.fullname || 'Врач',
          position: matchedUser.position,
          branch_id: matchedUser.branch_id,
          source: 'users' as const,
        }
      : pickedStaff
      ? {
          id: pickedStaff.id,
          fullname: pickedStaff.fullname,
          position: pickedStaff.position,
          branch_id: 1,
          source: 'bookingstaff' as const,
        }
      : null;

    const role: UserRole = payload.role === 'doctor' ? 'doctor' : 'patient';

    if (role === 'patient' && !patient) {
      return fail('Демо-пациент не найден. Попробуйте +7 (701) 111-22-33 или зарегистрируйтесь.') as MyDocEnvelope<T>;
    }

    if (role === 'doctor' && !doctor) {
      return ok<AuthSessionResponse>({
        token: '',
        expiresAt: 0,
        activeRole: 'doctor',
        availableRoles: [],
        patient: patient
          ? {
              id: patient.id,
              branch_id: patient.branch_id,
              fio: patient.fio,
              dob: patient.dob,
              sex: patient.sex,
              phone: patient.phone,
              iin: patient.iin,
            }
          : null,
        doctor: null,
        needsDoctorSelection: true,
        usersHavePhoneField: true,
        doctors: DEMO_STAFF_BY_BRANCH[1],
      }) as MyDocEnvelope<T>;
    }

    const availableRoles: UserRole[] = [];
    if (patient) availableRoles.push('patient');
    if (doctor) availableRoles.push('doctor');
    if (!availableRoles.includes(role)) availableRoles.push(role);

    return ok<AuthSessionResponse>({
      token: `demo-token-${role}-${Date.now()}`,
      expiresAt: Math.floor(Date.now() / 1000) + 86400,
      activeRole: role,
      availableRoles,
      patient: patient
        ? {
            id: patient.id,
            branch_id: patient.branch_id,
            fio: patient.fio,
            dob: patient.dob,
            sex: patient.sex,
            phone: patient.phone,
            iin: patient.iin,
          }
        : null,
      doctor,
      usersHavePhoneField: true,
    }) as MyDocEnvelope<T>;
  }

  if (apiPath === '/auth/register' && upper === 'POST') {
    const payload = (body || {}) as {
      branch_id?: number;
      cl_name?: string;
      cl_dob?: string;
      cl_sex?: '0' | '1';
      phone?: string;
      cl_iin?: string;
    };
    const phone = normalizePhone(payload.phone || '');
    const existing = demoPatientsState.find((p) => p.phone === phone || (payload.cl_iin && p.iin === payload.cl_iin));
    const created: Patient = existing ?? {
      id: ++nextIdCounter,
      branch_id: payload.branch_id || 1,
      fio: payload.cl_name || 'Новый Демо Пациент',
      dob: payload.cl_dob || '01.01.1995',
      sex: payload.cl_sex || '0',
      phone,
      iin: payload.cl_iin,
      online_access: 1,
    };
    if (!existing) demoPatientsState.push(created);

    return ok<AuthSessionResponse>({
      token: `demo-token-patient-${Date.now()}`,
      expiresAt: Math.floor(Date.now() / 1000) + 86400,
      activeRole: 'patient',
      availableRoles: ['patient'],
      patient: {
        id: created.id,
        branch_id: created.branch_id,
        fio: created.fio,
        dob: created.dob,
        sex: created.sex,
        phone: created.phone,
        iin: created.iin,
      },
      doctor: null,
    }) as MyDocEnvelope<T>;
  }

  // --- BRANCHES ---
  if (apiPath === '/branches' && upper === 'GET') {
    return ok(DEMO_BRANCHES, { TotalPages: 1, CurrentPage: 1 }) as MyDocEnvelope<T>;
  }

  // --- DICTIONARIES ---
  if (apiPath === '/patientsources') return ok(DEMO_SOURCES) as MyDocEnvelope<T>;
  if (apiPath === '/countries') return ok(DEMO_COUNTRIES) as MyDocEnvelope<T>;
  if (apiPath === '/servicecategories') return ok(DEMO_CATEGORIES) as MyDocEnvelope<T>;
  if (apiPath === '/services') {
    return ok([...DEMO_SERVICES_BY_BRANCH[1], ...DEMO_SERVICES_BY_BRANCH[2]]) as MyDocEnvelope<T>;
  }
  if (apiPath === '/users') return ok(DEMO_USERS) as MyDocEnvelope<T>;
  if (apiPath === '/positions' || apiPath === '/userpositions') {
    return ok(DEMO_POSITIONS) as MyDocEnvelope<T>;
  }
  if (apiPath === '/worktime') return ok(DEMO_WORKTIME) as MyDocEnvelope<T>;
  if (apiPath === '/compilereviews') return ok(DEMO_COMPILE_REVIEWS) as MyDocEnvelope<T>;
  if (apiPath === '/reviews') {
    const masterId = Number(query.master_id || query.staff_id || 0);
    const list = masterId
      ? DEMO_REVIEWS.filter((r) => r.master_id === masterId)
      : DEMO_REVIEWS;
    return ok(list) as MyDocEnvelope<T>;
  }

  // --- PATIENTS ---
  if (apiPath === '/patients' && upper === 'GET') {
    let list = [...demoPatientsState];
    if (query.id) list = list.filter((p) => p.id === Number(query.id));
    if (query.phone) {
      const pPhone = normalizePhone(query.phone);
      list = list.filter((p) => normalizePhone(p.phone) === pPhone);
    }
    if (query.iin) list = list.filter((p) => p.iin === query.iin);
    if (query.fio) {
      const q = query.fio.toLowerCase();
      list = list.filter((p) => p.fio.toLowerCase().includes(q));
    }
    return ok(list, { HasMore: false, NextCursor: null }) as MyDocEnvelope<T>;
  }

  if (apiPath === '/patients' && upper === 'POST') {
    const p = body as CreatePatientPayload;
    const dup = p.cl_iin ? demoPatientsState.find((x) => x.iin === p.cl_iin) : undefined;
    if (dup) return ok({ id: dup.id }) as MyDocEnvelope<T>;
    const created: Patient = {
      id: ++nextIdCounter,
      branch_id: p.branch_id,
      fio: p.cl_name,
      dob: p.cl_dob,
      sex: p.cl_sex,
      phone: p.cl_phone,
      iin: p.cl_iin,
      online_access: 1,
    };
    demoPatientsState.push(created);
    return ok({ id: created.id }) as MyDocEnvelope<T>;
  }

  // --- BOOKING SERVICES & STAFF ---
  if (apiPath === '/bookingservices' && upper === 'GET') {
    const branchId = Number(query.branch_id || 1);
    const services = DEMO_SERVICES_BY_BRANCH[branchId] || DEMO_SERVICES_BY_BRANCH[1];
    const catIds = new Set(services.map((s) => s.cat_id));
    const categories = DEMO_CATEGORIES.filter((c) => catIds.has(c.id));
    return ok({ categories, services }) as MyDocEnvelope<T>;
  }

  if (apiPath === '/bookingstaff' && upper === 'GET') {
    const branchId = Number(query.branch_id || 1);
    const staff = DEMO_STAFF_BY_BRANCH[branchId] || DEMO_STAFF_BY_BRANCH[1];
    return ok(staff) as MyDocEnvelope<T>;
  }

  // --- BOOKING AVAILABILITY ---
  if (apiPath === '/bookingavailability' && upper === 'GET') {
    const branchId = Number(query.branch_id || 1);
    const masterId = Number(query.staff_id || 501);
    const today = getAlmatyTodayYmd();
    const targetDate = query.datetime || today;
    const availableDates = Array.from({ length: 7 }, (_, i) => addDaysYmd(today, i));

    // Базовые окна: 09:00-13:00 и 14:00-18:00, вырезаем уже занятые записи
    const bookedForDay = demoJournalState.filter(
      (j) =>
        j.rec_status === 1 &&
        j.branch_id === branchId &&
        j.master_id === masterId &&
        unixToAlmatyDateYmd(j.timefrom) === targetDate
    );

    let windows: Array<{ from: number; to: number }> = [
      { from: 9 * 3600, to: 13 * 3600 },
      { from: 14 * 3600, to: 18 * 3600 },
    ];

    for (const appt of bookedForDay) {
      const bFrom = hmToSecondsFromMidnight(unixToAlmatyTimeHm(appt.timefrom));
      const bTo = hmToSecondsFromMidnight(unixToAlmatyTimeHm(appt.timeto));
      const nextWindows: Array<{ from: number; to: number }> = [];
      for (const w of windows) {
        if (bTo <= w.from || bFrom >= w.to) {
          nextWindows.push(w);
        } else {
          if (bFrom > w.from) nextWindows.push({ from: w.from, to: bFrom });
          if (bTo < w.to) nextWindows.push({ from: bTo, to: w.to });
        }
      }
      windows = nextWindows;
    }

    const slots = windows.map((w) => ({
      from: w.from,
      to: w.to,
      from_time: secondsFromMidnightToHm(w.from),
      to_time: secondsFromMidnightToHm(w.to),
    }));

    return ok({
      date: targetDate,
      slots,
      available_dates: availableDates,
    }) as MyDocEnvelope<T>;
  }

  // --- APPOINTMENTS ---
  if (apiPath === '/appointments' && upper === 'POST') {
    const payload = body as CreateAppointmentPayload;
    const serviceId = Number((payload.service_ids || '').split(',')[0] || 101);
    const allServices = [...DEMO_SERVICES_BY_BRANCH[1], ...DEMO_SERVICES_BY_BRANCH[2]];
    const svc = allServices.find((s) => s.id === serviceId);
    const duration = svc?.duration || 1800;

    const startSec = almatyYmdHmToUnixSeconds(payload.day, payload.time_from);
    const endSec = startSec + duration;

    // Проверка пересечений
    const conflict = demoJournalState.some(
      (j) =>
        j.rec_status === 1 &&
        j.branch_id === payload.branch_id &&
        j.master_id === payload.master_id &&
        startSec < j.timeto &&
        endSec > j.timefrom
    );
    if (conflict) {
      return fail('Выбранное время уже занято. Пожалуйста, выберите другой слот.') as MyDocEnvelope<T>;
    }

    const patient = demoPatientsState.find((p) => p.id === payload.cl_id);
    const allStaff = [...DEMO_STAFF_BY_BRANCH[1], ...DEMO_STAFF_BY_BRANCH[2]];
    const staff = allStaff.find((s) => s.id === payload.master_id);
    const id = ++nextIdCounter;

    const record: JournalRecord = {
      id,
      patient_id: payload.cl_id,
      patient_fio: patient?.fio || 'Пациент',
      day: almatyYmdHmToUnixSeconds(payload.day, '00:00'),
      timefrom: startSec,
      timeto: endSec,
      master_id: payload.master_id,
      master_name: staff?.fullname || `Врач #${payload.master_id}`,
      status: 1,
      rec_status: 1,
      branch_id: payload.branch_id,
      comment: payload.comment || '',
      details: [
        {
          service_id: serviceId,
          service_name: svc?.name || `Услуга #${serviceId}`,
          cost: svc?.cost || 8000,
          duration,
        },
      ],
    };
    demoJournalState.unshift(record);

    return ok({
      id,
      token: `demo-appt-${id}`,
      day: payload.day,
      time_from: payload.time_from,
      time_to: unixToAlmatyTimeHm(endSec),
      total_cost: svc?.cost || 8000,
      duration,
    }) as MyDocEnvelope<T>;
  }

  if (apiPath.startsWith('/appointments/') && upper === 'PATCH') {
    const id = Number(apiPath.split('/')[2]);
    const payload = body as RescheduleAppointmentPayload;
    const target = demoJournalState.find((j) => j.id === id && j.rec_status === 1);
    if (!target) {
      return fail('Запись не найдена или уже отменена.') as MyDocEnvelope<T>;
    }
    const duration = target.details?.[0]?.duration || 1800;
    const startSec = almatyYmdHmToUnixSeconds(payload.day, payload.time_from);
    const endSec = startSec + duration;

    target.day = almatyYmdHmToUnixSeconds(payload.day, '00:00');
    target.timefrom = startSec;
    target.timeto = endSec;
    target.master_id = payload.master_id;
    target.status = 1;

    return ok({
      id: target.id,
      day: payload.day,
      time_from: payload.time_from,
      time_to: unixToAlmatyTimeHm(endSec),
    }) as MyDocEnvelope<T>;
  }

  if (apiPath.startsWith('/appointments/') && upper === 'DELETE') {
    const id = Number(apiPath.split('/')[2]);
    const target = demoJournalState.find((j) => j.id === id);
    if (target) {
      target.rec_status = 0;
    }
    return ok({ id, cancelled: true }) as MyDocEnvelope<T>;
  }

  // --- JOURNAL ---
  if (apiPath === '/journal' && upper === 'GET') {
    let list = [...demoJournalState];
    if (query.id) list = list.filter((j) => j.id === Number(query.id));
    if (query.patient_id) list = list.filter((j) => j.patient_id === Number(query.patient_id));
    if (query.branch_id) list = list.filter((j) => j.branch_id === Number(query.branch_id));
    if (query.master_id) list = list.filter((j) => j.master_id === Number(query.master_id));
    if (query.rec_status !== undefined) {
      list = list.filter((j) => j.rec_status === Number(query.rec_status));
    }
    if (query.day) {
      list = list.filter((j) => unixToAlmatyDateYmd(j.timefrom) === query.day);
    }
    list.sort((a, b) => a.timefrom - b.timefrom);
    return ok(list, { HasMore: false, NextCursor: null }) as MyDocEnvelope<T>;
  }

  // --- PATIENT SEEING ---
  if (apiPath === '/patient-seeing' && upper === 'GET') {
    let list = [...DEMO_PATIENT_SEEING];
    if (query.patient_id) list = list.filter((s) => s.patient_id === Number(query.patient_id));
    if (query.branch_id) list = list.filter((s) => s.branch_id === Number(query.branch_id));
    return ok(list, { HasMore: false, NextCursor: null }) as MyDocEnvelope<T>;
  }

  return fail(`Демо-обработчик: эндпоинт ${upper} ${apiPath} не найден.`) as MyDocEnvelope<T>;
}