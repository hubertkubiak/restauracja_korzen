export interface Zone {
  id: string;
  name: string;
  prefixes: readonly string[];
  minOrder: number;
  fee: number;
  freeFrom: number;
}

const POSTCODE_RE = /^\d{2}-\d{3}$/;

export type ZoneLookup = { valid: false; zone: null } | { valid: true; zone: Zone | null };

/** Matches a postcode (NN-NNN) to the first zone whose prefix it starts with. */
export function findZone(zones: readonly Zone[], postcode: string): ZoneLookup {
  const normalized = postcode.trim();
  if (!POSTCODE_RE.test(normalized)) return { valid: false, zone: null };
  // Longest prefix wins, so a more specific rule can override a broader one.
  let best: { zone: Zone; length: number } | null = null;
  for (const zone of zones) {
    for (const prefix of zone.prefixes) {
      if (normalized.startsWith(prefix) && (!best || prefix.length > best.length)) {
        best = { zone, length: prefix.length };
      }
    }
  }
  return { valid: true, zone: best?.zone ?? null };
}
