/**
 * Panels that open from a <details> button (Log session, Move, Rebook...).
 * They are fixed to the bottom of the screen rather than hanging off the
 * button, so they are never cut off by a scrolling table and always fit:
 * full width on a phone, a compact card on larger screens.
 */
export const popPanel =
  "fixed inset-x-[12px] bottom-[12px] z-50 mx-auto max-w-[380px] space-y-[10px] rounded-[18px] border border-white/60 bg-surface p-[16px] text-left shadow-[var(--shadow-pop)] sm:bottom-[24px]";
