/** The first validation message of a TanStack Form field, if any. */
export function fieldError(errors: readonly unknown[]): string | undefined {
  const first = errors[0];
  if (typeof first === 'string') return first;
  if (
    first &&
    typeof first === 'object' &&
    'message' in first &&
    typeof first.message === 'string'
  ) {
    return first.message;
  }
  return undefined;
}

/** A form value as an input's text: forms hold what the shared schema accepts as input. */
export function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return '';
}
