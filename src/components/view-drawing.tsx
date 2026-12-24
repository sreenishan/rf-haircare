import type { PhotoView } from "@/lib/types";

const SHAPE: Partial<Record<PhotoView, React.ReactNode>> = {
  hairline: <path d="M20 86c0-20 12-29 30-29s30 9 30 29M29 52c-4-26 7-40 21-40s25 14 21 40M30 39c10-9 30-9 40 0" />,
  crown: <><circle cx="50" cy="50" r="37" /><path d="M50 50c4-6 12-2 10 5s-14 8-18 0 2-18 12-18 20 8 18 20" /></>,
  vertex: <><ellipse cx="50" cy="51" rx="33" ry="38" /><path d="M46 13l4-7 4 7M17 45c-6 0-6 13 0 13M83 45c6 0 6 13 0 13" /></>,
  part_line: <><ellipse cx="50" cy="51" rx="33" ry="38" /><path d="M46 13l4-7 4 7M50 20v56M43 30c-8 4-13 12-15 22M57 30c8 4 13 12 15 22" /></>,
};

/** A small line drawing of how the head should look in each home photo. */
export function ViewDrawing({ view, className }: { view: PhotoView; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {SHAPE[view]}
    </svg>
  );
}
