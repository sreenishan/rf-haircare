"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";
import type { SessionType, Templates } from "@/lib/types";

const BACK = "/templates";
function fail(message: string): never {
  redirect(failPath(BACK, message));
}
const lines = (v: string) => v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const SESSION_TYPES: SessionType[] = ["PRP", "GFC", "Microneedling", "Low-level laser"];

/** Saves one of the doctor's clinical lists. Each list is parsed and checked line by line. */
export async function saveTemplateList(fd: FormData) {
  const user = await authorize(CAN.templates);
  const list = str(fd, "list");
  const raw = String(fd.get("value") ?? "");
  let patch: Partial<Templates> = {};
  switch (list) {
    case "diagnoses":
    case "scalpFindings": {
      const v = [...new Set(lines(raw))].map((l) => l.slice(0, 120));
      if (!v.length) fail("Keep at least one entry in the list.");
      patch = { [list]: v };
      break;
    }
    case "labPanels": {
      const v = lines(raw).map((l) => {
        const [name, tests] = l.split(":");
        const t = (tests ?? "").split(",").map((x) => x.trim()).filter(Boolean);
        if (!name?.trim() || !t.length) fail(`Lab panel lines look like "Panel name: Test 1, Test 2". Check: ${l}`);
        return { name: name.trim().slice(0, 80), tests: t.slice(0, 20) };
      });
      patch = { labPanels: v };
      break;
    }
    case "reviewWeeks": {
      const v = [...new Set(raw.split(/[,\s]+/).filter(Boolean).map(Number))].sort((a, b) => a - b);
      if (!v.length || v.some((w) => !Number.isInteger(w) || w < 1 || w > 104)) fail("Review points are whole weeks between 1 and 104, separated by commas.");
      patch = { reviewWeeks: v };
      break;
    }
    case "products": {
      const v = lines(raw).map((l) => {
        const [name, price] = l.split("|").map((x) => x.trim());
        const n = Number(price);
        if (!name || !Number.isInteger(n) || n <= 0) fail(`Product lines look like "Name | price in rupees". Check: ${l}`);
        return { name: name.slice(0, 80), price: n };
      });
      patch = { products: v };
      break;
    }
    case "packages": {
      const v = lines(raw).map((l) => {
        const [name, type, sessions, price, interval] = l.split("|").map((x) => x.trim());
        const sn = Number(sessions);
        const pr = Number(price);
        const iv = Number(interval);
        if (!name || !SESSION_TYPES.includes(type as SessionType) || !Number.isInteger(sn) || sn < 1 || sn > 24 || !Number.isInteger(pr) || pr <= 0 || !Number.isInteger(iv) || iv < 1 || iv > 120)
          fail(`Package lines look like "Name | PRP | 6 | 24000 | 28" (type, sessions, price, days apart). Check: ${l}`);
        return { name: name.slice(0, 80), sessionType: type as SessionType, sessions: sn, price: pr, intervalDays: iv };
      });
      patch = { packages: v };
      break;
    }
    default:
      fail("Unknown list.");
  }
  await tx((s) => {
    s.templates = { ...s.templates, ...patch };
    audit(s, { by: user.name, action: "Template updated", detail: list });
  });
  revalidatePath(BACK);
  await flash("Saved. New entries are available at once.");
  redirect(`${BACK}#${list}`);
}

export async function saveExpectNote(fd: FormData) {
  const user = await authorize(CAN.templates);
  const index = Number(str(fd, "index"));
  const title = str(fd, "title");
  const body = str(fd, "body");
  const remove = str(fd, "op") === "remove";
  if (!remove && (title.length < 3 || body.length < 10)) fail("A note needs a title and a few sentences.");
  await tx((s) => {
    const notes = [...s.templates.expectNotes];
    if (remove) notes.splice(index, 1);
    else if (index >= 0 && index < notes.length) notes[index] = { title: title.slice(0, 80), body: body.slice(0, 800) };
    else notes.push({ title: title.slice(0, 80), body: body.slice(0, 800) });
    s.templates.expectNotes = notes;
    audit(s, { by: user.name, action: "What-to-expect note updated", detail: remove ? "Removed a note" : title });
  });
  revalidatePath(BACK);
  await flash(remove ? "Note removed from the patient app." : "Note saved. Patients see it in the app.");
  redirect(`${BACK}#expect`);
}

export async function saveRegimenTemplate(fd: FormData) {
  const user = await authorize(CAN.templates);
  const planId = Number(str(fd, "planId"));
  const name = str(fd, "name");
  const plan = (await db()).plans.find((p) => p.id === planId);
  if (!plan) fail("Plan not found.");
  if (name.length < 3) redirect(failPath(`/patients/${plan.patientId}/plan`, "Give the template a name."));
  await tx((s) => {
    s.templates.regimens = [...s.templates.regimens.filter((r) => r.name !== name), { name: name.slice(0, 80), items: plan.items }];
    audit(s, { by: user.name, action: "Regimen template saved", detail: name });
  });
  revalidatePath(BACK);
  await flash(`Saved as the template "${name}".`);
  redirect(`/patients/${plan.patientId}/plan`);
}

export async function removeRegimenTemplate(fd: FormData) {
  const user = await authorize(CAN.templates);
  const name = str(fd, "name");
  await tx((s) => {
    s.templates.regimens = s.templates.regimens.filter((r) => r.name !== name);
    audit(s, { by: user.name, action: "Regimen template removed", detail: name });
  });
  revalidatePath(BACK);
  await flash("Template removed. Existing plans are not changed.");
  redirect(`${BACK}#regimens`);
}
