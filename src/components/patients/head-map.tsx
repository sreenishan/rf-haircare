import type { Patient } from "@/lib/types";

const AREA: Record<Patient["pattern"], [cx: number, cy: number, rx: number, ry: number]> = {
  male: [50, 62, 24, 21],
  female: [50, 46, 7, 32],
  patchy: [64, 46, 13, 13],
};

/** A drawing of the head from above, where a photo is still missing. It shows the kind of hair loss, not this person's. */
export function HeadMap({ pattern, className }: { pattern: Patient["pattern"]; className?: string }) {
  const [cx, cy, rx, ry] = AREA[pattern];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <radialGradient id={`head-${pattern}`}>
          <stop offset="0" stopColor="#eac3a0" />
          <stop offset="0.55" stopColor="#dcae88" stopOpacity="0.8" />
          <stop offset="1" stopColor="#dcae88" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g fill="#dcae88">
        <path d="M46 8 50 2l4 6z" />
        <ellipse cx="13" cy="50" rx="6" ry="11" />
        <ellipse cx="87" cy="50" rx="6" ry="11" />
      </g>
      <ellipse cx="50" cy="51" rx="37" ry="44" fill="#3a2a22" />
      <g fill="none" stroke="#5b4436" strokeWidth="1.6" strokeLinecap="round">
        {[-30, -22, -14, -6, 6, 14, 22, 30].map((x) => (
          <path key={x} d={`M${50 + x * 0.25} 14Q${50 + x * 1.25} 45 ${50 + x * 0.75} 88`} />
        ))}
      </g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#head-${pattern})`} />
    </svg>
  );
}
