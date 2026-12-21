import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { removeRegimenTemplate, saveExpectNote, saveTemplateList } from "@/app/actions/templates";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { inr } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clinical templates" };

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const t = (await db()).templates;
  const canEdit = CAN.templates.includes(user.role);

  const lists = [
    { key: "diagnoses", title: "Diagnosis pick-list", help: "One diagnosis per line. Doctors pick from this list on the case sheet.", value: t.diagnoses.join("\n"), rows: 9 },
    { key: "scalpFindings", title: "Scalp findings", help: "One finding per line.", value: t.scalpFindings.join("\n"), rows: 9 },
    { key: "labPanels", title: "Lab panels", help: "One panel per line: Panel name: Test 1, Test 2, Test 3", value: t.labPanels.map((p) => `${p.name}: ${p.tests.join(", ")}`).join("\n"), rows: 4 },
    { key: "packages", title: "Session packages", help: "Name | PRP, GFC, Microneedling or Low-level laser | sessions | price (₹) | days between sessions", value: t.packages.map((p) => `${p.name} | ${p.sessionType} | ${p.sessions} | ${p.price} | ${p.intervalDays}`).join("\n"), rows: 5 },
    { key: "products", title: "Products the clinic sells", help: "Name | price (₹). Patients reorder these from the app.", value: t.products.map((p) => `${p.name} | ${p.price}`).join("\n"), rows: 6 },
  ];

  return (
    <>
      <PageHeader title="Clinical templates" subtitle="Every clinical list is configured by the doctors. The software never picks a drug or a diagnosis." />
      <ErrorBanner message={error} />
      {!canEdit && <Notice tone="info" className="mb-[16px]">Only doctors can change clinical templates.</Notice>}
      <div className="grid gap-[20px] xl:grid-cols-2">
        <Panel title="Review points" className="xl:col-span-2">
          <form action={saveTemplateList} className="flex flex-wrap items-end gap-[12px]" id="reviewWeeks">
            <input type="hidden" name="list" value="reviewWeeks" />
            <div className="min-w-[240px] flex-1">
              <label htmlFor="rw" className="mb-[6px] block text-[12.5px] font-medium text-ink-2">Weeks after enrolment when a review is booked automatically</label>
              <Input id="rw" name="value" defaultValue={t.reviewWeeks.join(", ")} disabled={!canEdit} />
            </div>
            {canEdit && <Button type="submit" variant="secondary">Save</Button>}
          </form>
        </Panel>

        {lists.map((l) => (
          <Panel key={l.key} title={l.title}>
            <form action={saveTemplateList} id={l.key}>
              <input type="hidden" name="list" value={l.key} />
              <p className="mb-[8px] text-[12.5px] text-ink-3">{l.help}</p>
              <Textarea name="value" defaultValue={l.value} rows={l.rows} disabled={!canEdit} className="font-mono text-[12.5px]" aria-label={l.title} />
              {canEdit && <div className="mt-[10px] flex justify-end"><Button type="submit" variant="secondary" size="sm">Save list</Button></div>}
            </form>
          </Panel>
        ))}

        <Panel title="Regimen templates" className="xl:col-span-2">
          <div id="regimens" className="grid gap-[12px] md:grid-cols-2 xl:grid-cols-3">
            {t.regimens.map((r) => (
              <div key={r.name} className="rounded-[10px] border border-line p-[14px]">
                <p className="text-[13.5px] font-semibold">{r.name}</p>
                <ul className="mt-[6px] space-y-[2px] text-[12.5px] text-ink-2">
                  {r.items.map((i) => <li key={i.name}>{i.name} · {i.dose} · {i.times.join(", ")}</li>)}
                </ul>
                {canEdit && (
                  <form action={removeRegimenTemplate} className="mt-[8px]">
                    <input type="hidden" name="name" value={r.name} />
                    <button className="text-[12px] text-critical hover:underline">Remove template</button>
                  </form>
                )}
              </div>
            ))}
          </div>
          <p className="mt-[12px] text-[12.5px] text-ink-3">To add a regimen template, write a plan for a patient and use &ldquo;Save as template&rdquo; on the Plan &amp; labs tab.</p>
        </Panel>

        <Panel title="What to expect: notes in the patient app" className="xl:col-span-2">
          <div id="expect" className="grid gap-[14px] lg:grid-cols-2">
            {t.expectNotes.map((n, i) => (
              <form key={i} action={saveExpectNote} className="space-y-[8px] rounded-[10px] border border-line p-[14px]">
                <input type="hidden" name="index" value={i} />
                <Input name="title" defaultValue={n.title} disabled={!canEdit} aria-label="Title" />
                <Textarea name="body" defaultValue={n.body} rows={4} disabled={!canEdit} aria-label="Note" />
                {canEdit && (
                  <div className="flex justify-between">
                    <button name="op" value="remove" className="text-[12.5px] text-critical hover:underline">Remove</button>
                    <Button type="submit" name="op" value="save" variant="secondary" size="sm">Save note</Button>
                  </div>
                )}
              </form>
            ))}
            {canEdit && (
              <form action={saveExpectNote} className="space-y-[8px] rounded-[10px] border border-dashed border-accent-border p-[14px]">
                <input type="hidden" name="index" value={-1} />
                <Input name="title" placeholder="New note title" aria-label="New note title" required />
                <Textarea name="body" rows={4} placeholder="What the patient should know, in plain words." aria-label="New note" required />
                <div className="flex justify-end"><Button type="submit" size="sm">Add note</Button></div>
              </form>
            )}
          </div>
        </Panel>
      </div>
      {t.packages.length > 0 && <p className="mt-[16px] text-[12px] text-ink-3">Package prices shown to staff: {t.packages.map((p) => `${p.name} ${inr(p.price)}`).join(" · ")}</p>}
    </>
  );
}
