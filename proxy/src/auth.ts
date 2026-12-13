import { callMyDocApi } from './queue';
import {
  DoctorSessionProfile,
  Env,
  MyDocBranchRecord,
  MyDocEnvelope,
  MyDocStaffRecord,
  MyDocUserRecord,
  PatientSessionProfile,
  SessionPayload,
  UserRole,
} from './types';

export function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('8')) {
    return `7${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('7')) {
    return `7${digits}`;
  }
  if (digits.length === 10) {
    return `7${digits}`;
  }
  return digits;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(env: Env): Promise<CryptoKey> {
  const secretSource = env.SESSION_SECRET || `${env.MYDOC_TOKEN}_mydoc_session_key`;
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secretSource),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSessionToken(payload: SessionPayload, env: Env): Promise<string> {
  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(JSON.stringify(payload));
  const payloadB64 = base64UrlEncode(payloadBytes);
  const key = await getHmacKey(env);
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  const sigB64 = base64UrlEncode(new Uint8Array(sigBuffer));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string,
  env: Env
): Promise<SessionPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const key = await getHmacKey(env);
    const encoder = new TextEncoder();
    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(sigB64),
      encoder.encode(payloadB64)
    );
    if (!isValid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlDecode(payloadB64));
    const payload = JSON.parse(payloadJson) as SessionPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseJsonSafe<T>(body: string): MyDocEnvelope<T> | null {
  try {
    return JSON.parse(body) as MyDocEnvelope<T>;
  } catch {
    return null;
  }
}

function extractPatient(data: unknown): PatientSessionProfile | null {
  if (!data) return null;
  const list = Array.isArray(data) ? data : [data];
  const first = list[0] as Record<string, unknown> | undefined;
  if (!first || typeof first.id !== 'number') return null;
  return {
    id: first.id,
    branch_id: typeof first.branch_id === 'number' ? first.branch_id : undefined,
    fio: String(first.fio || first.cl_name || 'Пациент'),
    dob: first.dob ? String(first.dob) : undefined,
    sex: first.sex !== undefined ? (first.sex as string | number) : undefined,
    phone: String(first.phone || ''),
    iin: first.iin ? String(first.iin) : undefined,
  };
}

async function findDoctorMatch(
  env: Env,
  normalizedPhone: string,
  requestedDoctorStaffId?: number
): Promise<{
  doctor: DoctorSessionProfile | null;
  usersHavePhoneField: boolean;
  staffFallbackList: MyDocStaffRecord[];
  defaultBranchId: number | null;
}> {
  let usersHavePhoneField = false;
  let matchedFromUsers: DoctorSessionProfile | null = null;

  const usersRes = await callMyDocApi(env, 'GET', '/users');
  if (usersRes.status >= 200 && usersRes.status < 300) {
    const parsedUsers = parseJsonSafe<MyDocUserRecord[] | MyDocUserRecord>(usersRes.body);
    if (parsedUsers?.IsSuccess && parsedUsers.Data) {
      const users = Array.isArray(parsedUsers.Data) ? parsedUsers.Data : [parsedUsers.Data];
      for (const user of users) {
        const rawPhone = user.phone || user.tel || user.mobile || user.cl_phone;
        if (rawPhone) {
          usersHavePhoneField = true;
          if (normalizePhoneDigits(String(rawPhone)) === normalizedPhone) {
            matchedFromUsers = {
              id: user.id,
              fullname: user.fullname || user.fio || user.name || `Врач #${user.id}`,
              position: user.position,
              branch_id: user.branch_id,
              source: 'users',
            };
            break;
          }
        }
      }
    }
  }

  // Load branches & bookingstaff for fallback test doctor selection if /users lacks phone
  let defaultBranchId: number | null = null;
  let staffFallbackList: MyDocStaffRecord[] = [];

  if (!matchedFromUsers) {
    const branchesRes = await callMyDocApi(env, 'GET', '/branches');
    if (branchesRes.status >= 200 && branchesRes.status < 300) {
      const parsedBranches = parseJsonSafe<MyDocBranchRecord[]>(branchesRes.body);
      if (parsedBranches?.IsSuccess && Array.isArray(parsedBranches.Data) && parsedBranches.Data.length > 0) {
        defaultBranchId = parsedBranches.Data[0].id;
        const staffRes = await callMyDocApi(
          env,
          'GET',
          `/bookingstaff?branch_id=${encodeURIComponent(String(defaultBranchId))}`
        );
        if (staffRes.status >= 200 && staffRes.status < 300) {
          const parsedStaff = parseJsonSafe<MyDocStaffRecord[]>(staffRes.body);
          if (parsedStaff?.IsSuccess && Array.isArray(parsedStaff.Data)) {
            staffFallbackList = parsedStaff.Data;
          }
        }
      }
    }
  }

  let selectedDoctor = matchedFromUsers;
  if (!selectedDoctor && requestedDoctorStaffId) {
    const foundStaff = staffFallbackList.find((s) => s.id === requestedDoctorStaffId);
    if (foundStaff) {
      selectedDoctor = {
        id: foundStaff.id,
        fullname: foundStaff.fullname,
        position: foundStaff.position,
        photo: foundStaff.photo,
        branch_id: defaultBranchId ?? undefined,
        source: 'bookingstaff',
      };
    }
  }

  return {
    doctor: selectedDoctor,
    usersHavePhoneField,
    staffFallbackList,
    defaultBranchId,
  };
}

export async function handleAuthLogin(request: Request, env: Env): Promise<{ status: number; body: unknown }> {
  let payload: {
    phone?: string;
    role?: UserRole;
    doctorStaffId?: number;
  };

  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return {
      status: 400,
      body: { IsSuccess: false, Error: 'Некорректный JSON запроса.', Data: null, Pagination: null },
    };
  }

  const normalizedPhone = normalizePhoneDigits(payload.phone || '');
  if (!/^7\d{10}$/.test(normalizedPhone)) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Введите корректный номер телефона Казахстана в формате +7 (7XX) XXX-XX-XX.',
        Data: null,
        Pagination: null,
      },
    };
  }

  const requestedRole: UserRole = payload.role === 'doctor' ? 'doctor' : 'patient';

  // 1. Search patient by normalized phone
  const patientRes = await callMyDocApi(
    env,
    'GET',
    `/patients?phone=${encodeURIComponent(normalizedPhone)}`
  );

  if (patientRes.status === 401 || patientRes.status === 403) {
    return {
      status: patientRes.status,
      body: {
        IsSuccess: false,
        Error:
          patientRes.status === 401
            ? 'Ошибка авторизации клиники MyDoc (401).'
            : 'У токена клиники нет доступных филиалов (403).',
        Data: null,
        Pagination: null,
      },
    };
  }

  const parsedPatient = parseJsonSafe<unknown>(patientRes.body);
  if (parsedPatient && parsedPatient.IsSuccess === false && requestedRole === 'patient') {
    return {
      status: 200,
      body: parsedPatient,
    };
  }

  const patient = parsedPatient?.IsSuccess ? extractPatient(parsedPatient.Data) : null;

  // 2. Check doctor role (via /users phone or fallback /bookingstaff)
  const doctorMatch = await findDoctorMatch(env, normalizedPhone, payload.doctorStaffId);

  if (requestedRole === 'doctor' && !doctorMatch.doctor) {
    if (!doctorMatch.usersHavePhoneField && doctorMatch.staffFallbackList.length > 0) {
      return {
        status: 200,
        body: {
          IsSuccess: true,
          Error: null,
          Data: {
            needsDoctorSelection: true,
            usersHavePhoneField: false,
            defaultBranchId: doctorMatch.defaultBranchId,
            doctors: doctorMatch.staffFallbackList,
            patientFound: Boolean(patient),
          },
          Pagination: null,
        },
      };
    }

    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Врач с таким номером телефона не найден в клинике.',
        Data: null,
        Pagination: null,
      },
    };
  }

  if (requestedRole === 'patient' && !patient) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Пациент с таким номером телефона не найден. Вы можете зарегистрироваться или использовать Демо-режим.',
        Data: {
          patientNotFound: true,
        },
        Pagination: null,
      },
    };
  }

  const availableRoles: UserRole[] = [];
  if (patient) availableRoles.push('patient');
  if (doctorMatch.doctor) availableRoles.push('doctor');
  if (!availableRoles.includes(requestedRole)) {
    availableRoles.push(requestedRole);
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = Number(env.SESSION_TTL_SECONDS || '86400');

  const sessionPayload: SessionPayload = {
    sub:
      requestedRole === 'doctor'
        ? `doctor:${doctorMatch.doctor?.id}`
        : `patient:${patient?.id}`,
    activeRole: requestedRole,
    availableRoles,
    patient,
    doctor: doctorMatch.doctor,
    iat: nowSec,
    exp: nowSec + ttlSec,
  };

  const sessionToken = await signSessionToken(sessionPayload, env);

  return {
    status: 200,
    body: {
      IsSuccess: true,
      Error: null,
      Data: {
        token: sessionToken,
        expiresAt: sessionPayload.exp,
        activeRole: sessionPayload.activeRole,
        availableRoles: sessionPayload.availableRoles,
        patient: sessionPayload.patient,
        doctor: sessionPayload.doctor,
        usersHavePhoneField: doctorMatch.usersHavePhoneField,
      },
      Pagination: null,
    },
  };
}

export async function handleAuthRegisterPatient(
  request: Request,
  env: Env
): Promise<{ status: number; body: unknown }> {
  let payload: {
    branch_id?: number;
    source?: number;
    country_id?: number;
    cl_name?: string;
    cl_dob?: string;
    cl_sex?: '0' | '1';
    phone?: string;
    cl_resident?: boolean | number;
    cl_iin?: string;
  };

  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return {
      status: 400,
      body: { IsSuccess: false, Error: 'Некорректный JSON запроса.', Data: null, Pagination: null },
    };
  }

  const normalizedPhone = normalizePhoneDigits(payload.phone || '');
  if (!/^7\d{10}$/.test(normalizedPhone)) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Некорректный номер телефона (ожидается 7XXXXXXXXXX).',
        Data: null,
        Pagination: null,
      },
    };
  }

  if (!payload.cl_name?.trim() || !payload.cl_dob?.trim()) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Заполните ФИО и дату рождения (ДД.ММ.ГГГГ).',
        Data: null,
        Pagination: null,
      },
    };
  }

  const isResident = payload.cl_resident !== false && payload.cl_resident !== 0;
  if (isResident && (!payload.cl_iin || !/^\d{12}$/.test(payload.cl_iin.trim()))) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Для резидента РК требуется ИИН из 12 цифр.',
        Data: null,
        Pagination: null,
      },
    };
  }

  // Resolve defaults for branch_id, source, country_id if not provided
  let branchId = payload.branch_id;
  if (!branchId) {
    const branchesRes = await callMyDocApi(env, 'GET', '/branches');
    const parsedBranches = parseJsonSafe<MyDocBranchRecord[]>(branchesRes.body);
    branchId = parsedBranches?.Data?.[0]?.id;
  }

  let sourceId = payload.source;
  if (!sourceId) {
    const sourcesRes = await callMyDocApi(env, 'GET', '/patientsources');
    const parsedSources = parseJsonSafe<Array<{ id: number }>>(sourcesRes.body);
    sourceId = parsedSources?.Data?.[0]?.id ?? 1;
  }

  let countryId = payload.country_id;
  if (!countryId) {
    const countriesRes = await callMyDocApi(env, 'GET', '/countries');
    const parsedCountries = parseJsonSafe<Array<{ id: number; name?: string }>>(countriesRes.body);
    const kz = parsedCountries?.Data?.find((c) =>
      String(c.name || '').toLowerCase().includes('казах')
    );
    countryId = kz?.id ?? parsedCountries?.Data?.[0]?.id ?? 1;
  }

  const createPayload = {
    branch_id: branchId,
    source: sourceId,
    country_id: countryId,
    cl_name: payload.cl_name.trim(),
    cl_dob: payload.cl_dob.trim(),
    cl_sex: payload.cl_sex === '1' ? '1' : '0',
    cl_phone: normalizedPhone,
    cl_resident: isResident ? 1 : 0,
    ...(isResident && payload.cl_iin ? { cl_iin: payload.cl_iin.trim() } : {}),
  };

  const createRes = await callMyDocApi(env, 'POST', '/patients', JSON.stringify(createPayload));
  const parsedCreate = parseJsonSafe<{ id?: number }>(createRes.body);

  if (createRes.status >= 400 || !parsedCreate?.IsSuccess || !parsedCreate.Data?.id) {
    return {
      status: createRes.status >= 400 ? createRes.status : 200,
      body: parsedCreate ?? {
        IsSuccess: false,
        Error: 'Не удалось создать пациента в MyDoc.',
        Data: null,
        Pagination: null,
      },
    };
  }

  const patient: PatientSessionProfile = {
    id: parsedCreate.Data.id,
    branch_id: branchId,
    fio: payload.cl_name.trim(),
    dob: payload.cl_dob.trim(),
    sex: createPayload.cl_sex,
    phone: normalizedPhone,
    iin: payload.cl_iin?.trim(),
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = Number(env.SESSION_TTL_SECONDS || '86400');

  const sessionPayload: SessionPayload = {
    sub: `patient:${patient.id}`,
    activeRole: 'patient',
    availableRoles: ['patient'],
    patient,
    doctor: null,
    iat: nowSec,
    exp: nowSec + ttlSec,
  };

  const sessionToken = await signSessionToken(sessionPayload, env);

  return {
    status: 200,
    body: {
      IsSuccess: true,
      Error: null,
      Data: {
        token: sessionToken,
        expiresAt: sessionPayload.exp,
        activeRole: 'patient',
        availableRoles: ['patient'],
        patient,
        doctor: null,
      },
      Pagination: null,
    },
  };
}

export async function handleAuthSwitchRole(
  request: Request,
  currentSession: SessionPayload,
  env: Env
): Promise<{ status: number; body: unknown }> {
  let payload: { role?: UserRole; doctorStaffId?: number };
  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return {
      status: 400,
      body: { IsSuccess: false, Error: 'Некорректный JSON запроса.', Data: null, Pagination: null },
    };
  }

  const targetRole = payload.role;
  if (targetRole !== 'patient' && targetRole !== 'doctor') {
    return {
      status: 400,
      body: { IsSuccess: false, Error: 'Недопустимая роль.', Data: null, Pagination: null },
    };
  }

  let nextDoctor = currentSession.doctor;
  if (targetRole === 'doctor' && !nextDoctor && payload.doctorStaffId) {
    const phone = currentSession.patient?.phone || '';
    const match = await findDoctorMatch(env, phone, payload.doctorStaffId);
    nextDoctor = match.doctor;
  }

  if (targetRole === 'patient' && !currentSession.patient) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Профиль пациента не связан с текущей сессией.',
        Data: null,
        Pagination: null,
      },
    };
  }

  if (targetRole === 'doctor' && !nextDoctor) {
    return {
      status: 200,
      body: {
        IsSuccess: false,
        Error: 'Профиль врача не связан с текущей сессией.',
        Data: null,
        Pagination: null,
      },
    };
  }

  const availableRoles: UserRole[] = [];
  if (currentSession.patient) availableRoles.push('patient');
  if (nextDoctor) availableRoles.push('doctor');

  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = Number(env.SESSION_TTL_SECONDS || '86400');

  const updated: SessionPayload = {
    ...currentSession,
    activeRole: targetRole,
    availableRoles,
    doctor: nextDoctor,
    iat: nowSec,
    exp: nowSec + ttlSec,
  };

  const token = await signSessionToken(updated, env);

  return {
    status: 200,
    body: {
      IsSuccess: true,
      Error: null,
      Data: {
        token,
        expiresAt: updated.exp,
        activeRole: updated.activeRole,
        availableRoles: updated.availableRoles,
        patient: updated.patient,
        doctor: updated.doctor,
      },
      Pagination: null,
    },
  };
}