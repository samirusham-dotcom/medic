export interface Env {
  MYDOC_TOKEN: string;
  SESSION_SECRET?: string;
  MYDOC_BASE_URL?: string;
  MIN_INTERVAL_MS?: string;
  SESSION_TTL_SECONDS?: string;
}

export type UserRole = 'patient' | 'doctor';

export interface MyDocEnvelope<T = unknown> {
  IsSuccess: boolean;
  Error: string | null;
  Data: T;
  Pagination?: {
    TotalPages?: number;
    CurrentPage?: number;
    PageSize?: number;
    TotalCount?: number;
    NextCursor?: string | number | null;
    HasMore?: boolean;
  } | null;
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

export interface SessionPayload {
  sub: string;
  activeRole: UserRole;
  availableRoles: UserRole[];
  patient: PatientSessionProfile | null;
  doctor: DoctorSessionProfile | null;
  iat: number;
  exp: number;
}

export interface MyDocUserRecord {
  id: number;
  fio?: string;
  fullname?: string;
  name?: string;
  phone?: string;
  tel?: string;
  mobile?: string;
  cl_phone?: string;
  position?: string;
  position_id?: number;
  branch_id?: number;
}

export interface MyDocStaffRecord {
  id: number;
  fullname: string;
  position?: string;
  photo?: string;
  reviews_count?: number;
  rating?: number;
  duration?: number;
  cost?: number;
}

export interface MyDocBranchRecord {
  id: number;
  name: string;
  short_name?: string;
  director?: string;
  bin?: string;
}