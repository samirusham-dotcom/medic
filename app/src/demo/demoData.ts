import {
  BookingService,
  BookingStaff,
  Branch,
  CompileReviewRecord,
  Country,
  JournalRecord,
  MyDocUser,
  Patient,
  PatientSeeingRecord,
  PatientSource,
  Position,
  ReviewRecord,
  ServiceCategory,
  WorktimeRecord,
} from '../api/types';
import { addDaysYmd, almatyYmdHmToUnixSeconds, getAlmatyTodayYmd } from '../utils/date';

export const DEMO_PASSWORD = '123456';

export const DEMO_BRANCHES: Branch[] = [
  {
    id: 1,
    name: 'Клиника «Шипа» — Центр (ул. Абая, 52)',
    short_name: 'Шипа Центр',
    director: 'Султанов А.К.',
    bin: '210440012345',
  },
  {
    id: 2,
    name: 'Клиника «Шипа» — Медеу (пр. Достык, 118)',
    short_name: 'Шипа Медеу',
    director: 'Искакова Г.М.',
    bin: '210440012345',
  },
];

export const DEMO_CATEGORIES: ServiceCategory[] = [
  { id: 10, name: 'Терапия' },
  { id: 20, name: 'Кардиология' },
  { id: 30, name: 'УЗИ-диагностика' },
  { id: 40, name: 'Педиатрия' },
];

export const DEMO_SERVICES_BY_BRANCH: Record<number, BookingService[]> = {
  1: [
    {
      id: 101,
      cat_id: 10,
      name: 'Первичный приём врача-терапевта',
      cost: 8000,
      minCost: 8000,
      maxCost: 10000,
      duration: 1800,
      slots_count: 14,
      first_date: getAlmatyTodayYmd(),
    },
    {
      id: 102,
      cat_id: 10,
      name: 'Повторный приём терапевта',
      cost: 6000,
      minCost: 6000,
      maxCost: 6000,
      duration: 1200,
      slots_count: 18,
      first_date: getAlmatyTodayYmd(),
    },
    {
      id: 201,
      cat_id: 20,
      name: 'Консультация кардиолога + ЭКГ',
      cost: 14000,
      minCost: 12000,
      maxCost: 16000,
      duration: 2700,
      slots_count: 9,
      first_date: getAlmatyTodayYmd(),
    },
    {
      id: 301,
      cat_id: 30,
      name: 'УЗИ органов брюшной полости',
      cost: 11000,
      minCost: 11000,
      maxCost: 13000,
      duration: 1800,
      slots_count: 10,
      first_date: getAlmatyTodayYmd(),
    },
  ],
  2: [
    {
      id: 401,
      cat_id: 40,
      name: 'Приём врача-педиатра',
      cost: 9000,
      minCost: 9000,
      maxCost: 11000,
      duration: 1800,
      slots_count: 12,
      first_date: getAlmatyTodayYmd(),
    },
    {
      id: 202,
      cat_id: 20,
      name: 'Эхокардиография (УЗИ сердца)',
      cost: 15000,
      minCost: 15000,
      maxCost: 18000,
      duration: 2700,
      slots_count: 7,
      first_date: getAlmatyTodayYmd(),
    },
  ],
};

export const DEMO_STAFF_BY_BRANCH: Record<number, BookingStaff[]> = {
  1: [
    {
      id: 501,
      fullname: 'Ахметова Динара Сериковна',
      position: 'Врач-терапевт высшей категории',
      rating: 4.9,
      reviews_count: 42,
      duration: 1800,
      cost: 8000,
    },
    {
      id: 502,
      fullname: 'Нурпеисов Ерлан Болатович',
      position: 'Врач-кардиолог, к.м.н.',
      rating: 4.8,
      reviews_count: 31,
      duration: 2700,
      cost: 14000,
    },
    {
      id: 503,
      fullname: 'Ким Светлана Юрьевна',
      position: 'Врач УЗИ-диагностики',
      rating: 4.9,
      reviews_count: 27,
      duration: 1800,
      cost: 11000,
    },
  ],
  2: [
    {
      id: 504,
      fullname: 'Оспанова Мадина Талгатовна',
      position: 'Врач-педиатр',
      rating: 5.0,
      reviews_count: 19,
      duration: 1800,
      cost: 9000,
    },
    {
      id: 502,
      fullname: 'Нурпеисов Ерлан Болатович',
      position: 'Врач-кардиолог, к.м.н.',
      rating: 4.8,
      reviews_count: 31,
      duration: 2700,
      cost: 15000,
    },
  ],
};

export const DEMO_PATIENTS: Patient[] = [
  {
    id: 9001,
    branch_id: 1,
    fio: 'Серикбай Айгерим Нурлановна',
    dob: '14.05.1994',
    sex: '0',
    phone: '77011112233',
    iin: '940514450128',
    online_access: 1,
  },
  {
    id: 9002,
    branch_id: 1,
    fio: 'Ахметова Динара Сериковна',
    dob: '03.11.1986',
    sex: '0',
    phone: '77022223344',
    iin: '861103450912',
    online_access: 1,
  },
  {
    id: 9003,
    branch_id: 2,
    fio: 'Касымов Данияр Асхатович',
    dob: '22.08.1989',
    sex: '1',
    phone: '77055556677',
    iin: '890822350441',
    online_access: 1,
  },
];

export const DEMO_USERS: MyDocUser[] = [
  {
    id: 501,
    fullname: 'Ахметова Динара Сериковна',
    phone: '77022223344',
    position: 'Врач-терапевт высшей категории',
    branch_id: 1,
  },
  {
    id: 502,
    fullname: 'Нурпеисов Ерлан Болатович',
    phone: '77073334455',
    position: 'Врач-кардиолог, к.м.н.',
    branch_id: 1,
  },
];

export const DEMO_POSITIONS: Position[] = [
  { id: 1, name: 'Врач-терапевт высшей категории' },
  { id: 2, name: 'Врач-кардиолог, к.м.н.' },
  { id: 3, name: 'Врач УЗИ-диагностики' },
  { id: 4, name: 'Врач-педиатр' },
];

export const DEMO_COUNTRIES: Country[] = [
  { id: 1, name: 'Казахстан' },
  { id: 2, name: 'Россия' },
  { id: 3, name: 'Узбекистан' },
];

export const DEMO_SOURCES: PatientSource[] = [
  { id: 1, name: 'Мобильное приложение MyDoc' },
  { id: 2, name: 'Рекомендация' },
];

export const DEMO_WORKTIME: WorktimeRecord[] = [
  { id: 1, master_id: 501, branch_id: 1, day: getAlmatyTodayYmd(), time_from: '09:00', time_to: '18:00' },
  { id: 2, master_id: 502, branch_id: 1, day: getAlmatyTodayYmd(), time_from: '09:00', time_to: '17:00' },
];

export const DEMO_REVIEWS: ReviewRecord[] = [
  {
    id: 1,
    master_id: 501,
    patient_name: 'Алия М.',
    rating: 5,
    comment: 'Очень внимательный терапевт, подробно объяснила план лечения и анализы.',
    created_at: addDaysYmd(getAlmatyTodayYmd(), -5),
  },
  {
    id: 2,
    master_id: 501,
    patient_name: 'Тимур К.',
    rating: 5,
    comment: 'Приём начался вовремя, всё чётко и по делу.',
    created_at: addDaysYmd(getAlmatyTodayYmd(), -12),
  },
  {
    id: 3,
    master_id: 502,
    patient_name: 'Сауле Б.',
    rating: 5,
    comment: 'Грамотный кардиолог, сразу сделали ЭКГ на месте.',
    created_at: addDaysYmd(getAlmatyTodayYmd(), -3),
  },
  {
    id: 4,
    master_id: 504,
    patient_name: 'Марина О.',
    rating: 5,
    comment: 'Ребёнок не боялся осмотра, большое спасибо доктору!',
    created_at: addDaysYmd(getAlmatyTodayYmd(), -2),
  },
];

export const DEMO_COMPILE_REVIEWS: CompileReviewRecord[] = [
  { master_id: 501, rating: 4.9, reviews_count: 42 },
  { master_id: 502, rating: 4.8, reviews_count: 31 },
  { master_id: 503, rating: 4.9, reviews_count: 27 },
  { master_id: 504, rating: 5.0, reviews_count: 19 },
];

export function createInitialDemoJournal(): JournalRecord[] {
  const today = getAlmatyTodayYmd();
  const tomorrow = addDaysYmd(today, 1);
  const past1 = addDaysYmd(today, -7);
  const past2 = addDaysYmd(today, -21);

  return [
    {
      id: 7001,
      patient_id: 9001,
      patient_fio: 'Серикбай Айгерим Нурлановна',
      day: almatyYmdHmToUnixSeconds(today, '00:00'),
      timefrom: almatyYmdHmToUnixSeconds(today, '16:00'),
      timeto: almatyYmdHmToUnixSeconds(today, '16:30'),
      master_id: 501,
      master_name: 'Ахметова Динара Сериковна',
      status: 4,
      rec_status: 1,
      branch_id: 1,
      comment: 'Плановый осмотр',
      details: [{ service_id: 101, service_name: 'Первичный приём врача-терапевта', cost: 8000, duration: 1800 }],
    },
    {
      id: 7002,
      patient_id: 9003,
      patient_fio: 'Касымов Данияр Асхатович',
      day: almatyYmdHmToUnixSeconds(today, '00:00'),
      timefrom: almatyYmdHmToUnixSeconds(today, '11:00'),
      timeto: almatyYmdHmToUnixSeconds(today, '11:30'),
      master_id: 501,
      master_name: 'Ахметова Динара Сериковна',
      status: 2,
      rec_status: 1,
      branch_id: 1,
      comment: 'Контроль давления',
      details: [{ service_id: 101, service_name: 'Первичный приём врача-терапевта', cost: 8000, duration: 1800 }],
    },
    {
      id: 7003,
      patient_id: 9001,
      patient_fio: 'Серикбай Айгерим Нурлановна',
      day: almatyYmdHmToUnixSeconds(tomorrow, '00:00'),
      timefrom: almatyYmdHmToUnixSeconds(tomorrow, '10:30'),
      timeto: almatyYmdHmToUnixSeconds(tomorrow, '11:15'),
      master_id: 502,
      master_name: 'Нурпеисов Ерлан Болатович',
      status: 1,
      rec_status: 1,
      branch_id: 1,
      comment: 'Первичная консультация',
      details: [{ service_id: 201, service_name: 'Консультация кардиолога + ЭКГ', cost: 14000, duration: 2700 }],
    },
    {
      id: 7004,
      patient_id: 9001,
      patient_fio: 'Серикбай Айгерим Нурлановна',
      day: almatyYmdHmToUnixSeconds(past1, '00:00'),
      timefrom: almatyYmdHmToUnixSeconds(past1, '14:00'),
      timeto: almatyYmdHmToUnixSeconds(past1, '14:30'),
      master_id: 501,
      master_name: 'Ахметова Динара Сериковна',
      status: 2,
      rec_status: 1,
      branch_id: 1,
      comment: 'Оформление справки',
      details: [{ service_id: 102, service_name: 'Повторный приём терапевта', cost: 6000, duration: 1200 }],
    },
    {
      id: 7005,
      patient_id: 9001,
      patient_fio: 'Серикбай Айгерим Нурлановна',
      day: almatyYmdHmToUnixSeconds(past2, '00:00'),
      timefrom: almatyYmdHmToUnixSeconds(past2, '09:30'),
      timeto: almatyYmdHmToUnixSeconds(past2, '10:00'),
      master_id: 504,
      master_name: 'Оспанова Мадина Талгатовна',
      status: 2,
      rec_status: 1,
      branch_id: 2,
      comment: 'Профилактический приём',
      details: [{ service_id: 401, service_name: 'Приём врача-педиатра', cost: 9000, duration: 1800 }],
    },
  ];
}

export const DEMO_PATIENT_SEEING: PatientSeeingRecord[] = [
  {
    id: 8001,
    patient_id: 9001,
    master_id: 501,
    branch_id: 1,
    journal_id: 7004,
    date: addDaysYmd(getAlmatyTodayYmd(), -7),
    complaints: 'Умеренная слабость, периодическая заложенность носа в течение 3 дней.',
    diagnosis: 'J00 Острый назофарингит (простуда), лёгкое течение',
    recommendations: 'Обильное тёплое питьё, промывание солевым раствором, контроль температуры.',
    details: [
      { title: 'Артериальное давление', value: '115/75 мм рт. ст.' },
      { title: 'Температура тела', value: '36.8 °C' },
      { title: 'Сатурация (SpO2)', value: '99%' },
    ],
  },
  {
    id: 8002,
    patient_id: 9003,
    master_id: 501,
    branch_id: 1,
    journal_id: 7002,
    date: getAlmatyTodayYmd(),
    complaints: 'Контроль АД на фоне терапии.',
    diagnosis: 'I10 Эссенциальная (первичная) гипертензия, компенсированная',
    recommendations: 'Продолжить базовую терапию, дневник давления 2 раза в день.',
    details: [
      { title: 'Артериальное давление', value: '125/80 мм рт. ст.' },
      { title: 'Пульс', value: '72 уд/мин' },
    ],
  },
];