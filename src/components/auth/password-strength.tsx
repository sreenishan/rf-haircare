"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { PasswordInput } from "./password-input";

type Level = 0 | 1 | 2 | 3;

function score(pw: string): Level {
  if (pw.length < 6) return 0;
  let s = 0;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(3, Math.max(1, s)) as Level;
}

const LABELS: Record<Level, { label: string; tw: string }> = {
  0: { label: "Too short", tw: "text-critical" },
  1: { label: "Weak",      tw: "text-critical" },
  2: { label: "Fair",      tw: "text-warn"     },
  3: { label: "Strong",    tw: "text-ok"       },
};

const BAR_ON: Record<Level, string> = {
  0: "bg-critical",
  1: "bg-critical",
  2: "bg-warn",
  3: "bg-ok",
};

/** Password input with a 3-segment strength bar underneath. */
export function PasswordStrengthInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [pw, setPw] = useState("");
  const level = pw.length > 0 ? score(pw) : null;
  return (
    <div>
      <PasswordInput
        {...props}
        value={pw}
        onChange={(e) => {
          setPw(e.target.value);
          props.onChange?.(e);
        }}
      />
      {level !== null && (
        <div className="mt-[8px]" aria-live="polite">
          <div className="flex h-[5px] gap-[4px]">
            {([1, 2, 3] as const).map((i) => (
              <div
                key={i}
                className={`h-full flex-1 rounded-full transition-colors duration-150 ${
                  i <= level ? BAR_ON[level] : "shadow-[var(--shadow-inset-sm)]"
                }`}
              />
            ))}
          </div>
          <p className={`mt-[5px] text-[12.5px] font-medium ${LABELS[level].tw}`}>
            {LABELS[level].label}
          </p>
        </div>
      )}
    </div>
  );
}

/** Confirm-password field that validates against a sibling input live. */
export function ConfirmPasswordInput({
  watchName,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { watchName: string }) {
  const [confirm, setConfirm] = useState("");
  const [original, setOriginal] = useState("");

  const mismatch = confirm.length > 0 && confirm !== original;
  const match    = confirm.length > 0 && confirm === original;

  return (
    <div>
      <div className="relative">
        {/* hidden input that tracks the original password value */}
        <input
          type="hidden"
          aria-hidden
          className="sr-only"
          tabIndex={-1}
          onInput={(e) => setOriginal((e.target as HTMLInputElement).value)}
          ref={(el) => {
            if (!el) return;
            const form = el.closest("form");
            if (!form) return;
            const pw = form.querySelector<HTMLInputElement>(`[name="${watchName}"]`);
            if (!pw) return;
            const handler = () => setOriginal(pw.value);
            pw.addEventListener("input", handler);
          }}
        />
        <PasswordInput
          {...props}
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            const form = (e.target as HTMLInputElement).closest("form");
            const pw = form?.querySelector<HTMLInputElement>(`[name="${watchName}"]`);
            setOriginal(pw?.value ?? "");
          }}
        />
        {match && (
          <CheckCircle2
            className="pointer-events-none absolute right-[48px] top-1/2 size-[17px] -translate-y-1/2 text-ok"
            aria-hidden
          />
        )}
        {mismatch && (
          <XCircle
            className="pointer-events-none absolute right-[48px] top-1/2 size-[17px] -translate-y-1/2 text-critical"
            aria-hidden
          />
        )}
      </div>
      {mismatch && (
        <p className="mt-[5px] text-[12.5px] font-medium text-critical" role="alert">
          Passwords don&rsquo;t match.
        </p>
      )}
    </div>
  );
}
