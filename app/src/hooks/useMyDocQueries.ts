import { useQuery } from '@tanstack/react-query';
import {
  getBookingAvailability,
  getBookingServices,
  getBookingStaff,
  getBranches,
  getCompileReviews,
  getCountries,
  getJournal,
  getPatients,
  getPatientSeeing,
  getPatientSources,
  getReviews,
  getServices,
} from '../api/endpoints';
import { JournalRecord, Patient } from '../api/types';

export function useBranches(enabled = true) {
  return useQuery({
    queryKey: ['branches'],
    queryFn: () => getBranches({ limit: 50 }),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useServicesCatalog(branchId: number | null) {
  return useQuery({
    queryKey: ['services', branchId],
    queryFn: () => getServices(),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(branchId),
  });
}

export function useBookingServices(branchId: number | null) {
  return useQuery({
    queryKey: ['bookingservices', branchId],
    queryFn: () => getBookingServices({ branch_id: branchId! }),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(branchId),
  });
}

export function useBookingStaff(branchId: number | null, serviceIds?: string) {
  return useQuery({
    queryKey: ['bookingstaff', branchId, serviceIds || 'all'],
    queryFn: () => getBookingStaff({ branch_id: branchId!, service_ids: serviceIds }),
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(branchId),
  });
}

export function useBookingAvailability(params: {
  branchId: number | null;
  serviceIds: string;
  staffId: number | null;
  datetime: string;
}) {
  return useQuery({
    queryKey: [
      'bookingavailability',
      params.branchId,
      params.serviceIds,
      params.staffId,
      params.datetime,
    ],
    queryFn: () =>
      getBookingAvailability({
        branch_id: params.branchId!,
        service_ids: params.serviceIds,
        staff_id: params.staffId!,
        datetime: params.datetime,
      }),
    staleTime: 20 * 1000,
    enabled: Boolean(
      params.branchId && params.serviceIds && params.staffId && params.datetime
    ),
  });
}

export function usePatientJournal(branchId: number | null, patientId: number | null) {
  return useQuery({
    queryKey: ['journal', 'patient', branchId, patientId],
    queryFn: async () => {
      const res = await getJournal({
        patient_id: patientId!,
        branch_id: branchId ?? undefined,
        limit: 50,
      });
      return Array.isArray(res.Data) ? res.Data : ([] as JournalRecord[]);
    },
    staleTime: 30 * 1000,
    enabled: Boolean(patientId),
  });
}

export function usePatientSeeing(branchId: number | null, patientId: number | null) {
  return useQuery({
    queryKey: ['patient-seeing', branchId, patientId],
    queryFn: async () => {
      const res = await getPatientSeeing({
        patient_id: patientId!,
        branch_id: branchId ?? undefined,
        limit: 30,
      });
      return Array.isArray(res.Data) ? res.Data : [];
    },
    staleTime: 45 * 1000,
    enabled: Boolean(patientId),
  });
}

export function useDoctorJournal(
  branchId: number | null,
  masterId: number | null,
  dayYmd: string
) {
  return useQuery({
    queryKey: ['journal', 'doctor', branchId, masterId, dayYmd],
    queryFn: async () => {
      const res = await getJournal({
        branch_id: branchId!,
        master_id: masterId!,
        day: dayYmd,
        rec_status: 1,
        limit: 100,
      });
      return Array.isArray(res.Data) ? res.Data : ([] as JournalRecord[]);
    },
    staleTime: 30 * 1000,
    enabled: Boolean(branchId && masterId && dayYmd),
  });
}

export function usePatientsList(branchId: number | null, searchQuery?: string) {
  return useQuery({
    queryKey: ['patients', 'list', branchId, searchQuery || ''],
    queryFn: async () => {
      const trimmed = (searchQuery || '').trim();
      const digits = trimmed.replace(/\D/g, '');
      const isPhone = digits.length >= 6 && /^\+?[\d\s()-]+$/.test(trimmed);
      const res = await getPatients({
        branch_id: branchId ?? undefined,
        ...(trimmed ? (isPhone ? { phone: digits } : { fio: trimmed }) : {}),
        limit: 50,
      });
      return Array.isArray(res.Data) ? res.Data : ([] as Patient[]);
    },
    staleTime: 45 * 1000,
    enabled: Boolean(branchId),
  });
}

export function usePatientById(patientId: number | null) {
  return useQuery({
    queryKey: ['patients', 'detail', patientId],
    queryFn: async () => {
      const res = await getPatients({ id: patientId! });
      const list = Array.isArray(res.Data) ? res.Data : [];
      return list[0] || null;
    },
    staleTime: 60 * 1000,
    enabled: Boolean(patientId),
  });
}

export function useReviews(staffId?: number) {
  return useQuery({
    queryKey: ['reviews', staffId || 'all'],
    queryFn: () => getReviews(staffId ? { master_id: staffId, staff_id: staffId } : undefined),
    staleTime: 60 * 1000,
  });
}

export function useCompileReviews() {
  return useQuery({
    queryKey: ['compilereviews'],
    queryFn: () => getCompileReviews(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCountries() {
  return useQuery({
    queryKey: ['countries'],
    queryFn: () => getCountries(),
    staleTime: 10 * 60 * 1000,
  });
}

export function usePatientSources() {
  return useQuery({
    queryKey: ['patientsources'],
    queryFn: () => getPatientSources(),
    staleTime: 10 * 60 * 1000,
  });
}