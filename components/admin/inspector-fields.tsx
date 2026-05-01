"use client";

import type { SectionInspectorField } from "@/lib/pages/section-registry";
import { ImageUploadField } from "./image-upload-field";

type InspectorFieldsProps = {
  disabled?: boolean;
  fields: SectionInspectorField[];
  values: Record<string, unknown>;
  onChange: (key: string, value: string | number) => void;
};

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function asNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value) || 0;
  return 0;
}

const BASE_INPUT =
  "w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff] disabled:opacity-50";

const COMPACT_INPUT =
  "rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1 text-xs text-white outline-none focus:border-[#68a1ff] disabled:opacity-50";

export function InspectorFields({
  disabled = false,
  fields,
  values,
  onChange,
}: InspectorFieldsProps) {
  return (
    <div className="space-y-3">
      {fields.map((field) => {
        // ── Section divider ────────────────────────────────────────────────
        if (field.type === "divider") {
          return (
            <div key={field.key} className="pb-0.5 pt-3 first:pt-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                {field.label}
              </p>
              <div className="mt-1.5 border-t border-white/8" />
            </div>
          );
        }

        // ── Image upload ───────────────────────────────────────────────────
        if (field.type === "imageUpload") {
          return (
            <div key={field.key} className="block">
              <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">
                {field.label}
              </span>
              <ImageUploadField
                value={asString(values[field.key])}
                disabled={disabled}
                onChange={(url) => onChange(field.key, url)}
              />
            </div>
          );
        }

        // ── Color picker ───────────────────────────────────────────────────
        if (field.type === "color") {
          const val = asString(values[field.key]) || "#000000";
          return (
            <label key={field.key} className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">{field.label}</span>
              <div className="flex items-center gap-2">
                <input
                  className="h-6 w-6 cursor-pointer rounded border border-white/10 disabled:opacity-50"
                  disabled={disabled}
                  type="color"
                  value={val}
                  onChange={(e) => onChange(field.key, e.target.value)}
                />
                <input
                  className={`w-24 ${COMPACT_INPUT}`}
                  disabled={disabled}
                  value={val}
                  onChange={(e) => onChange(field.key, e.target.value)}
                />
              </div>
            </label>
          );
        }

        // ── Number input ───────────────────────────────────────────────────
        if (field.type === "number") {
          return (
            <label key={field.key} className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">{field.label}</span>
              <input
                className={`w-20 ${COMPACT_INPUT}`}
                disabled={disabled}
                min={field.min ?? 0}
                max={field.max}
                step={field.step ?? 1}
                type="number"
                value={asNumber(values[field.key])}
                onChange={(e) => onChange(field.key, Number(e.target.value))}
              />
            </label>
          );
        }

        // ── Text / textarea / url / select ─────────────────────────────────
        return (
          <label key={field.key} className="block">
            <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">
              {field.label}
            </span>

            {field.type === "textarea" ? (
              <textarea
                className={`min-h-28 ${BASE_INPUT}`}
                disabled={disabled}
                placeholder={field.placeholder}
                value={asString(values[field.key])}
                onChange={(e) => onChange(field.key, e.target.value)}
              />
            ) : field.type === "select" ? (
              <select
                className={BASE_INPUT}
                disabled={disabled}
                value={asString(values[field.key])}
                onChange={(e) => onChange(field.key, e.target.value)}
              >
                {(field.options ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className={BASE_INPUT}
                disabled={disabled}
                placeholder={field.placeholder}
                type={field.type === "url" ? "url" : "text"}
                value={asString(values[field.key])}
                onChange={(e) => onChange(field.key, e.target.value)}
              />
            )}
          </label>
        );
      })}
    </div>
  );
}
