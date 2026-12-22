"use client";

import * as React from "react";
import { Dialog, DialogContent } from "@benchmarkwatcher/ui";

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; desc: string }>;
}> = [
  {
    title: "Global navigation",
    items: [
      { keys: ["⌘K", "/"], desc: "Open workspace command search" },
      { keys: ["?"], desc: "Show keyboard shortcuts" },
      { keys: ["Shift", "T"], desc: "Toggle light / dark appearance" },
      { keys: ["Esc"], desc: "Close open drawer, dialog, or menu" },
    ],
  },
  {
    title: "Benchmarks table & drawer",
    items: [
      { keys: ["Shift", "Click"], desc: "Add secondary / multi-column sort rule" },
      { keys: ["J", "K"], desc: "Step down / up rows in benchmark table" },
      { keys: ["Enter"], desc: "Open highlighted benchmark in quick-detail drawer" },
      { keys: ["←", "→"], desc: "Resize detail drawer or column edge when focused" },
    ],
  },
  {
    title: "Commodity detail & charts",
    items: [
      { keys: ["S"], desc: "Open Chart Settings modal on commodity page" },
      { keys: ["←", "→"], desc: "Step through observations when chart is focused" },
      { keys: ["Home", "End"], desc: "Jump to first or latest observation" },
    ],
  },
];

export function KeyboardShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="keyboard-shortcuts-modal"
        title="Keyboard shortcuts"
        description="Quick workstation controls across navigation, tables, drawers, and interactive charts."
        className="w-[min(560px,calc(100vw-2rem))]"
      >
        <div className="space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="space-y-2">
              <h3 className="bw-section-hd">{group.title}</h3>
              <div className="divide-y divide-[var(--bw-border)] rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)]">
                {group.items.map((item) => (
                  <div key={item.desc} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <span className="text-[var(--bw-ink)]">{item.desc}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="rounded border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--bw-ink)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
