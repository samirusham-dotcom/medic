import { BookingStaff, JournalRecord } from '../api/types';

export type PatientTabParamList = {
  PatientHome: undefined;
  BookingFlow: { preselectedServiceId?: number; preselectedStaffId?: number } | undefined;
  MyAppointments: undefined;
  PatientProfile: undefined;
};

export type PatientStackParamList = {
  PatientTabs: undefined;
  DoctorReviews: { staff: BookingStaff };
  Reschedule: { appointment: JournalRecord };
};

export type DoctorTabParamList = {
  DoctorSchedule: undefined;
  DoctorPatients: undefined;
  DoctorProfile: undefined;
};

export type DoctorStackParamList = {
  DoctorTabs: undefined;
  PatientCard: { patientId: number; patientName?: string };
  LocalProtocol: { patientId: number; patientName?: string; appointmentId?: number };
};