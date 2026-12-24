/**
 * Details shown on the public landing page. Use real, confirmed details only.
 * While `doctor` is null the profile section is hidden on the live site (a
 * reminder shows in development); while `whatsapp` is empty so is its button.
 */
export type LandingDoctor = {
  name: string;
  qualifications: string;
  role: string;
  /** Two or three sentences. */
  bio: string;
  /** Short facts, e.g. registration number, years in practice, city. */
  facts: { label: string; value: string }[];
  /** A portrait in public/, e.g. "/landing/doctor.webp". */
  photo: string;
};

export const LANDING: { doctor: LandingDoctor | null; whatsapp: string } = {
  doctor: null,
  // Country code and number, digits only, e.g. 91 followed by 10 digits.
  whatsapp: "",
};
