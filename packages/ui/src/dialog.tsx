"use client";

import * as React from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "./utils";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  showClose = true,
  ...props
}: RadixDialog.DialogContentProps & {
  title?: string;
  description?: string;
  showClose?: boolean;
}) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay
        className="bw-fade-in fixed inset-0 z-50 backdrop-blur-[1.5px]"
        style={{ backgroundColor: "var(--bw-scrim)" }}
      />
      <RadixDialog.Content
        className={cn(
          "bw-dialog-in fixed left-1/2 top-1/2 z-50 w-[min(540px,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] p-6 text-[var(--bw-ink)] shadow-2xl",
          className
        )}
        {...props}
      >
        {(title || showClose) && (
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              {title && (
                <RadixDialog.Title className="text-base font-semibold tracking-tight text-[var(--bw-ink)]">
                  {title}
                </RadixDialog.Title>
              )}
              {description && (
                <RadixDialog.Description className="mt-1 text-xs text-[var(--bw-ink-muted)]">
                  {description}
                </RadixDialog.Description>
              )}
            </div>
            {showClose && (
              <RadixDialog.Close
                aria-label="Close dialog"
                className="bw-pressable inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--bw-ink-muted)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-ink)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </RadixDialog.Close>
            )}
          </div>
        )}
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
