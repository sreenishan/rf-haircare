/**
 * Hair & Scalp data model.
 *
 * Each interface mirrors a PostgreSQL table (db/migrations). See
 * docs/SCHEMA.md for the tables and how they map onto RF Health.
 */

import type { Permission } from "./access";

export type Role = "doctor" | "staff" | "owner" | "patient";

export interface User {
  id: number;
  username: string;
  name: string;
  role: Role;
  title: string;
  /** Patient logins only: the patient record this login belongs to. */
  patientId?: number;
  /** Deactivated users cannot sign in; their name stays on past records. */
  active: boolean;
  createdAt: string;
  /** Doctors and staff: the clinics they work at. Owners see every clinic. */
  clinicIds?: number[];
  /** Rights the owner switched on or off for this person; anything missing follows the role. */
  permissions?: Partial<Record<Permission, boolean>>;
  /** Doctors: weekdays they are not in, per clinic (0 = Sunday). */
  weeklyOff?: Record<string, number[]>;
  /** Doctor's profile, printed on prescriptions. */
  qualifications?: string;
  registrationNo?: string;
  speciality?: string;
  experienceYears?: number;
  /** Stored file name of the signature picture. */
  signatureFile?: string;
}

/** One clinic (branch). Its code starts the patient numbers made there and never changes. */
export interface Clinic {
  id: number;
  name: string;
  code: string;
  address: string;
  phone: string;
  createdAt: string;
}

/** Days a doctor is away, or comes in on a usual day off. */
export interface DoctorLeave {
  id: number;
  doctorId: number;
  kind: "leave" | "extra";
  fromDate: string;
  toDate: string;
  /** Minutes after midnight, for part of one day. */
  fromMin?: number;
  toMin?: number;
  /** Only for "extra": the clinic they come to. */
  clinicId?: number;
  note: string;
  addedBy: string;
  addedAt: string;
}

export type Sex = "M" | "F" | "O";
export type PatientStatus = "active" | "completed" | "discontinued" | "erased";

export interface Patient {
  id: number;
  clinicId: number;
  uhid: string;
  name: string;
  age: number;
  sex: Sex;
  phone: string;
  city: string;
  /** How the patient reached the hair service. */
  source: "skin_referral" | "walk_in" | "app";
  doctorId: number;
  enrolledAt: string;
  status: PatientStatus;
  abhaNumber?: string;
  appActivatedAt?: string;
  /** One-time code behind the activation QR shown at the first visit. */
  appCode?: string;
  /** When the QR code was shown; it works for APP_CODE_MINUTES. */
  appCodeAt?: string;
  /** Wrong tries at the mobile digits for this code. */
  appCodeTries: number;
  /** Hair pattern used to pick the standard photo set. */
  pattern: "male" | "female" | "patchy";
}

/** Skin-module patients who answered "yes" to "Hair or scalp concerns?". */
/** A first visit booked before the person is a hair patient, or a video call a patient asked for. */
export interface Appointment {
  id: number;
  clinicId: number;
  name: string;
  phone: string;
  age?: number;
  sex?: Sex;
  city: string;
  concern: string;
  doctorId?: number;
  scheduledAt: string;
  durationMin: number;
  /** "requested": asked for in the patient app, not accepted by the clinic yet. */
  status: "requested" | "booked" | "arrived" | "enrolled" | "cancelled" | "no_show";
  patientId?: number;
  notes: string;
  bookedBy: string;
  bookedAt: string;
  arrivedAt?: string;
  closedNote?: string;
  /** The accepted time the patient asked to move away from. */
  movedFrom?: string;
  /** The patient cancelled this in the app and nobody at the clinic has seen it yet. */
  cancelAlertAt?: string;
  /** "online" is a video call. */
  mode: "in_clinic" | "online";
  /** "video": asked for by someone who is already a patient. Always online. */
  purpose: "first" | "video";
}

/** Someone at the clinic today: when they arrived, were called in and left. */
export interface QueueEntry {
  id: number;
  clinicId: number;
  /** "a12" appointment, "r4" review, "s9" session, "w3" came without a booking. */
  ref: string;
  patientId?: number;
  doctorId?: number;
  reason: string;
  arrivedAt: string;
  calledAt?: string;
  doneAt?: string;
}

export interface SkinReferral {
  id: number;
  clinicId: number;
  uhid: string;
  name: string;
  age: number;
  sex: Sex;
  phone: string;
  city: string;
  concern: string;
  referredAt: string;
  referredBy: string;
  status: "pending" | "enrolled" | "declined";
  patientId?: number;
}

export interface Intake {
  id: number;
  patientId: number;
  source: "app" | "clinic";
  submittedAt: string;
  answers: IntakeAnswers;
}

export interface IntakeAnswers {
  chiefConcern: string;
  onset: string;
  duration: string;
  pattern: string;
  familyHistory: string[];
  recentIllness: string[];
  childbirthLast12m: "yes" | "no" | "na";
  /** Empty when not answered. */
  crashDiet: "yes" | "no" | "";
  thyroidPcos: string[];
  medicines: string;
  scalpSymptoms: string[];
  hairCare: string[];
  notes: string;
}

export interface CaseSheet {
  id: number;
  patientId: number;
  doctorId: number;
  visitDate: string;
  pullTest: "negative" | "positive";
  pullTestHairs?: number;
  scalpFindings: string[];
  trichoscopy: string;
  diagnosis: string;
  notes: string;
  signedAt: string;
}

export type GradingScale = "norwood" | "ludwig" | "sinclair" | "salt";

export interface Grading {
  id: number;
  patientId: number;
  doctorId: number;
  date: string;
  scale: GradingScale;
  value: string;
  /** SALT only: percentage loss per region. */
  saltRegions?: { vertex: number; posterior: number; right: number; left: number };
}

export type PhotoView =
  | "hairline"
  | "crown"
  | "vertex"
  | "left_temple"
  | "right_temple"
  | "part_line"
  | "donor"
  | "trichoscopy";

export interface PhotoQuality {
  brightness: number;
  sharpness: number;
  width: number;
  height: number;
  passed: boolean;
  issues: string[];
}

export interface PhotoAlignment {
  dx: number;
  dy: number;
  scale: number;
  rotation: number;
  /** 0–1 similarity to the baseline photo of the same view after alignment. */
  score: number;
}

export interface Photo {
  id: number;
  patientId: number;
  view: PhotoView;
  source: "clinic" | "home";
  takenAt: string;
  takenBy: string;
  /** Stored file name inside the upload folder. */
  file: string;
  quality: PhotoQuality;
  alignment?: PhotoAlignment;
}

export interface RegimenItem {
  name: string;
  kind: "topical" | "tablet" | "shampoo" | "supplement" | "other";
  dose: string;
  /** Times of day the patient is reminded, e.g. ["09:00", "21:00"]. */
  times: string[];
  /** Days of the week (0 = Sunday) when the item is due; absent means daily. */
  weekdays?: number[];
  instructions: string;
  durationDays: number;
}

export interface Plan {
  id: number;
  patientId: number;
  doctorId: number;
  createdAt: string;
  regimenName: string;
  items: RegimenItem[];
  labs: string[];
  advice: string;
  active: boolean;
}

export interface DoseLog {
  id: number;
  patientId: number;
  planId: number;
  itemName: string;
  date: string;
  time: string;
  loggedAt: string;
}

export type SessionType = "PRP" | "GFC" | "Microneedling" | "Low-level laser";

export interface PackagePayment {
  id: number;
  amount: number;
  mode: "Cash" | "UPI" | "Card";
  paidAt: string;
  receivedBy: string;
}

export interface TreatmentPackage {
  id: number;
  patientId: number;
  name: string;
  sessionType: SessionType;
  totalSessions: number;
  price: number;
  createdAt: string;
  createdBy: string;
  payments: PackagePayment[];
  status: "active" | "completed" | "cancelled";
  invoiceNo: string;
}

export interface TreatmentSession {
  id: number;
  patientId: number;
  packageId: number;
  number: number;
  scheduledAt: string;
  status: "scheduled" | "done" | "missed" | "cancelled";
  consentSigned: boolean;
  notes: string;
  doneAt?: string;
  doneBy?: string;
}

export interface Review {
  id: number;
  patientId: number;
  label: string;
  dueDate: string;
  mode: "in_clinic" | "online";
  status: "scheduled" | "attended" | "missed";
  slot?: string;
  attendedAt?: string;
  outcome?: string;
  bookedBy: "clinic" | "patient";
  /** Set when a missed review has been rebooked as a new appointment. */
  rebookedAs?: number;
}

/** A call to a patient between visits, or a doctor's answer about one. */
export type FollowUpResult = "promised" | "visit" | "no_answer" | "ask_doctor" | "no_change" | "book_visit" | "doctor_called";
export type FollowUpCause = "forgot" | "travel" | "side_effect" | "no_change_seen" | "cost" | "other";

export interface FollowUp {
  id: number;
  patientId: number;
  at: string;
  byId?: number;
  by: string;
  result: FollowUpResult;
  /** Why the patient went quiet, in their own words. */
  cause?: FollowUpCause;
  note: string;
  /** The patient stays off the list until then, unless something new happens. */
  nextAt?: string;
}

export type QuestionTopic = "hair_fall" | "scalp" | "medicine" | "progress" | "other";

/** What a patient asks between visits, with photos, and the doctor's answer. */
export interface PatientQuestion {
  id: number;
  patientId: number;
  topic: QuestionTopic;
  body: string;
  /** Stored file names. Never sent to the browser: photos open by their place in this list. */
  photos: string[];
  askedAt: string;
  answer?: string;
  /** What the doctor asks the patient to do next. */
  nextStep?: "video" | "visit";
  answeredBy?: string;
  answeredById?: number;
  answeredAt?: string;
  /** When the patient opened the answer. */
  seenAt?: string;
}

/** The patient's weekly answer in the app. */
export interface HairCheck {
  id: number;
  patientId: number;
  at: string;
  feeling: "better" | "same" | "worse";
  note: string;
}

export interface ProgressRelease {
  id: number;
  patientId: number;
  view: PhotoView;
  beforePhotoId: number;
  afterPhotoId: number;
  note: string;
  releasedAt: string;
  releasedBy: number;
}

export type ConsentPurpose = "clinical_record" | "teaching" | "research";

export interface Consent {
  id: number;
  patientId: number;
  purpose: ConsentPurpose;
  grantedAt: string;
  revokedAt?: string;
  recordedBy: string;
  method: "in_clinic_signed" | "patient_app";
}

export interface ExportLog {
  id: number;
  patientId: number;
  what: string;
  purpose: string;
  by: string;
  at: string;
}

export interface ErasureRequest {
  id: number;
  patientId: number;
  patientName: string;
  requestedAt: string;
  reason: string;
  status: "pending" | "completed" | "rejected";
  closedAt?: string;
  closedBy?: string;
  note?: string;
}

export interface BreachReport {
  id: number;
  title: string;
  detectedAt: string;
  description: string;
  affectedPatients: number;
  reportedBy: string;
  certInReportedAt?: string;
  boardNotifiedAt?: string;
  patientsNotifiedAt?: string;
  status: "open" | "closed";
}

export interface ProductOrder {
  id: number;
  patientId: number;
  items: { name: string; qty: number; price: number }[];
  createdAt: string;
  status: "placed" | "ready" | "collected" | "cancelled";
  paidMode?: "Cash" | "UPI" | "Card";
}

export interface AuditEntry {
  id: number;
  at: string;
  by: string;
  action: string;
  patientId?: number;
  detail: string;
}

export interface Templates {
  diagnoses: string[];
  scalpFindings: string[];
  labPanels: { name: string; tests: string[] }[];
  regimens: { name: string; items: RegimenItem[] }[];
  packages: { name: string; sessionType: SessionType; sessions: number; price: number; intervalDays: number }[];
  reviewWeeks: number[];
  expectNotes: { title: string; body: string }[];
  products: { name: string; price: number }[];
}

export interface Settings {
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  exportsEnabled: boolean;
  homePhotoIntervalDays: number;
}

export interface Store {
  seq: Record<string, number>;
  /** The whole database, when this one holds only some of the clinics. */
  all?: Store;
  /** The clinics in view. */
  clinics: Clinic[];
  leaves: DoctorLeave[];
  users: User[];
  patients: Patient[];
  appointments: Appointment[];
  queue: QueueEntry[];
  skinReferrals: SkinReferral[];
  intakes: Intake[];
  caseSheets: CaseSheet[];
  gradings: Grading[];
  photos: Photo[];
  plans: Plan[];
  doseLogs: DoseLog[];
  packages: TreatmentPackage[];
  treatmentSessions: TreatmentSession[];
  reviews: Review[];
  releases: ProgressRelease[];
  followUps: FollowUp[];
  hairChecks: HairCheck[];
  questions: PatientQuestion[];
  consents: Consent[];
  exportLog: ExportLog[];
  erasureRequests: ErasureRequest[];
  breachReports: BreachReport[];
  orders: ProductOrder[];
  audit: AuditEntry[];
  templates: Templates;
  settings: Settings;
}
