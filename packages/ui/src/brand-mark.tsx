import * as React from "react";

export interface BrandMarkProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * BenchmarkWatcher mark: a steady reference stem paired with three observation
 * points. Rendered as crisp inline SVG so it scales cleanly across all six
 * themes with zero external image requests or empty src attributes.
 */
export function BrandMark({ size = 24, className, ...props }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="6"
        fill="var(--bw-accent)"
      />
      <rect
        x="7.5"
        y="6.5"
        width="3.2"
        height="15"
        rx="1.6"
        fill="var(--bw-accent-ink)"
      />
      <circle cx="17.2" cy="9.2" r="2.3" fill="var(--bw-accent-ink)" />
      <circle cx="19.6" cy="14" r="2.3" fill="var(--bw-accent-ink)" opacity="0.92" />
      <circle cx="17.2" cy="18.8" r="2.3" fill="var(--bw-accent-ink)" />
    </svg>
  );
}
