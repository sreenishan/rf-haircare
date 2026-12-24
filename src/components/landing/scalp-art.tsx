const CX = 200;
const CY = 192;

/** Fixed pseudo-random value in 0..1, so both pictures share the same strands. */
function rand(n: number) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}

const STRANDS = Array.from({ length: 560 }, (_, i) => {
  const r = Math.sqrt(rand(i));
  const a = rand(i + 1000) * Math.PI * 2;
  const point = (radius: number, angle: number) =>
    `${Math.round(CX + Math.cos(angle) * radius * 122)} ${Math.round(CY + Math.sin(angle) * radius * 142)}`;
  const len = 0.16 + rand(i + 2000) * 0.1;
  return {
    r,
    keep: rand(i + 3000),
    tone: i % 3,
    d: `M${point(r, a)}Q${point(r + len * 0.6, a + 0.12)} ${point(Math.min(r + len, 1.04), a + 0.34)}`,
  };
});

const TONES = ["#2b1d17", "#3d2a20", "#55392a"];

/** Illustrated top-of-head view: thinning at the crown, or filled in. */
export function ScalpArt({ stage }: { stage: "before" | "after" }) {
  const before = stage === "before";
  const visible = STRANDS.filter((s) => !before || s.r > 0.62 || s.keep < s.r * 0.55);
  return (
    <svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMid meet" className="h-full w-full bg-[#d3dfe3]" aria-hidden>
      <defs>
        <radialGradient id={`hair-${stage}`}>
          <stop offset={before ? "0.22" : "0"} stopColor="#3a271e" stopOpacity={before ? 0.05 : 0.72} />
          <stop offset={before ? "0.72" : "0.4"} stopColor="#3a271e" stopOpacity="0.95" />
          <stop offset="1" stopColor="#2b1d17" />
        </radialGradient>
      </defs>
      <rect width="400" height="360" fill="#d3dfe3" />
      <path d="M186 44 Q200 14 214 44Z" fill="#c99373" />
      <ellipse cx="72" cy="196" rx="14" ry="28" fill="#c99373" />
      <ellipse cx="328" cy="196" rx="14" ry="28" fill="#c99373" />
      <ellipse cx={CX} cy={CY} rx="126" ry="148" fill="#dcab8c" />
      <ellipse cx={CX} cy={CY} rx="126" ry="148" fill={`url(#hair-${stage})`} />
      {TONES.map((color, tone) => (
        <path key={color} d={visible.filter((s) => s.tone === tone).map((s) => s.d).join("")} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      ))}
    </svg>
  );
}
