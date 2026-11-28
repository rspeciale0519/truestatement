"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import { useId } from "react";
import { cn } from "./cn";
import { controlClass } from "./Field";
import { PERSON_ROLES, type Person, type PersonRole } from "./types";

/** Everyone present or involved, each with a role. Add, rename, re-role, remove. */
export function PeopleWithRoles({ people, onChange, className }: {
  people: Person[]; onChange: (p: Person[]) => void; className?: string;
}) {
  const base = useId();
  const update = (i: number, patch: Partial<Person>) =>
    onChange(people.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-sm font-semibold text-ink">People involved</legend>
      {people.length > 0 && (
        <ul className="flex flex-col gap-2">
          {people.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2">
              <input
                aria-label={`Person ${i + 1} name`}
                value={p.name}
                placeholder="Name"
                onChange={(e) => update(i, { name: e.target.value })}
                className={cn(controlClass, "min-w-0 flex-1")}
                id={`${base}-n${i}`}
              />
              <div className="relative w-[132px] shrink-0">
                <select
                  aria-label={`Role of ${p.name || `person ${i + 1}`}`}
                  value={p.role}
                  onChange={(e) => update(i, { role: e.target.value as PersonRole })}
                  className={cn(controlClass, "appearance-none pr-8 font-medium")}
                >
                  {PERSON_ROLES.map((r) => <option key={r}>{r}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-2" />
              </div>
              <button
                type="button"
                aria-label={`Remove ${p.name || `person ${i + 1}`}`}
                onClick={() => onChange(people.filter((_, j) => j !== i))}
                className="grid h-touch w-touch shrink-0 place-items-center rounded-control text-ink-2 hover:bg-sunk hover:text-ink"
              >
                <X size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => onChange([...people, { id: `${Date.now()}`, name: "", role: "Other" }])}
        className="inline-flex min-h-touch items-center gap-2 self-start rounded-control px-1 text-base font-semibold text-ink hover:underline hover:underline-offset-4"
      >
        <Plus size={18} aria-hidden /> Add person
      </button>
    </fieldset>
  );
}
