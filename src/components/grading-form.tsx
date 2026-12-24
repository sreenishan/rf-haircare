"use client";

import { useState } from "react";
import type { GradingScale } from "@/lib/types";
import { SALT_WEIGHTS, SCALE_LABEL, SCALE_VALUES } from "@/lib/constants";
import { Label, Select, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

const REGIONS = [
  { key: "vertex", label: "Top (vertex)", weight: SALT_WEIGHTS.vertex },
  { key: "posterior", label: "Back (posterior)", weight: SALT_WEIGHTS.posterior },
  { key: "right", label: "Right side", weight: SALT_WEIGHTS.right },
  { key: "left", label: "Left side", weight: SALT_WEIGHTS.left },
] as const;

/**
 * The doctor picks the grade; nothing here suggests one. The SALT score is
 * plain arithmetic on the doctor's own estimate of loss in each region.
 */
export function GradingFields({ scales }: { scales: GradingScale[] }) {
  const [scale, setScale] = useState<GradingScale>(scales[0]);
  const [salt, setSalt] = useState({ vertex: 0, posterior: 0, right: 0, left: 0 });
  const score = Math.round(REGIONS.reduce((a, r) => a + salt[r.key] * r.weight, 0) * 10) / 10;

  return (
    <div className="space-y-[14px]">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-[12px]">
        <div>
          <Label htmlFor="scale" required>Scale</Label>
          <Select id="scale" name="scale" value={scale} onChange={(e) => setScale(e.target.value as GradingScale)}>
            {(["norwood", "ludwig", "sinclair", "salt"] as GradingScale[]).map((s) => (
              <option key={s} value={s}>
                {SCALE_LABEL[s]}{scales.includes(s) ? "" : " (not usual for this pattern)"}
              </option>
            ))}
          </Select>
        </div>
        {scale !== "salt" && (
          <div>
            <Label htmlFor="value" required>Grade</Label>
            <Select id="value" name="value" required defaultValue="">
              <option value="" disabled>Choose the grade</option>
              {SCALE_VALUES[scale].map((v) => (
                <option key={v} value={v}>{SCALE_LABEL[scale]} {v}</option>
              ))}
            </Select>
          </div>
        )}
      </div>
      {scale === "salt" && (
        <div className="rounded-[10px] border border-line p-[14px]">
          <p className="mb-[10px] text-[12.5px] text-ink-2">Percentage of hair lost in each region. SALT = sum of loss × region share of the scalp.</p>
          <div className="grid gap-[12px] sm:grid-cols-4">
            {REGIONS.map((r) => (
              <div key={r.key}>
                <Label htmlFor={`salt_${r.key}`}>{r.label} <span className="text-ink-3">({Math.round(r.weight * 100)}%)</span></Label>
                <Input
                  id={`salt_${r.key}`}
                  name={`salt_${r.key}`}
                  type="number"
                  min={0}
                  max={100}
                  value={salt[r.key]}
                  onChange={(e) => setSalt({ ...salt, [r.key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                />
              </div>
            ))}
          </div>
          <div className="mt-[12px] flex items-center justify-between border-t border-line pt-[10px]">
            <span className="text-[13px] text-ink-2">SALT score</span>
            <span className={cn("text-[20px] font-semibold tnum", score >= 50 ? "text-critical" : "text-ink")}>{score}</span>
          </div>
          <input type="hidden" name="value" value={String(score)} />
        </div>
      )}
    </div>
  );
}
