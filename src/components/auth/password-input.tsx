"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authControl } from "./styles";

/** Password field with a show/hide button. */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? "text" : "password"} className={`${authControl} pl-[15px] pr-[48px]`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute right-[6px] top-1/2 flex size-[38px] -translate-y-1/2 items-center justify-center rounded-[8px] text-ink-3 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        {show ? <EyeOff className="size-[17px]" /> : <Eye className="size-[17px]" />}
      </button>
    </div>
  );
}
