import type { PhotoView } from "@/lib/types";

/**
 * The on-screen outline for each standard view, drawn in the same 800×600
 * frame as the saved photo, so lining the head up with it gives the same
 * framing and distance every time.
 */
export function ViewOutline({ view, className }: { view: PhotoView; className?: string }) {
  const stroke = { stroke: "#ffffff", strokeWidth: 3, fill: "none", strokeDasharray: "10 8", vectorEffect: "non-scaling-stroke" as const };
  const guide = { stroke: "#5eead4", strokeWidth: 2, fill: "none", vectorEffect: "non-scaling-stroke" as const };
  let shape: React.ReactNode;
  switch (view) {
    case "hairline":
      shape = (
        <>
          <ellipse cx="400" cy="390" rx="210" ry="270" {...stroke} />
          <line x1="250" y1="395" x2="550" y2="395" {...guide} />
          <text x="560" y="400" fill="#5eead4" fontSize="16">eyebrows</text>
        </>
      );
      break;
    case "crown":
    case "vertex":
      shape = (
        <>
          <ellipse cx="400" cy="300" rx="256" ry="233" {...stroke} />
          <circle cx="400" cy={view === "crown" ? 330 : 290} r="40" {...guide} />
        </>
      );
      break;
    case "part_line":
      shape = (
        <>
          <ellipse cx="400" cy="300" rx="256" ry="233" {...stroke} />
          <line x1="400" y1="80" x2="400" y2="520" {...guide} />
        </>
      );
      break;
    case "left_temple":
    case "right_temple":
      shape = (
        <g transform={view === "right_temple" ? "translate(800 0) scale(-1 1)" : undefined}>
          <ellipse cx="400" cy="340" rx="240" ry="260" {...stroke} />
          <ellipse cx="440" cy="420" rx="34" ry="56" {...guide} />
        </g>
      );
      break;
    case "donor":
      shape = <ellipse cx="400" cy="300" rx="230" ry="270" {...stroke} />;
      break;
    default:
      shape = <circle cx="400" cy="300" r="250" {...stroke} />;
  }
  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      {/* Distance guide: the corner marks frame the shot at about 30 cm. */}
      <g stroke="#ffffff" strokeWidth="4" fill="none" opacity="0.9">
        <path d="M40 90V40H90M710 40H760V90M760 510V560H710M90 560H40V510" vectorEffect="non-scaling-stroke" />
      </g>
      {shape}
    </svg>
  );
}
