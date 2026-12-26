import Link from "next/link";
import { MessageCircle, Phone, Search } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { CAUSE_LABEL, doseBook, followUpTeam, followUps, journeyOf, type FollowItem, type Group, type JourneyDay, type Reason } from "@/lib/followups";
import { ROLE_LABEL } from "@/lib/constants";
import { weekOfCare } from "@/lib/hair";
import { PROBLEM } from "@/lib/patient-care";
import { undoFollowUp } from "@/app/actions/followups";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { FollowForm } from "@/components/followups/follow-form";
import { FollowRow } from "@/components/followups/follow-row";
import { EVENT, JourneyKey, JourneyLine } from "@/components/followups/journey";
import { SendForm } from "@/components/ui/side-panel";
import { Card, CardHead, SoftEmpty, SoftPage, SoftTabs, softInput, softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, fmtDay, isoDay } from "@/lib/utils";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Follow-ups" };

const SHOWN = 30;
const FILTERS: { key: Reason; label: string }[] = [
  { key: "doses", label: "Doses" },
  { key: "visit", label: "Missed visits" },
  { key: "photos", label: "Late photos" },
  { key: "worse", label: "Feels worse" },
];
const GROUP: Record<"doctor" | "others", Record<Group, string>> = {
  doctor: { doctor: "Needs you", call: "Staff will call", later: "Call again later", done: "Followed up" },
  others: { doctor: "With the doctor", call: "Call now", later: "Call again later", done: "Followed up" },
};
const PROMISE: Record<Reason, string> = { doses: "Will start again", visit: "Will call us back", photos: "Will send photos", worse: "Will carry on" };
/** Simple questions for the call. None of them is medical advice. */
const ASK: Record<Reason, string[]> = {
  doses: ["Is the reminder in the app switched on?", "What made it hard to take the doses?", "Is there any itching, redness or other problem?"],
  visit: ["Was there a reason you could not come?", "Which day and time suit you?"],
  photos: ["Does the camera open in the app?", "Is there good light, and someone who can help?"],
  worse: ["What feels worse, and since when?", "Which day can you come to the clinic?"],
};
const CAUSES = Object.entries(CAUSE_LABEL).map(([value, label]) => ({ value, label }));

type Params = { show?: string; w?: string; q?: string; open?: string; view?: string };

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const s = await db();
  const book = doseBook(s);
  const all = followUps(s, user, book);
  const owner = user.role === "owner";
  const team = owner && sp.view !== "patients";
  const long = sp.w === "12";
  const search = (sp.q ?? "").trim().slice(0, 60);
  const show = FILTERS.find((f) => f.key === sp.show)?.key;
  const found = all.filter((x) => !search || x.p.name.toLowerCase().includes(search.toLowerCase()));
  const has = (x: FollowItem, r: Reason) => x.reason === r || x.also.some((y) => y.reason === r);
  const items = found.filter((x) => !show || has(x, show));
  const n = (g: Group) => all.filter((x) => x.group === g).length;

  const href = (change: Params) => {
    const q = new URLSearchParams(Object.entries({ show, w: long ? "12" : undefined, q: search || undefined, view: owner && !team ? "patients" : undefined, ...change }).filter((e): e is [string, string] => Boolean(e[1])));
    return `/followups${q.size ? `?${q}` : ""}`;
  };
  const people = (k: number) => `${k} ${k === 1 ? "patient" : "patients"}`;
  const text = owner
    ? "How your team looks after patients between visits."
    : user.role === "doctor"
      ? `${n("doctor") === 1 ? "1 patient needs" : `${n("doctor") || "No"} patients need`} your answer.${n("call") ? ` Staff will call ${n("call")} more.` : ""}`
      : `${n("call") ? people(n("call")) : "Nobody"} to call now${n("later") ? `, ${n("later")} to call again later` : ""}.`;

  return (
    <SoftPage title="Follow-ups" text={text}>
      <LiveRefresh />
      {owner && <SoftTabs label="Follow-ups" current={team ? "team" : "patients"} items={[{ key: "team", label: "Team", href: "/followups" }, { key: "patients", label: "Patients", href: "/followups?view=patients", count: all.length }]} />}
      {team ? (
        <Team items={all} data={followUpTeam(s, all)} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-[10px]">
            <SoftTabs label="Reason" current={show ?? "all"} items={[{ key: "all", label: "All", href: href({ show: undefined }), count: found.length }, ...FILTERS.map((f) => ({ ...f, href: href({ show: f.key }), count: found.filter((x) => has(x, f.key)).length }))]} />
            <div className="flex flex-wrap items-center gap-[7px] max-sm:w-full">
              <form action="/followups" role="search" className="relative max-sm:w-full">
                {show && <input type="hidden" name="show" value={show} />}
                {long && <input type="hidden" name="w" value="12" />}
                {owner && <input type="hidden" name="view" value="patients" />}
                <Search className="pointer-events-none absolute left-[12px] top-[12px] size-[18px] text-[#2f5242]" aria-hidden />
                <input key={search} type="search" name="q" defaultValue={search} placeholder="Find a patient" aria-label="Find a patient" className={cn(softInput, "h-[42px] pl-[38px] sm:w-[200px]")} />
              </form>
              <SoftTabs label="How far back" current={long ? "12" : "4"} items={[{ key: "4", label: "4 weeks", href: href({ w: undefined }) }, { key: "12", label: "12 weeks", href: href({ w: "12" }) }]} />
            </div>
          </div>
          <Card delay={60}>
            <div className="flex flex-wrap items-center justify-between gap-x-[24px] gap-y-[10px] px-[15px] py-[16px] sm:px-[20px]">
              <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em]">Last {long ? 12 : 4} weeks of each patient</h2>
              <JourneyKey />
            </div>
            {items.length === 0 && (
              <div className="border-t border-[#eddfbc] pt-[16px]">
                <SoftEmpty title={search || show ? "No patient matches" : "Every patient is on track"}>
                  {search || show ? "Choose All, or search for another name." : "Patients show here when they stop their doses, miss a visit, are late with photos or feel worse."}
                </SoftEmpty>
              </div>
            )}
            {(["doctor", "call", "later", "done"] as Group[])
              .sort((a, b) => (user.role === "doctor" ? 0 : Number(a === "doctor") - Number(b === "doctor") || 0))
              .map((g) => {
                const rows = items.filter((x) => x.group === g);
                const row = (x: FollowItem) => (
                  <Row key={x.p.id} x={x} role={user.role} canFollow={can(user, "followUps")} me={user.id} days={journeyOf(s, x.p, book, long ? 84 : 28)} doctor={s.users.find((u) => u.id === x.p.doctorId)?.name ?? ""} startOpen={sp.open === String(x.p.id)} clinic={s.settings.clinicName} lastEntry={s.followUps.filter((f) => f.patientId === x.p.id).at(-1)} />
                );
                return (
                  rows.length > 0 && (
                    <section key={g} aria-label={GROUP[user.role === "doctor" ? "doctor" : "others"][g]}>
                      <h3 className="flex justify-between border-t border-[#eddfbc] bg-[#fdf6e6] px-[15px] py-[9px] text-[14px] font-semibold text-[#2f5242] sm:px-[20px]">{GROUP[user.role === "doctor" ? "doctor" : "others"][g]}<span className="tnum">{rows.length}</span></h3>
                      <ul>{rows.slice(0, SHOWN).map(row)}</ul>
                      {rows.length > SHOWN && (
                        <details className="border-t border-[#eddfbc]">
                          <summary className="cursor-pointer px-[20px] py-[14px] text-[14.5px] font-semibold text-accent hover:underline">Show {rows.length - SHOWN} more</summary>
                          <ul>{rows.slice(SHOWN).map(row)}</ul>
                        </details>
                      )}
                    </section>
                  )
                );
              })}
          </Card>
          <p className="text-[14px] text-[#2f5242]">A patient shows here after 3 days without doses, a missed visit, photos 7 days late, or a &ldquo;worse&rdquo; answer in the app. The doctor decides about the treatment.</p>
        </>
      )}
    </SoftPage>
  );
}

type Entry = { id: number; byId?: number; at: string; result: string };

function Row({ x, role, canFollow, me, days, doctor, startOpen, clinic, lastEntry }: { x: FollowItem; role: Role; canFollow: boolean; me: number; days: JourneyDay[]; doctor: string; startOpen: boolean; clinic: string; lastEntry?: Entry }) {
  const { p } = x;
  const phone = p.phone.replace(/\D/g, "").slice(-10);
  const canAct = canFollow && (role === "doctor" ? x.group !== "done" : x.group === "call" || x.group === "later");
  const mainJob = role === "doctor" ? x.group === "doctor" : role === "staff" && x.group === "call";
  const canUndo = lastEntry && lastEntry.byId === me && lastEntry.result !== "visit" && Date.now() - new Date(lastEntry.at).getTime() < 30 * 60_000;
  const history = days.flatMap((d) => d.events.map((e) => ({ ...e, date: d.date }))).reverse();
  return (
    <FollowRow
      name={p.name}
      action={mainJob ? (role === "doctor" ? "Answer" : "Follow up") : "Open"}
      strong={mainJob}
      startOpen={startOpen}
      line={<JourneyLine days={days} usesApp={Boolean(p.appActivatedAt)} />}
      info={
        <>
          <p className="text-[16px] font-semibold"><Link href={`/patients/${p.id}`} className="hover:underline">{p.name}</Link></p>
          <p className={cn("text-[14.5px] font-semibold leading-[20px] [overflow-wrap:anywhere]", (x.group === "call" || x.group === "doctor") && "text-[#a11d1d]")}>{x.title}</p>
          <p className="mt-[2px] text-[14px] leading-[20px] text-[#2f5242]">{role !== "doctor" && doctor}{x.late && <>{role !== "doctor" && ", "}<b className="font-semibold text-[#7d4205]">waiting {x.waitingDays} days</b></>}</p>
        </>
      }
    >
      <div className="grid gap-x-[40px] gap-y-[22px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="min-w-0">
          <p className="text-[15.5px] font-semibold">{x.text}</p>
          {x.also.length > 0 && <p className="mt-[3px] text-[14.5px] font-semibold text-[#7d4205]">Also: {x.also.map((y) => y.title).join(", ")}</p>}
          <p className="mt-[3px] text-[14px] text-[#2f5242]">{PROBLEM[p.pattern]}, week {weekOfCare(p)}{!p.appActivatedAt && ". The patient app is not set up, so doses are not counted"}</p>
          <div className="mt-[14px] flex flex-wrap gap-[8px]">
            {phone.length === 10 && role !== "owner" && (
              <>
                <a href={`tel:+91${phone}`} className={x.group === "done" ? softQuiet : softPrimary}><Phone className="size-[17px]" aria-hidden /> Call {p.phone}</a>
                {/* A plain request to call back: nothing about the treatment leaves the clinic. */}
                <a href={`https://wa.me/91${phone}?text=${encodeURIComponent(`Hello ${p.name.split(" ")[0]}, this is ${clinic}. Please call us when you are free.`)}`} target="_blank" rel="noreferrer" className={softQuiet}><MessageCircle className="size-[17px]" aria-hidden /> WhatsApp</a>
              </>
            )}
            <Link href={`/patients/${p.id}`} className={softQuiet}>Open record</Link>
          </div>
          <h4 className="mb-[4px] mt-[20px] text-[15px] font-semibold">What happened</h4>
          {history.length === 0 && <p className="text-[14.5px] text-[#2f5242]">Nothing in these weeks.</p>}
          <ul>
            {history.slice(0, 8).map((e, i) => {
              const { icon: Icon, bad } = EVENT[e.kind];
              return (
                <li key={i} className="grid grid-cols-[62px_18px_minmax(0,1fr)] gap-x-[10px] border-t border-[#f1e6c8] py-[8px] text-[14.5px] leading-[21px] first:border-t-0">
                  <span className="text-[14px] text-[#2f5242]">{fmtDay(e.date)}</span>
                  <Icon size={16} strokeWidth={2.1} aria-hidden className={cn("mt-[3px]", bad ? "text-[#b42323]" : "text-accent")} />
                  <span className="[overflow-wrap:anywhere]">{e.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="min-w-0">
          {canAct ? (
            <>
              {role === "staff" && (
                <div className="mb-[18px] rounded-[13px] bg-[#fdf0d8] px-[15px] py-[12px] text-[14.5px] leading-[21px]">
                  <p className="font-semibold">What to ask</p>
                  <ul className="mt-[3px] list-disc pl-[18px]">{ASK[x.reason].map((a) => <li key={a}>{a}</li>)}</ul>
                  <p className="mt-[6px] text-[#2f5242]">Please give no medical advice. Send those questions to the doctor.</p>
                </div>
              )}
              <FollowForm patientId={p.id} doctor={role === "doctor"} promise={PROMISE[x.reason]} books={x.books.label} today={isoDay()} causes={CAUSES} />
            </>
          ) : (
            <p className="text-[14.5px] text-[#2f5242]">{x.group === "doctor" ? `${doctor} will answer this.` : x.group === "done" ? "Nothing to do now." : "The clinic staff follow this up."}</p>
          )}
          {canUndo && <SendForm action={undoFollowUp} hidden={{ id: lastEntry.id }} submit="Take back my last entry" tone="quiet" className="mt-[14px]" buttonClass="h-[42px] w-fit text-[14.5px]" />}
        </div>
      </div>
    </FollowRow>
  );
}

function Team({ items, data }: { items: FollowItem[]; data: ReturnType<typeof followUpTeam> }) {
  const month = new Date().toLocaleDateString("en-IN", { month: "long" });
  const calls = items.filter((x) => x.group === "call" || x.group === "later");
  const late = items.filter((x) => x.late).length;
  const top = Math.max(1, ...data.causes.map((c) => c.n));
  const figures = [
    { label: "Waiting for a call", value: String(calls.length) },
    { label: "Waiting for a doctor", value: String(items.filter((x) => x.group === "doctor").length) },
    { label: "Waiting more than 2 days", value: String(late), bad: late > 0 },
    { label: `Came back in ${month}`, value: data.followed ? `${data.cameBack} of ${data.followed}` : "–" },
  ];
  return (
    <>
      <Card delay={60} className="grid grid-cols-2 lg:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label} className="border-[#eddfbc] px-[16px] py-[15px] even:border-l max-lg:[&:nth-child(n+3)]:border-t lg:px-[20px] lg:[&:nth-child(3)]:border-l">
            <p className="text-[14px] text-[#2f5242]">{f.label}</p>
            <p className={cn("mt-[3px] text-[23px] font-bold leading-[1.2] tracking-[-0.035em] tnum lg:text-[28px]", f.bad && "text-[#a11d1d]")}>{f.value}</p>
          </div>
        ))}
      </Card>
      <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card delay={120}>
          <CardHead title="Who is doing follow-ups" />
          <table className="w-full text-[15px]">
            <thead>
              <tr className="text-[14px] text-[#2f5242] [&>th]:px-[10px] [&>th]:pb-[9px] [&>th]:text-right [&>th]:font-medium [&>th:first-child]:pl-[20px] [&>th:first-child]:text-left [&>th:last-child]:pr-[20px]"><th scope="col">Name</th><th scope="col">Waiting</th><th scope="col">This week</th><th scope="col">{month}</th></tr>
            </thead>
            <tbody>
              {data.people.map((r) => (
                <tr key={r.user.id} className="border-t border-[#eddfbc] tnum [&>td]:px-[10px] [&>td]:text-right [&>td:last-child]:pr-[20px]">
                  <th scope="row" className="py-[12px] pl-[20px] text-left font-semibold">{r.user.name}<span className="block text-[14px] font-normal text-[#2f5242]">{r.user.title || ROLE_LABEL[r.user.role]}</span></th>
                  <td>{r.waiting ?? <span className="text-[#2f5242]">–</span>}{Boolean(r.late) && <span className="block text-[13.5px] font-semibold text-[#a11d1d]">{r.late} late</span>}</td>
                  <td>{r.week}</td>
                  <td>{r.month}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.people.length === 0 && <SoftEmpty title="No doctors or staff yet">Add them under Users.</SoftEmpty>}
          <p className="border-t border-[#eddfbc] px-[20px] py-[13px] text-[14px] text-[#2f5242]">Staff share one call list, so only doctors have their own waiting patients.</p>
        </Card>
        <Card delay={180}>
          <CardHead title={`Why patients went quiet in ${month}`} />
          {data.causes.length === 0 ? (
            <SoftEmpty title="No reasons yet">Staff choose a reason after each call.</SoftEmpty>
          ) : (
            <ul className="space-y-[14px] px-[20px] pb-[20px]">
              {data.causes.map((c) => (
                <li key={c.label}>
                  <p className="flex justify-between gap-[12px] text-[15px]"><span>{c.label}</span><b className="font-semibold tnum">{c.n}</b></p>
                  <span aria-hidden className="mt-[6px] block h-[9px]"><span className="pay-bar block h-full rounded-[5px] bg-[#1f7a55]" style={{ width: `${(c.n / top) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-[#eddfbc] px-[20px] py-[13px] text-[14px] text-[#2f5242]">Came back: took a dose, sent photos or came to a visit after the call.</p>
        </Card>
      </div>
    </>
  );
}
