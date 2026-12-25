export type MedForm = 'pill' | 'capsule' | 'liquid' | 'injection' | 'drops' | 'inhaler';

export type Medication = {
  id: string;
  name: string;
  dosage: string;
  form: MedForm;
  quantity: number;
  /** "HH:MM", 24h, sorted */
  times: string[];
  /** JS weekdays 0 (Sun) – 6 (Sat). All seven = every day. */
  days: number[];
  color: string;
  /** null = not tracked */
  stock: number | null;
  notes: string;
  createdAt: number;
};

export type DoseStatus = 'taken' | 'skipped';

export type DoseLog = {
  medId: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:MM" */
  time: string;
  status: DoseStatus;
  at: number;
};

/** A dose occurrence for a given day, derived from medications + logs. */
export type Dose = {
  key: string;
  med: Medication;
  date: string;
  time: string;
  log?: DoseLog;
};

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export const MED_COLORS = ['#3E7BFA', '#F5A623', '#E5484D', '#30A46C', '#8E4EC6', '#12A5B8', '#E54D8F'];

export const MED_FORMS: MedForm[] = ['pill', 'capsule', 'liquid', 'injection', 'drops', 'inhaler'];

export const LOW_STOCK_THRESHOLD = 5;
