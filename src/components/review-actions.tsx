import Link from "next/link";
import { bookReview, closeReview, rescheduleReview } from "@/app/actions/reviews";
import { Input, Select, Textarea } from "@/components/ui/field";
import { isOverdue, needsRebooking } from "@/lib/hair";
import { isoDay } from "@/lib/utils";
import type { Review, Role } from "@/lib/types";
import { popPanel } from "@/components/ui/popover";

const pop = popPanel;
const primary = "h-[32px] w-full rounded-[8px] bg-accent text-[13px] font-medium text-white hover:bg-accent-hover";
const summary = "flex h-[30px] cursor-pointer list-none items-center rounded-[10px] px-[12px] text-[12.5px] bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink active:shadow-[var(--shadow-inset-sm)]";

/** Close, move or rebook a review. Expands in place. */
export function ReviewActions({ review, back, role }: { review: Review; back: string; role: Role }) {
  const overdue = isOverdue(review);
  return (
    <div className="flex flex-wrap justify-end gap-[6px]">
      {review.status === "scheduled" && review.mode === "online" && role === "doctor" && (
        <Link href={`/reviews/${review.id}/room`} className="flex h-[30px] items-center rounded-[8px] bg-accent px-[12px] text-[12.5px] font-medium text-white hover:bg-accent-hover">
          Start online review
        </Link>
      )}
      {review.status === "scheduled" && review.mode === "in_clinic" && role === "doctor" && (
        <details className="relative">
          <summary className={"flex h-[30px] cursor-pointer list-none items-center rounded-[8px] bg-accent px-[12px] text-[12.5px] font-medium text-white hover:bg-accent-hover"}>Close as attended</summary>
          <form action={closeReview} className={pop}>
            <input type="hidden" name="reviewId" value={review.id} />
            <input type="hidden" name="back" value={back} />
            <input type="hidden" name="status" value="attended" />
            <Textarea name="outcome" required minLength={5} placeholder="Outcome: progress seen, plan continued or changed" aria-label="Outcome" />
            <button type="submit" className={primary}>Save outcome</button>
          </form>
        </details>
      )}
      {review.status === "scheduled" && (
        <details className="relative">
          <summary className={summary}>Move</summary>
          <form action={rescheduleReview} className={pop}>
            <input type="hidden" name="reviewId" value={review.id} />
            <input type="hidden" name="back" value={back} />
            <Input type="date" name="date" required defaultValue={review.dueDate} aria-label="Date" />
            <Input type="time" name="slot" required defaultValue={review.slot ?? "11:00"} aria-label="Time" />
            <Select name="mode" defaultValue={review.mode} aria-label="Mode">
              <option value="in_clinic">In clinic</option>
              <option value="online">Online</option>
            </Select>
            <button type="submit" className={primary}>Save</button>
          </form>
        </details>
      )}
      {needsRebooking(review) && (
        <details className="relative">
          <summary className="flex h-[30px] cursor-pointer list-none items-center rounded-[8px] bg-accent px-[12px] text-[12.5px] font-medium text-white hover:bg-accent-hover">Rebook</summary>
          <form action={bookReview} className={pop}>
            <input type="hidden" name="patientId" value={review.patientId} />
            <input type="hidden" name="back" value={back} />
            <input type="hidden" name="label" value={`${review.label.replace(/ \(rebooked\)$/, "")} (rebooked)`} />
            <input type="hidden" name="rebookOf" value={review.id} />
            <Input type="date" name="date" required min={isoDay()} defaultValue={isoDay()} aria-label="Date" />
            <Input type="time" name="slot" required defaultValue="11:00" aria-label="Time" />
            <Select name="mode" defaultValue="in_clinic" aria-label="Mode">
              <option value="in_clinic">In clinic</option>
              <option value="online">Online (if travel is hard)</option>
            </Select>
            <button type="submit" className={primary}>Book</button>
          </form>
        </details>
      )}
      {review.status === "scheduled" && overdue && (
        <form action={closeReview}>
          <input type="hidden" name="reviewId" value={review.id} />
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="status" value="missed" />
          <button type="submit" className="h-[30px] rounded-[8px] px-[10px] text-[12.5px] text-critical hover:bg-critical-soft">Mark missed</button>
        </form>
      )}
    </div>
  );
}
