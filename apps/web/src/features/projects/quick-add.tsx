import { Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface QuickAddProps {
  /** What is being added, e.g. "room": labels the button and the input. */
  noun: string;
  onAdd: (name: string) => Promise<unknown>;
}

/** "+ New room": a one-field inline form for adding a missing option without leaving the form. */
export function QuickAdd({ noun, onAdd }: QuickAddProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const id = useId();

  if (!open) {
    return (
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto self-start p-0"
        onClick={() => setOpen(true)}
      >
        <Plus aria-hidden />
        New {noun}
      </Button>
    );
  }

  const add = async () => {
    if (!name.trim()) {
      setError(`Enter a name for the ${noun}`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await onAdd(name.trim());
      setName('');
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Couldn’t add the ${noun}`);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <Input
          aria-label={`New ${noun} name`}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={error ? true : undefined}
          value={name}
          autoFocus
          placeholder={`New ${noun} name`}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            // Enter adds the option instead of submitting the whole form.
            if (event.key === 'Enter') {
              event.preventDefault();
              void add();
            }
            if (event.key === 'Escape') setOpen(false);
          }}
        />
        <Button type="button" variant="outline" disabled={pending} onClick={() => void add()}>
          Add
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
