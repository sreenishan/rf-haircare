"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { RegimenItem, Templates } from "@/lib/types";
import { Input, Label, Select, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const blank: RegimenItem = { name: "", kind: "topical", dose: "", times: ["09:00"], instructions: "", durationDays: 90 };

/**
 * The doctor builds the regimen; templates are the doctor's own, and nothing is
 * suggested by the software. Reminder times drive the patient app.
 */
export function RegimenBuilder({
  templates,
  initial,
  initialName,
  initialLabs,
  initialAdvice,
}: {
  templates: Pick<Templates, "regimens" | "labPanels">;
  initial: RegimenItem[];
  initialName: string;
  initialLabs: string[];
  initialAdvice: string;
}) {
  const [items, setItems] = useState<RegimenItem[]>(initial.length ? initial : [{ ...blank }]);
  const [name, setName] = useState(initialName);
  const [labs, setLabs] = useState<string[]>(initialLabs);
  const tests = [...new Set(templates.labPanels.flatMap((p) => p.tests))];

  const update = (i: number, patch: Partial<RegimenItem>) => setItems(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  return (
    <div className="space-y-[20px]">
      <div className="grid gap-[12px] sm:grid-cols-2">
        <div>
          <Label htmlFor="tpl">Start from one of your templates</Label>
          <Select
            id="tpl"
            defaultValue=""
            onChange={(e) => {
              const t = templates.regimens.find((r) => r.name === e.target.value);
              if (t) {
                setItems(t.items.map((x) => ({ ...x, times: [...x.times], weekdays: x.weekdays ? [...x.weekdays] : undefined })));
                setName(t.name);
              }
            }}
          >
            <option value="">Choose a template</option>
            {templates.regimens.map((r) => <option key={r.name}>{r.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="regimenName" required>Regimen name</Label>
          <Input id="regimenName" name="regimenName" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
      </div>

      <div className="space-y-[12px]">
        {items.map((it, i) => (
          <fieldset key={i} className="rounded-[10px] border border-line p-[14px]">
            <legend className="px-[4px] text-[12.5px] font-medium text-ink-2">Item {i + 1}</legend>
            <div className="grid gap-[12px] md:grid-cols-12">
              <div className="md:col-span-5">
                <Label htmlFor={`n${i}`} required>Medicine or product</Label>
                <Input id={`n${i}`} value={it.name} onChange={(e) => update(i, { name: e.target.value })} required />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor={`k${i}`}>Type</Label>
                <Select id={`k${i}`} value={it.kind} onChange={(e) => update(i, { kind: e.target.value as RegimenItem["kind"] })}>
                  <option value="topical">Topical</option>
                  <option value="tablet">Tablet</option>
                  <option value="shampoo">Shampoo</option>
                  <option value="supplement">Supplement</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <div className="md:col-span-3">
                <Label htmlFor={`d${i}`}>Dose</Label>
                <Input id={`d${i}`} value={it.dose} onChange={(e) => update(i, { dose: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor={`u${i}`}>Days</Label>
                <Input id={`u${i}`} type="number" min={1} max={730} value={it.durationDays} onChange={(e) => update(i, { durationDays: Number(e.target.value) })} />
              </div>
              <div className="md:col-span-5">
                <Label htmlFor={`t${i}`} required>Reminder times</Label>
                <div className="flex flex-wrap items-center gap-[6px]">
                  {it.times.map((t, k) => (
                    <span key={k} className="inline-flex items-center gap-[4px]">
                      <Input
                        id={k === 0 ? `t${i}` : undefined}
                        type="time"
                        value={t}
                        aria-label={`Reminder time ${k + 1}`}
                        onChange={(e) => update(i, { times: it.times.map((x, j) => (j === k ? e.target.value : x)) })}
                        className="w-[112px]"
                      />
                      {it.times.length > 1 && (
                        <button type="button" aria-label="Remove time" onClick={() => update(i, { times: it.times.filter((_, j) => j !== k) })} className="text-ink-3 hover:text-critical">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </span>
                  ))}
                  {it.times.length < 4 && (
                    <button type="button" onClick={() => update(i, { times: [...it.times, "21:00"] })} className="text-[12.5px] font-medium text-accent hover:underline">
                      Add time
                    </button>
                  )}
                </div>
              </div>
              <div className="md:col-span-7">
                <p className="mb-[6px] text-[12.5px] font-medium text-ink-2">Days of the week <span className="font-normal text-ink-3">(none ticked = every day)</span></p>
                <div className="flex flex-wrap gap-[4px]">
                  {DAYS.map((d, k) => {
                    const on = it.weekdays?.includes(k) ?? false;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          const cur = new Set(it.weekdays ?? []);
                          if (on) cur.delete(k);
                          else cur.add(k);
                          update(i, { weekdays: cur.size ? [...cur].sort() : undefined });
                        }}
                        className={on ? "h-[30px] rounded-[8px] bg-surface px-[8px] text-[12px] font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "h-[30px] rounded-[8px] bg-surface px-[8px] text-[12px] text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink"}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="md:col-span-12">
                <Label htmlFor={`i${i}`}>Instructions for the patient</Label>
                <Input id={`i${i}`} value={it.instructions} onChange={(e) => update(i, { instructions: e.target.value })} />
              </div>
            </div>
            {items.length > 1 && (
              <button type="button" onClick={() => setItems(items.filter((_, k) => k !== i))} className="mt-[10px] inline-flex items-center gap-[6px] text-[12.5px] text-critical hover:underline">
                <Trash2 size={14} /> Remove item
              </button>
            )}
          </fieldset>
        ))}
        <Button type="button" variant="secondary" size="sm" onClick={() => setItems([...items, { ...blank, times: ["09:00"] }])}>
          <Plus size={15} /> Add item
        </Button>
      </div>

      <fieldset>
        <legend className="mb-[6px] text-[12.5px] font-medium text-ink-2">Lab tests</legend>
        <div className="mb-[8px] flex flex-wrap gap-[6px]">
          {templates.labPanels.map((p) => (
            <button key={p.name} type="button" onClick={() => setLabs([...new Set([...labs, ...p.tests])])} className="rounded-[8px] px-[10px] py-[5px] text-[12px] bg-surface text-accent shadow-[var(--shadow-raised-sm)] hover:text-accent-hover active:shadow-[var(--shadow-inset-sm)]">
              + {p.name}
            </button>
          ))}
          {labs.length > 0 && (
            <button type="button" onClick={() => setLabs([])} className="px-[8px] py-[4px] text-[12px] text-ink-3 hover:text-ink">Clear</button>
          )}
        </div>
        <div className="flex flex-wrap gap-[8px]">
          {tests.map((t) => (
            <label key={t} className="inline-flex cursor-pointer items-center gap-[8px] rounded-[10px] bg-surface px-[10px] py-[6px] text-[13px] text-ink-2 shadow-[var(--shadow-raised-sm)] has-[:checked]:text-accent has-[:checked]:shadow-[var(--shadow-inset-sm)]">
              <input type="checkbox" name="labs" value={t} checked={labs.includes(t)} onChange={(e) => setLabs(e.target.checked ? [...labs, t] : labs.filter((x) => x !== t))} className="accent-[#164734]" />
              {t}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <Label htmlFor="advice">Advice</Label>
        <Textarea id="advice" name="advice" defaultValue={initialAdvice} maxLength={1000} />
      </div>
      <input type="hidden" name="items" value={JSON.stringify(items)} />
    </div>
  );
}
