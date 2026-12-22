"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, formatPercent } from "./utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)] hover:bg-[var(--bw-accent-hover)] border border-transparent",
        outline:
          "bg-[var(--bw-surface)] text-[var(--bw-ink)] border border-[var(--bw-border)] hover:border-[var(--bw-border-strong)] hover:bg-[var(--bw-surface-muted)]",
        ghost:
          "bg-transparent text-[var(--bw-ink)] hover:bg-[var(--bw-surface-muted)] border border-transparent",
        subtle:
          "bg-[var(--bw-surface-muted)] text-[var(--bw-ink)] hover:bg-[var(--bw-border)] border border-transparent",
        danger:
          "bg-[#990f3d] text-white hover:bg-[#7d0c32] border border-transparent",
      },
      size: {
        xs: "h-7 px-2 text-[11px]",
        sm: "h-8 px-2.5 text-xs",
        md: "h-9 px-3.5 text-sm",
        icon: "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "sm",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";

export function Badge({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--bw-ink-muted)] whitespace-nowrap",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function DeltaBadge({
  percent,
  className,
}: {
  percent: number | null | undefined;
  className?: string;
}) {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium bw-num whitespace-nowrap",
          "text-[var(--bw-ink-muted)] bg-[var(--bw-surface-muted)]",
          className
        )}
      >
        —
      </span>
    );
  }
  const direction = percent > 0 ? "up" : percent < 0 ? "down" : "flat";
  const arrow = direction === "up" ? "▲" : direction === "down" ? "▼" : "•";
  const style: React.CSSProperties =
    direction === "up"
      ? { color: "var(--bw-delta-up)", backgroundColor: "var(--bw-delta-up-bg)" }
      : direction === "down"
      ? { color: "var(--bw-delta-down)", backgroundColor: "var(--bw-delta-down-bg)" }
      : { color: "var(--bw-delta-flat)", backgroundColor: "var(--bw-delta-flat-bg)" };

  return (
    <span
      style={style}
      className={cn(
        "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold bw-num whitespace-nowrap",
        className
      )}
    >
      <span aria-hidden="true" className="text-[9px] leading-none">
        {arrow}
      </span>
      {formatPercent(percent)}
    </span>
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--bw-border)] bg-[var(--bw-surface)] text-[var(--bw-ink)]",
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-9 w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-3 text-sm text-[var(--bw-ink)] placeholder:text-[var(--bw-ink-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bw-accent)] disabled:opacity-50",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export function Separator({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-[var(--bw-border)]", className)} />;
}
