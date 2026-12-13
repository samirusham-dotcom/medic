export type UserRole = 'patient' | 'doctor';

export interface PaginationMeta {
  TotalPages?: number;
  CurrentPage?: number;
  PageSize?: number;
  TotalCount?: number;
  NextCursor?: string | number | null;
  HasMore?: boolean;
}

export interface MyDocEnvelope<T> {
  IsSuccess: boolean;
  Error: string | null;
  Data: T;
  Pagination?: PaginationMeta | null;
}

export interface Branch {
  id: number;
  name: string;
  short_name?: string;
  director?: string;
  bin?: string;
}

export interface Patient {
  id: number;
  branch_id?: number;
  fio: string;
  dob?: string;
  sex?: string | number;
  phone: string;
  iin?: string;
  online_access?: boolean | number;
}

export interface CreatePatientPayload {
  branch_id: number;
  source: number;
  country_id: number;
  cl_name: string;
  cl_dob: string; // dd.mm.YYYY
  cl_sex: '0' | '1';
  cl_phone: string; // digits 7XXXXXXXXXX
  cl_resident: 0 | 1;
  cl_iin?: string;
}

export interface PatientSource {
  id: number;
  name: string;
}

export interface Country {
  id: number;
  name: string;
}

export interface ServiceCategory {
  id: number;
  name: string;
}

export interface Service {
  id: number;
  cat_id?: number;
  name: string;
  cost?: number;
  duration?: number;
}

export interface BookingService {
  id: number;
  cat_id: number;
  name: string;
  cost?: number;
  minCost?: number;
  maxCost?: number;
  duration: number; // в СЕКУНДАХ
  slots_count?: number;
  first_date?: string;
}

export interface BookingServicesData {
  categories: ServiceCategory[];
  services: BookingService[];
}

export interface BookingStaff {
  id: number;
  fullname: string;
  position?: string;
  photo?: string;
  reviews_count?: number;
  rating?: number;
  duration?: number;
  cost?: number;
}

export interface AvailabilitySlot {
  from: number; // секунды от начала суток
  to: number; // секунды от начала суток
  from_time: string; // HH:MM
  to_time: string; // HH:MM
}

export interface BookingAvailabilityData {
  date: string; // YYYY-MM-DD
  slots: AvailabilitySlot[];
  available_dates: string[];
}

export interface CreateAppointmentPayload {
  branch_id: number;
  master_id: number;
  service_ids: string; // CSV, например "3517"
  day: string; // YYYY-MM-DD
  time_from: string; // HH:MM
  country_id: number;
  source: number;
  cl_id: number;
  comment?: string;
}

export interface CreateAppointmentResponse {
  id: number;
  token?: string;
  day: string;
  time_from: string;
  time_to: string;
  total_cost?: number;
  duration?: number;
}

export interface RescheduleAppointmentPayload {
  day: string;
  time_from: string;
  master_id: number;
  service_ids: string;
}

export interface JournalDetail {
  service_id: number;
  service_name?: string;
  cost?: number;
  duration?: number;
}

export interface JournalRecord {
  id: number;
  patient_id: number;
  patient_fio?: string;
  day: number; // UNIX timestamp
  timefrom: number; // UNIX timestamp
  timeto: number; // UNIX timestamp
  master_id: number;
  master_name?: string;
  status: number; // 1 ожидание, 2 пришёл, 3 не пришёл, 4 подтвердил, 5 есть предоплата
  rec_status: number; // 1 активная, 0 удалена
  branch_id: number;
  comment?: string;
  details?: JournalDetail[];
}

export interface PatientSeeingDetail {
  id?: number;
  title?: string;
  name?: string;
  value?: string;
  text?: string;
  description?: string;
  diagnosis?: string;
  recommendation?: string;
  service_id?: number;
  [key: string]: unknown;
}

export interface PatientSeeingRecord {
  id: number;
  patient_id?: number;
  master_id?: number;
  branch_id?: number;
  journal_id?: number;
  date?: string | number;
  created_at?: string | number;
  complaints?: string;
  diagnosis?: string;
  recommendations?: string;
  comment?: string;
  details?: PatientSeeingDetail[];
  [key: string]: unknown;
}

export interface MyDocUser {
  id: number;
  fio?: string;
  fullname?: string;
  name?: string;
  phone?: string;
  position?: string;
  position_id?: number;
  branch_id?: number;
}

export interface UserPosition {
  id: number;
  user_id?: number;
  position_id?: number;
  name?: string;
}

export interface Position {
  id: number;
  name: string;
}

export interface WorktimeRecord {
  id?: number;
  user_id?: number;
  master_id?: number;
  branch_id?: number;
  day?: string;
  time_from?: string;
  time_to?: string;
}

export interface ReviewRecord {
  id: number;
  master_id?: number;
  staff_id?: number;
  patient_name?: string;
  author?: string;
  rating: number;
  comment?: string;
  text?: string;
  created_at?: string;
}

export interface CompileReviewRecord {
  master_id?: number;
  staff_id?: number;
  rating: number;
  reviews_count: number;
}

export interface PatientSessionProfile {
  id: number;
  branch_id?: number;
  fio: string;
  dob?: string;
  sex?: string | number;
  phone: string;
  iin?: string;
}

export interface DoctorSessionProfile {
  id: number;
  fullname: string;
  position?: string;
  photo?: string;
  branch_id?: number;
  source: 'users' | 'bookingstaff';
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: number;
  activeRole: UserRole;
  availableRoles: UserRole[];
  patient: PatientSessionProfile | null;
  doctor: DoctorSessionProfile | null;
  needsDoctorSelection?: boolean;
  usersHavePhoneField?: boolean;
  defaultBranchId?: number | null;
  doctors?: BookingStaff[];
  patientFound?: boolean;
}