import type { AnyFieldApi } from '@tanstack/react-form';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from 'cn';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { asText, fieldError } from '@/lib/form';

interface FormFieldProps {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string;
  className?: string;
  /** Receives the attributes that tie the control to its label, hint and error. */
  children: (control: {
    id: string;
    'aria-invalid': true | undefined;
    'aria-describedby': string | undefined;
  }) => ReactNode;
}

/** A label, a control, and its hint or validation message, wired up for screen readers. */
export function FormField({ id, label, error, hint, className, children }: FormFieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A form-level error, such as the API refusing a duplicate name. */
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-destructive bg-destructive/10 rounded-md px-3 py-2 text-sm">
      {error instanceof Error ? error.message : 'Something went wrong. Try again.'}
    </p>
  );
}

type InputProps = Omit<ComponentProps<'input'>, 'id' | 'value' | 'onChange' | 'onBlur'>;

interface BoundFieldProps {
  field: AnyFieldApi;
  id: string;
  label: string;
  hint?: string;
  className?: string;
}

/** A text input bound to a TanStack Form field. */
export function TextField({
  field,
  id,
  label,
  hint,
  className,
  ...props
}: BoundFieldProps & InputProps) {
  return (
    <FormField
      id={id}
      label={label}
      hint={hint}
      className={className}
      error={fieldError(field.state.meta.errors)}
    >
      {(control) => (
        <Input
          {...props}
          {...control}
          name={String(field.name)}
          value={asText(field.state.value)}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
        />
      )}
    </FormField>
  );
}

/** A multi-line text box bound to a TanStack Form field. */
export function TextareaField({
  field,
  id,
  label,
  hint,
  className,
  rows = 3,
}: BoundFieldProps & { rows?: number }) {
  return (
    <FormField
      id={id}
      label={label}
      hint={hint}
      className={className}
      error={fieldError(field.state.meta.errors)}
    >
      {(control) => (
        <Textarea
          {...control}
          rows={rows}
          name={String(field.name)}
          value={asText(field.state.value)}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
        />
      )}
    </FormField>
  );
}

/** A select bound to a TanStack Form field; pass <option>s as children. */
export function SelectField({
  field,
  id,
  label,
  hint,
  className,
  children,
}: BoundFieldProps & { children: ReactNode }) {
  return (
    <FormField
      id={id}
      label={label}
      hint={hint}
      className={className}
      error={fieldError(field.state.meta.errors)}
    >
      {(control) => (
        <NativeSelect
          {...control}
          name={String(field.name)}
          value={asText(field.state.value)}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
        >
          {children}
        </NativeSelect>
      )}
    </FormField>
  );
}

/** A checkbox bound to a boolean TanStack Form field. */
export function CheckboxField({ field, id, label, hint, className }: BoundFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex min-h-9 items-center gap-2">
        <input
          id={id}
          type="checkbox"
          name={String(field.name)}
          checked={field.state.value === true}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.checked)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="accent-primary size-4"
        />
        <Label htmlFor={id} className="font-normal">
          {label}
        </Label>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
