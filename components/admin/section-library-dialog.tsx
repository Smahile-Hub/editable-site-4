"use client";

import { SECTION_LIBRARY } from "@/lib/pages/section-registry";
import type { SectionTypeId } from "@/lib/pages/types";

type InsertPositionMode = "above" | "below" | "end";

type SectionLibraryDialogProps = {
  canInsertAroundSelection: boolean;
  isOpen: boolean;
  onClose: () => void;
  onInsert: (type: SectionTypeId, position: InsertPositionMode) => void;
  position: InsertPositionMode;
  setPosition: (position: InsertPositionMode) => void;
};

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function SectionLibraryDialog({
  canInsertAroundSelection,
  isOpen,
  onClose,
  onInsert,
  position,
  setPosition,
}: SectionLibraryDialogProps) {
  if (!isOpen) {
    return null;
  }

  const categories = Array.from(
    SECTION_LIBRARY.reduce((map, definition) => {
      const entries = map.get(definition.category) ?? [];
      entries.push(definition);
      map.set(definition.category, entries);
      return map;
    }, new Map<string, typeof SECTION_LIBRARY>()),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#1a1c20] text-white shadow-[0_28px_100px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              Insert section
            </p>
            <p className="mt-2 text-xl font-semibold tracking-tight">
              Choose a building block for this page.
            </p>
          </div>
          <button
            className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-white/20 hover:bg-white/6 hover:text-white"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>

        <div className="border-b border-white/8 px-6 py-4">
          <div className="inline-flex flex-wrap gap-2 rounded-2xl border border-white/8 bg-white/4 p-1">
            {[
              {
                id: "above",
                label: "Above selected",
                disabled: !canInsertAroundSelection,
              },
              {
                id: "below",
                label: "Below selected",
                disabled: !canInsertAroundSelection,
              },
              {
                id: "end",
                label: "End of page",
                disabled: false,
              },
            ].map((entry) => (
              <button
                key={entry.id}
                className={cn(
                  "rounded-xl px-4 py-2 text-sm transition",
                  position === entry.id
                    ? "bg-[#1682ff] text-white"
                    : "text-slate-300 hover:bg-white/8 hover:text-white",
                  entry.disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
                )}
                disabled={entry.disabled}
                onClick={() => setPosition(entry.id as InsertPositionMode)}
                type="button"
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <div className="space-y-7">
            {categories.map(([category, definitions]) => (
              <section key={category}>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                  {category}
                </p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {definitions.map((definition) => (
                    <button
                      key={definition.id}
                      className="rounded-[22px] border border-white/10 bg-white/4 p-5 text-left transition hover:border-white/20 hover:bg-white/6"
                      onClick={() => onInsert(definition.id, position)}
                      type="button"
                    >
                      <p className="text-lg font-semibold tracking-tight text-white">
                        {definition.label}
                      </p>
                      <p className="mt-3 text-sm leading-7 text-slate-300">
                        {definition.getLayerTitle(definition.defaultProps)}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
