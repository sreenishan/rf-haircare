import "server-only";
import { q } from "./pg";
import { packagePaid, patientById } from "./hair";
import type { Store, User } from "./types";
import { addDays, daysBetween, fmtDate, fmtDay, inr, isoDay } from "./utils";

/** Counts and money between two dates, next to the same number of days before. Never holds patient names. */

export const PRESETS = [
  ["today", "Today"],
  ["week", "This week"],
  ["month", "This month"],
  ["last", "Last month"],
  ["year", "This year"],
] as const;

export type Range = { key: string; from: string; to: string; days: number };

const isDate = (v?: string): v is string => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v) && isoDay(new Date(`${v}T00:00:00`)) === v);
const MAX_DAYS = 366 * 3;

/** Reads the chosen dates. Anything wrong falls back to this month. */
export function readRange(sp: { range?: string; from?: string; to?: string }, now = new Date()): Range & { note?: string } {
  const today = isoDay(now);
  const make = (key: string, from: string, to: string) => ({ key, from, to, days: daysBetween(from, to) + 1 });
  const month = make("month", isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), today);
  if (sp.from || sp.to) {
    if (!isDate(sp.from) || !isDate(sp.to)) return { ...month, note: "Choose both dates. Showing this month." };
    const [from, last] = sp.from <= sp.to ? [sp.from, sp.to] : [sp.to, sp.from];
    if (from > today) return { ...month, note: "Those dates are still to come. Showing this month." };
    const out = make("custom", from, last > today ? today : last);
    return out.days > MAX_DAYS ? { ...month, note: "Choose up to three years at a time. Showing this month." } : out;
  }
  if (sp.range === "today") return make("today", today, today);
  if (sp.range === "week") return make("week", isoDay(addDays(now, -((now.getDay() + 6) % 7))), today);
  if (sp.range === "last") return make("last", isoDay(new Date(now.getFullYear(), now.getMonth() - 1, 1)), isoDay(new Date(now.getFullYear(), now.getMonth(), 0)));
  if (sp.range === "year") return make("year", `${now.getFullYear()}-01-01`, today);
  return month;
}

type Kind = "First visits" | "Reviews" | "Sessions" | "Video calls";
export type Outcome = { kind: Kind; came: number; missed: number; cancelled: number };

type Viewer = Pick<User, "id" | "role">;

/** Everything that happened from `from` to `to`, for one doctor or the whole clinic. */
function count(s: Store, doctorId: number | undefined, from: string, to: string) {
  const inside = (at?: string) => {
    if (!at) return undefined;
    const d = at.length === 10 ? at : isoDay(new Date(at));
    return d >= from && d <= to ? d : undefined;
  };
  const doctorOf = (patientId: number) => patientById(s, patientId)?.doctorId;
  const mine = (id?: number) => !doctorId || id === doctorId;

  const kinds = new Map<Kind, Outcome>((["First visits", "Video calls", "Reviews", "Sessions"] as Kind[]).map((kind) => [kind, { kind, came: 0, missed: 0, cancelled: 0 }]));
  const seenDays: string[] = [];
  const perDoctor = new Map<number | undefined, { came: number; missed: number }>();
  const note = (kind: Kind, what: "came" | "missed" | "cancelled", day: string, doctor?: number) => {
    kinds.get(kind)![what]++;
    if (what === "cancelled") return;
    const d = perDoctor.get(doctor) ?? { came: 0, missed: 0 };
    d[what]++;
    perDoctor.set(doctor, d);
    if (what === "came") seenDays.push(day);
  };

  for (const a of s.appointments) {
    const day = inside(a.scheduledAt);
    if (!day || !mine(a.doctorId)) continue;
    const what = a.status === "enrolled" || a.status === "arrived" ? "came" : a.status === "no_show" ? "missed" : a.status === "cancelled" ? "cancelled" : undefined;
    if (what) note(a.purpose === "video" ? "Video calls" : "First visits", what, day, a.doctorId);
  }
  let due = 0;
  let kept = 0;
  const today = isoDay();
  for (const r of s.reviews) {
    const doctor = doctorOf(r.patientId);
    if (!mine(doctor)) continue;
    if (inside(r.dueDate) && (r.dueDate < today || r.status !== "scheduled")) {
      due++;
      if (r.status === "attended") kept++;
    }
    const came = r.status === "attended" ? inside(r.attendedAt ?? r.dueDate) : undefined;
    if (came) note("Reviews", "came", came, doctor);
    else if ((r.status === "missed" || (r.status === "scheduled" && r.dueDate < today)) && inside(r.dueDate)) note("Reviews", "missed", r.dueDate, doctor);
  }
  for (const x of s.treatmentSessions) {
    const doctor = doctorOf(x.patientId);
    if (!mine(doctor)) continue;
    const came = x.status === "done" ? inside(x.doneAt ?? x.scheduledAt) : undefined;
    const day = inside(x.scheduledAt);
    if (came) note("Sessions", "came", came, doctor);
    else if (day && x.status === "missed") note("Sessions", "missed", day, doctor);
    else if (day && x.status === "cancelled") note("Sessions", "cancelled", day, doctor);
  }

  const joined = s.patients.filter((p) => p.status !== "erased" && mine(p.doctorId) && inside(p.enrolledAt));

  // The same rule as the money chart on the dashboard: orders count on the day they were placed.
  const money: { day: string; amount: number; mode: string; from: "Treatment packages" | "Products" }[] = [];
  for (const k of s.packages) for (const p of k.payments) {
    const day = inside(p.paidAt);
    if (day) money.push({ day, amount: p.amount, mode: p.mode, from: "Treatment packages" });
  }
  for (const o of s.orders) {
    const day = o.status === "collected" ? inside(o.createdAt) : undefined;
    if (day) money.push({ day, amount: o.items.reduce((a, i) => a + i.qty * i.price, 0), mode: o.paidMode ?? "Not noted", from: "Products" });
  }

  const outcomes = [...kinds.values()];
  const sum = (k: "came" | "missed" | "cancelled") => outcomes.reduce((a, o) => a + o[k], 0);
  return { outcomes, came: sum("came"), missed: sum("missed"), cancelled: sum("cancelled"), seenDays, perDoctor, joined, money, received: money.reduce((a, m) => a + m.amount, 0), due, kept };
}

/** Average minutes from arriving to being called in. */
async function averageWait(clinics: number[], doctorId: number | undefined, from: string, to: string) {
  const [r] = await q<{ n: number; avg: number | null }>(
    `SELECT count(*)::int AS n, avg(extract(epoch FROM called_at - arrived_at) / 60)::float AS avg
       FROM clinic_queue WHERE called_at IS NOT NULL AND arrived_at >= $1 AND arrived_at < $2 AND ($3::int IS NULL OR doctor_id = $3) AND clinic_id = ANY($4)`,
    [new Date(`${from}T00:00:00`), addDays(to, 1), doctorId ?? null, clinics]
  );
  return { n: r.n, minutes: r.avg === null ? undefined : Math.round(r.avg) };
}

export type Bucket = { key: string; label: string; long: string; seen: number; money: number; joined: number };

/** Days for up to a month, weeks for up to four months, otherwise months. */
function buckets(r: Range): { unit: "day" | "week" | "month"; list: Bucket[]; keyOf: (day: string) => string } {
  const unit = r.days <= 31 ? "day" : r.days <= 124 ? "week" : "month";
  const keyOf = (day: string) => {
    if (unit === "day") return day;
    if (unit === "month") return day.slice(0, 7);
    const d = new Date(`${day}T00:00:00`);
    return isoDay(addDays(d, -((d.getDay() + 6) % 7)));
  };
  const list: Bucket[] = [];
  for (let i = 0; i < r.days; i++) {
    const d = addDays(r.from, i);
    const key = keyOf(isoDay(d));
    if (list.at(-1)?.key === key) continue;
    const label = unit === "month" ? d.toLocaleDateString("en-IN", { month: "short" }) : unit === "day" && r.days <= 7 ? d.toLocaleDateString("en-IN", { weekday: "short" }) : unit === "day" ? String(d.getDate()) : fmtDay(d);
    const long = unit === "month" ? d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : unit === "week" ? `Week from ${fmtDate(d)}` : fmtDate(d);
    list.push({ key, label, long, seen: 0, money: 0, joined: 0 });
  }
  return { unit, list, keyOf };
}

export async function report(s: Store, user: Viewer, r: Range) {
  const doctorId = user.role === "doctor" ? user.id : undefined;
  const clinics = s.clinics.map((c) => c.id);
  const before = { from: isoDay(addDays(r.from, -r.days)), to: isoDay(addDays(r.from, -1)) };
  const now = count(s, doctorId, r.from, r.to);
  const then = count(s, doctorId, before.from, before.to);
  const [wait, waitThen] = await Promise.all([averageWait(clinics, doctorId, r.from, r.to), averageWait(clinics, doctorId, before.from, before.to)]);

  const b = buckets(r);
  const byKey = new Map(b.list.map((x) => [x.key, x]));
  for (const d of now.seenDays) byKey.get(b.keyOf(d))!.seen++;
  for (const m of now.money) byKey.get(b.keyOf(m.day))!.money += m.amount;
  for (const p of now.joined) byKey.get(b.keyOf(isoDay(new Date(p.enrolledAt))))!.joined++;

  const tally = <T,>(list: T[], key: (x: T) => string, n: (x: T) => number = () => 1) => {
    const m = new Map<string, number>();
    for (const x of list) m.set(key(x), (m.get(key(x)) ?? 0) + n(x));
    return [...m].map(([label, value]) => ({ label, value })).sort((a, c) => c.value - a.value);
  };
  const joinedIds = new Set(now.joined.map((p) => p.id));
  // Each new patient counts once, with their latest diagnosis.
  const diagnosis = new Map<number, string>();
  for (const c of [...s.caseSheets].sort((a, c) => a.signedAt.localeCompare(c.signedAt))) if (joinedIds.has(c.patientId)) diagnosis.set(c.patientId, c.diagnosis);

  const doctorIds = new Set<number | undefined>([...now.perDoctor.keys(), ...now.joined.map((p) => p.doctorId)]);
  const doctors = [...doctorIds]
    .map((id) => ({ name: s.users.find((u) => u.id === id)?.name ?? "No doctor yet", joined: now.joined.filter((p) => p.doctorId === id).length, ...(now.perDoctor.get(id) ?? { came: 0, missed: 0 }) }))
    .sort((a, c) => c.came - a.came || c.joined - a.joined);

  return {
    before,
    now,
    then,
    wait,
    waitThen,
    unit: b.unit,
    buckets: b.list,
    modes: tally(now.money, (m) => m.mode, (m) => m.amount),
    sources: tally(now.money, (m) => m.from, (m) => m.amount),
    came: tally(now.joined, (p) => ({ skin_referral: "Skin referral", walk_in: "Walk-in", app: "Patient app" })[p.source]),
    problems: tally([...diagnosis.values()], (d) => d || "Not noted"),
    doctors,
    // What is owed today, whatever the dates.
    owed: s.packages.filter((k) => k.status !== "cancelled" && patientById(s, k.patientId)?.status !== "erased").reduce((a, k) => a + Math.max(0, k.price - packagePaid(k)), 0),
  };
}

export type Report = Awaited<ReturnType<typeof report>>;

/** The report as a spreadsheet file. A leading quote stops a name such as "=…" from running as a formula. */
export function reportCsv(r: Range, d: Report, owner: boolean): string {
  const cell = (v: string | number) => (typeof v === "number" ? String(v) : `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`);
  const rows: (string | number)[][] = [
    ["Report", `${fmtDate(r.from)} to ${fmtDate(r.to)}`],
    [],
    ["", "This time", "Before"],
    ...(owner ? [["Money received", d.now.received, d.then.received], ["Still owed today", d.owed]] : []),
    ["Visits held", d.now.came, d.then.came],
    ["New patients", d.now.joined.length, d.then.joined.length],
    ["Did not come", d.now.missed, d.then.missed],
    ["Reviews due", d.now.due, d.then.due],
    ["Reviews attended", d.now.kept, d.then.kept],
    ["Average wait in minutes", d.wait.minutes ?? "", d.waitThen.minutes ?? ""],
    [],
    [{ day: "Day", week: "Week", month: "Month" }[d.unit], "Visits held", "New patients", ...(owner ? ["Money received"] : [])],
    ...d.buckets.map((b) => [b.long, b.seen, b.joined, ...(owner ? [b.money] : [])]),
    [],
    ["Visits", "Came", "Did not come", "Cancelled"],
    ...d.now.outcomes.map((o) => [o.kind, o.came, o.missed, o.cancelled]),
    ...(owner
      ? [[], ["Paid by", "Amount"], ...d.modes.map((m) => [m.label, m.value]), [], ["Doctor", "New patients", "Came", "Did not come"], ...d.doctors.map((x) => [x.name, x.joined, x.came, x.missed])]
      : []),
  ];
  return "\uFEFF" + rows.map((x) => x.map(cell).join(",")).join("\r\n");
}

/** "12 more than before", for the line under a figure. */
export function change(now: number, then: number, money = false): string {
  const d = now - then;
  const n = money ? inr(Math.abs(d)) : String(Math.abs(d));
  return d === 0 ? "Same as before" : `${n} ${d > 0 ? "more" : "less"} than before`;
}
