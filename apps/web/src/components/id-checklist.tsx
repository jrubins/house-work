import type { AnyFieldApi } from '@tanstack/react-form';

type Option = { id: number; name: string };

/** A checkbox per option, for a list of ids. */
export function IdChecklist({
  field,
  legend,
  options,
}: {
  field: AnyFieldApi;
  legend: string;
  options: readonly Option[];
}) {
  if (options.length === 0) return null;
  const ids = (field.state.value ?? []) as number[];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="grid max-h-48 gap-1.5 overflow-y-auto sm:grid-cols-3">
        {options.map((option) => {
          const checked = ids.includes(option.id);
          return (
            <label key={option.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={checked}
                onChange={() =>
                  field.handleChange(
                    checked ? ids.filter((id) => id !== option.id) : [...ids, option.id],
                  )
                }
              />
              {option.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
