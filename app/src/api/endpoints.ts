import { apiRequest } from './queueClient';
import {
  AuthSessionResponse,
  BookingAvailabilityData,
  BookingServicesData,
  BookingStaff,
  Branch,
  CompileReviewRecord,
  Country,
  CreateAppointmentPayload,
  CreateAppointmentResponse,
  CreatePatientPayload,
  JournalRecord,
  MyDocEnvelope,
  MyDocUser,
  Patient,
  PatientSeeingRecord,
  PatientSource,
  Position,
  RescheduleAppointmentPayload,
  ReviewRecord,
  Service,
  ServiceCategory,
  UserPosition,
  UserRole,
  WorktimeRecord,
} from './types';

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
  }
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

// --- Auth ---
export async function loginAuth(payload: {
  phone: string;
  password?: string;
  role: UserRole;
  doctorStaffId?: number;
}): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>('POST', '/auth/login', { body: payload });
  return res.Data;
}

export async function registerPatientAuth(payload: {
  branch_id?: number;
  cl_name: string;
  cl_dob: string;
  cl_sex: '0' | '1';
  phone: string;
  cl_resident: boolean;
  cl_iin?: string;
}): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>('POST', '/auth/register', { body: payload });
  return res.Data;
}

export async function switchRoleAuth(payload: {
  role: UserRole;
  doctorStaffId?: number;
}): Promise<AuthSessionResponse> {
  const res = await apiRequest<AuthSessionResponse>('POST', '/auth/switch-role', {
    body: payload,
  });
  return res.Data;
}

// --- Branches ---
export async function getBranches(params?: { page?: number; limit?: number }): Promise<Branch[]> {
  const q = buildQuery({ page: params?.page, limit: params?.limit });
  const res = await apiRequest<Branch[]>('GET', `/api/branches${q}`);
  return Array.isArray(res.Data) ? res.Data : [];
}

// --- Patients & Dictionaries ---
export async function getPatients(params: {
  id?: number;
  branch_id?: number;
  fio?: string;
  phone?: string;
  iin?: string;
  cursor?: string | number;
  limit?: number;
}): Promise<MyDocEnvelope<Patient[]>> {
  const q = buildQuery(params);
  return apiRequest<Patient[]>('GET', `/api/patients${q}`);
}

export async function createPatient(payload: CreatePatientPayload): Promise<{ id: number }> {
  const res = await apiRequest<{ id: number }>('POST', '/api/patients', { body: payload });
  return res.Data;
}

export async function getPatientSources(): Promise<PatientSource[]> {
  const res = await apiRequest<PatientSource[]>('GET', '/api/patientsources');
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getCountries(): Promise<Country[]> {
  const res = await apiRequest<Country[]>('GET', '/api/countries');
  return Array.isArray(res.Data) ? res.Data : [];
}

// --- Services & Booking ---
export async function getServices(): Promise<Service[]> {
  const res = await apiRequest<Service[]>('GET', '/api/services');
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getServiceCategories(): Promise<ServiceCategory[]> {
  const res = await apiRequest<ServiceCategory[]>('GET', '/api/servicecategories');
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getBookingServices(params: {
  branch_id: number;
  service_ids?: string;
  staff_id?: number;
}): Promise<BookingServicesData> {
  const q = buildQuery(params);
  const res = await apiRequest<BookingServicesData>('GET', `/api/bookingservices${q}`);
  return res.Data || { categories: [], services: [] };
}

export async function getBookingStaff(params: {
  branch_id: number;
  service_ids?: string;
}): Promise<BookingStaff[]> {
  const q = buildQuery(params);
  const res = await apiRequest<BookingStaff[]>('GET', `/api/bookingstaff${q}`);
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getBookingAvailability(params: {
  branch_id: number;
  service_ids: string;
  staff_id: number;
  datetime: string; // YYYY-MM-DD
}): Promise<BookingAvailabilityData> {
  const q = buildQuery(params);
  const res = await apiRequest<BookingAvailabilityData>('GET', `/api/bookingavailability${q}`, {
    skipCache: true,
  });
  return res.Data || { date: params.datetime, slots: [], available_dates: [] };
}

// --- Appointments ---
export async function createAppointment(
  payload: CreateAppointmentPayload
): Promise<CreateAppointmentResponse> {
  const res = await apiRequest<CreateAppointmentResponse>('POST', '/api/appointments', {
    body: payload,
  });
  return res.Data;
}

export async function rescheduleAppointment(
  id: number,
  payload: RescheduleAppointmentPayload
): Promise<unknown> {
  const res = await apiRequest<unknown>('PATCH', `/api/appointments/${id}`, { body: payload });
  return res.Data;
}

export async function cancelAppointment(
  id: number,
  params: { branch_id: number; calling_res?: number; comment?: string }
): Promise<unknown> {
  const q = buildQuery(params);
  const res = await apiRequest<unknown>('DELETE', `/api/appointments/${id}${q}`);
  return res.Data;
}

// --- Journal & Patient Seeing ---
export async function getJournal(params: {
  id?: number;
  patient_id?: number;
  branch_id?: number;
  master_id?: number;
  status?: number;
  rec_status?: number;
  day?: string;
  cursor?: string | number;
  limit?: number;
}): Promise<MyDocEnvelope<JournalRecord[]>> {
  const q = buildQuery(params);
  return apiRequest<JournalRecord[]>('GET', `/api/journal${q}`);
}

export async function getPatientSeeing(params: {
  patient_id?: number;
  branch_id?: number;
  cursor?: string | number;
  limit?: number;
}): Promise<MyDocEnvelope<PatientSeeingRecord[]>> {
  const q = buildQuery(params);
  return apiRequest<PatientSeeingRecord[]>('GET', `/api/patient-seeing${q}`);
}

// --- Staff, Worktime & Reviews ---
export async function getUsers(): Promise<MyDocUser[]> {
  const res = await apiRequest<MyDocUser[]>('GET', '/api/users');
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getUserPositions(): Promise<UserPosition[]> {
  const res = await apiRequest<UserPosition[]>('GET', '/api/userpositions');
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getPositions(): Promise<Position[]> {
  const res = await apiRequest<Position[]>('GET', '/api/positions');
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getWorktime(params?: {
  branch_id?: number;
  master_id?: number;
}): Promise<WorktimeRecord[]> {
  const q = buildQuery(params || {});
  const res = await apiRequest<WorktimeRecord[]>('GET', `/api/worktime${q}`);
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getReviews(params?: {
  master_id?: number;
  staff_id?: number;
}): Promise<ReviewRecord[]> {
  const q = buildQuery(params || {});
  const res = await apiRequest<ReviewRecord[]>('GET', `/api/reviews${q}`);
  return Array.isArray(res.Data) ? res.Data : [];
}

export async function getCompileReviews(): Promise<CompileReviewRecord[]> {
  const res = await apiRequest<CompileReviewRecord[]>('GET', '/api/compilereviews');
  return Array.isArray(res.Data) ? res.Data : [];
}