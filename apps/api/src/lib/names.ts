/** Words that don't tell two businesses (or things) apart. */
const NOISE_WORDS = new Set([
  'the',
  'llc',
  'inc',
  'co',
  'corp',
  'corporation',
  'company',
  'ltd',
  'limited',
]);

/**
 * A name reduced to what identifies it: "Brightline Plumbing, LLC" and "brightline plumbing"
 * both become "brightline plumbing"; "&" reads as "and".
 */
export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((word) => word && !NOISE_WORDS.has(word))
    .join(' ');
}

/** An invoice number for comparison: "#621 " and "621" are the same invoice. */
export function normalizeInvoiceNumber(value: string): string {
  return value
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/[\s-]+/g, '');
}

/** Levenshtein edit distance, for catching small typos. */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

export type NameMatch = 'exact' | 'close';

/**
 * How well `candidate` matches `wanted`: exact when they normalize to the same name, close
 * when one contains the other or they differ by a small typo, otherwise null.
 */
export function matchName(wanted: string, candidate: string): NameMatch | null {
  const a = normalizeName(wanted);
  const b = normalizeName(candidate);
  if (!a || !b) return null;
  if (a === b) return 'exact';
  const shorter = Math.min(a.length, b.length);
  if (shorter >= 4 && (a.includes(b) || b.includes(a))) return 'close';
  if (shorter >= 5 && editDistance(a, b) <= Math.max(1, Math.floor(shorter / 6))) return 'close';
  return null;
}

/** The records whose names match `wanted`, exact matches first. */
export function findByName<T extends { id: number; name: string }>(
  wanted: string,
  records: readonly T[],
): (T & { match: NameMatch })[] {
  return records
    .flatMap((record) => {
      const match = matchName(wanted, record.name);
      return match ? [{ ...record, match }] : [];
    })
    .toSorted((x, y) => Number(x.match === 'close') - Number(y.match === 'close') || x.id - y.id);
}
