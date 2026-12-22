"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, formatPercent } from "./utils";

const buttonVariants = cva(
  "bw-pressable inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-xs font-medium cursor-pointer disabled:pointer-events-none disabled:opacity-50 select-none",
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

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
  title?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = "xs",
  className,
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: "xs" | "sm";
  className?: string;
}) {
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const count = Math.max(1, options.length);

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-grid items-center rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5 select-none",
        className
      )}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0.5 left-0.5 rounded-[5px] bg-[var(--bw-accent)] shadow-xs"
        style={{
          width: `calc((100% - 4px) / ${count})`,
          transform: `translateX(${activeIdx * 100}%)`,
          transition: "transform 170ms var(--bw-motion-ease)",
        }}
      />
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => !opt.disabled && onChange(opt.value)}
            className={cn(
              "relative z-10 inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-[5px] font-medium transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
              size === "xs" ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs",
              active ? "text-[var(--bw-accent-ink)]" : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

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
        "bw-card-elevated rounded-xl border border-[var(--bw-border)] bg-[var(--bw-surface)] text-[var(--bw-ink)]",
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
