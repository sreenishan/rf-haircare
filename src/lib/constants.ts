import type { ConsentPurpose, GradingScale, Patient, PhotoView, Role } from "./types";

export const PRODUCT = {
  name: "RF Health",
  module: "Hair & Scalp",
  poweredBy: "RAPDFLY",
};

export const ROLE_LABEL: Record<Role, string> = {
  doctor: "Dermatologist",
  staff: "Clinic Staff",
  owner: "Clinic Owner",
  patient: "Patient",
};

export const VIEW_LABEL: Record<PhotoView, string> = {
  hairline: "Hairline (front)",
  crown: "Crown",
  vertex: "Vertex (top)",
  left_temple: "Left temple",
  right_temple: "Right temple",
  part_line: "Part line",
  donor: "Donor area",
  trichoscopy: "Trichoscopy",
};

export const VIEW_GUIDE: Record<PhotoView, string> = {
  hairline: "Face the camera, hair pulled back, eyebrows at the lower guide line. Hold 30 cm away.",
  crown: "Tilt the head forward 45°. The crown whorl sits in the centre circle.",
  vertex: "Camera directly above the head. The scalp fills the outline; hold 30 cm away.",
  left_temple: "Turn the head 90° right so the left temple faces the camera. Ear at the lower edge.",
  right_temple: "Turn the head 90° left so the right temple faces the camera. Ear at the lower edge.",
  part_line: "Centre parting from front to crown, running along the guide line.",
  donor: "Back of the head, from the occiput to the nape, hair combed down.",
  trichoscopy: "Dermatoscope image of the area of interest. Upload from the dermatoscope.",
};

/** Standard clinic views per hair pattern: a "full baseline set" means all of these. */
export function requiredViews(pattern: Patient["pattern"]): PhotoView[] {
  if (pattern === "female") return ["part_line", "hairline", "crown", "vertex"];
  if (pattern === "patchy") return ["hairline", "crown", "vertex", "left_temple", "right_temple"];
  return ["hairline", "crown", "vertex", "left_temple", "right_temple"];
}

/** The same views in the patient's words. */
export const HOME_VIEW: Partial<Record<PhotoView, { label: string; guide: string }>> = {
  hairline: { label: "Front", guide: "Face the camera with your hair pulled back." },
  crown: { label: "Back of the top", guide: "Tilt your head forward, so the swirl of your hair is in the middle." },
  vertex: { label: "Top", guide: "Hold the phone straight above your head." },
  part_line: { label: "Parting", guide: "Part your hair in the middle and hold the phone above it." },
};

/** Views the patient app asks for each month (a lighter set than the clinic). */
export function homeViews(pattern: Patient["pattern"]): PhotoView[] {
  if (pattern === "female") return ["part_line", "hairline", "crown"];
  return ["hairline", "crown", "vertex"];
}

export const ALL_VIEWS: PhotoView[] = [
  "hairline",
  "crown",
  "vertex",
  "left_temple",
  "right_temple",
  "part_line",
  "donor",
  "trichoscopy",
];

export const SCALE_LABEL: Record<GradingScale, string> = {
  norwood: "Norwood-Hamilton",
  ludwig: "Ludwig",
  sinclair: "Sinclair",
  salt: "SALT score",
};

export const SCALE_VALUES: Record<Exclude<GradingScale, "salt">, string[]> = {
  norwood: ["I", "II", "IIa", "III", "III vertex", "IIIa", "IV", "IVa", "V", "Va", "VI", "VII"],
  ludwig: ["I", "II", "III"],
  sinclair: ["1", "2", "3", "4", "5"],
};

/** SALT region weights: share of the scalp each region represents. */
export const SALT_WEIGHTS = { vertex: 0.4, posterior: 0.24, right: 0.18, left: 0.18 } as const;

export function scalesFor(pattern: Patient["pattern"]): GradingScale[] {
  if (pattern === "female") return ["ludwig", "sinclair"];
  if (pattern === "patchy") return ["salt"];
  return ["norwood"];
}

export const PATTERN_LABEL: Record<Patient["pattern"], string> = {
  male: "Male pattern",
  female: "Female pattern",
  patchy: "Patchy (alopecia areata)",
};

export const SOURCE_LABEL: Record<Patient["source"], string> = {
  skin_referral: "Skin module referral",
  walk_in: "Walk-in",
  app: "Patient app",
};

export const CONSENT_LABEL: Record<ConsentPurpose, string> = {
  clinical_record: "Clinical record",
  teaching: "Teaching (de-identified)",
  research: "Research (de-identified)",
};

export const CONSENT_HELP: Record<ConsentPurpose, string> = {
  clinical_record: "Photos and notes kept in the patient's record and shown to their own doctor. Needed for photo capture.",
  teaching: "De-identified photos used to teach doctors and staff. Never used in advertising.",
  research: "De-identified photos and outcomes used in clinical audits or research.",
};

export const INTAKE_OPTIONS = {
  onset: ["Gradual", "Sudden", "After an illness", "After childbirth", "Not sure"],
  duration: ["Under 3 months", "3–6 months", "6–12 months", "1–3 years", "Over 3 years"],
  pattern: ["Receding hairline", "Thinning at the crown", "Widening part", "Diffuse shedding", "Bald patches", "Not sure"],
  familyHistory: ["Father", "Mother", "Siblings", "Grandparents", "None known"],
  recentIllness: ["Fever above 101°F", "COVID-19", "Dengue or typhoid", "Surgery", "Major stress", "None"],
  thyroidPcos: ["Thyroid problem diagnosed", "Irregular periods", "Acne or facial hair", "Weight change", "None"],
  scalpSymptoms: ["Itching", "Dandruff or flakes", "Oiliness", "Pain or burning", "Redness", "None"],
  hairCare: ["Hair colour or dye", "Straightening or smoothening", "Tight hairstyles", "Daily heat styling", "Helmet daily", "None"],
};

/** "None" and "None known": they can't be combined with another answer. */
export const isNone = (answer: string) => answer.startsWith("None");
/** Answers shown only to women. */
export const WOMEN_ONLY = ["After childbirth", "Irregular periods", "Acne or facial hair"];

export const STATUS_TONE = {
  active: "ok",
  completed: "done",
  discontinued: "neutral",
  erased: "neutral",
  scheduled: "info",
  attended: "ok",
  done: "ok",
  missed: "critical",
  cancelled: "neutral",
  pending: "warn",
  enrolled: "ok",
  declined: "neutral",
  placed: "warn",
  ready: "info",
  collected: "ok",
  open: "critical",
  closed: "done",
  rejected: "neutral",
} as const;

export const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  completed: "Completed",
  discontinued: "Discontinued",
  erased: "Erased",
  scheduled: "Scheduled",
  attended: "Attended",
  done: "Done",
  missed: "Missed",
  cancelled: "Cancelled",
  pending: "Pending",
  enrolled: "Enrolled",
  declined: "Declined",
  placed: "Placed",
  ready: "Ready to collect",
  collected: "Collected",
  open: "Open",
  closed: "Closed",
  rejected: "Rejected",
};
