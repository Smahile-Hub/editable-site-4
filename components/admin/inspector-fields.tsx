"use client";

import type { SectionInspectorField } from "@/lib/pages/section-registry";

type InspectorFieldsProps = {
  disabled?: boolean;
  fields: SectionInspectorField[];
  values: Record<string, unknown>;
  onChange: (key: string, value: string) => void;
};

function renderString(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function InspectorFields({
  disabled = false,
  fields,
  values,
  onChange,
}: InspectorFieldsProps) {
  return (
    <div className="space-y-4">
      {fields.map((field) => (
        <label key={field.key} className="block">
          <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">
            {field.label}
          </span>

          {field.type === "textarea" ? (
            <textarea
              className="min-h-28 w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff] disabled:opacity-50"
              disabled={disabled}
              onChange={(event) => onChange(field.key, event.target.value)}
              placeholder={field.placeholder}
              value={renderString(values[field.key])}
            />
          ) : field.type === "select" ? (
            <select
              className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff] disabled:opacity-50"
              disabled={disabled}
              onChange={(event) => onChange(field.key, event.target.value)}
              value={renderString(values[field.key])}
            >
              {(field.options ?? []).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff] disabled:opacity-50"
              disabled={disabled}
              onChange={(event) => onChange(field.key, event.target.value)}
              placeholder={field.placeholder}
              type={field.type === "url" ? "url" : "text"}
              value={renderString(values[field.key])}
            />
          )}
        </label>
      ))}
    </div>
  );
}
