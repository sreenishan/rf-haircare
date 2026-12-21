import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * One button system for the whole product. Moderate radius, never a pill;
 * icon + label wherever the icon adds recognition.
 */
const button = cva(
  "inline-flex select-none items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Raised; they press in while held.
        primary:
          "bg-accent text-white shadow-[var(--shadow-accent)] hover:bg-accent-hover active:shadow-[inset_2px_2px_6px_rgb(0_0_0/0.28)]",
        secondary:
          "bg-surface text-ink shadow-[var(--shadow-raised-sm)] hover:text-accent active:shadow-[var(--shadow-inset-sm)]",
        outline: "bg-surface text-accent shadow-[var(--shadow-raised-sm)] hover:text-accent-hover active:shadow-[var(--shadow-inset-sm)]",
        ghost: "text-ink-2 hover:text-ink hover:shadow-[var(--shadow-inset-sm)]",
        danger:
          "bg-critical text-white shadow-[var(--shadow-danger)] hover:bg-[#9a1d1d] active:shadow-[inset_2px_2px_6px_rgb(0_0_0/0.28)]",
      },
      size: {
        // Explicit px: the root font is 13px, so rem-based h-8 would be 26px.
        sm: "h-[30px] px-[12px] text-[12.5px]",
        md: "h-[36px] px-[14px] text-[13px]",
        lg: "h-[40px] px-[16px] text-[13.5px]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof button> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(button({ variant, size }), className)} {...props} />
  )
);
Button.displayName = "Button";

export { button as buttonVariants };
