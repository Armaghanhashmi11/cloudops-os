import { AlertIcon } from "@/components/icons";

export function SafetyNotes({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;

  return (
    <div className="rounded-md border border-transparent bg-amber-soft p-4">
      <p className="mb-2 text-sm font-semibold text-amber">Safety Notes</p>
      <ul className="space-y-1.5">
        {notes.map((note) => (
          <li key={note} className="flex gap-2 text-sm text-amber">
            <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{note}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
