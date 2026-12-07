export interface CapacityRules {
  /** max guests starting in the same 15-min slot */
  slotCapacity: number;
  /** max guests seated in any rolling window */
  windowCapacity: number;
  /** length of the rolling window (default 120 min) */
  windowMinutes: number;
  maxPartySize: number;
}

export interface ExistingBooking {
  startsAt: Date;
  guests: number;
}

export interface BlockedRange {
  from: Date;
  to: Date;
}

/**
 * Checks if a party of `guests` can start at `slot`.
 * - slot rule: Σ guests starting exactly at the slot + guests ≤ slotCapacity
 * - window rule: a booking occupies [start, start + window). For every booking overlapping the new
 *   one, the guests seated at that moment must stay ≤ windowCapacity. Checking at each start point
 *   inside the new booking's window is sufficient because occupancy only increases at starts.
 */
export function canBook(
  slot: Date,
  guests: number,
  existing: readonly ExistingBooking[],
  rules: CapacityRules,
  blocked: readonly BlockedRange[] = [],
): boolean {
  if (!Number.isInteger(guests) || guests < 1 || guests > rules.maxPartySize) return false;
  const windowMs = rules.windowMinutes * 60_000;
  const start = slot.getTime();
  const end = start + windowMs;

  if (blocked.some((b) => start < b.to.getTime() && end > b.from.getTime())) return false;

  const sameSlot = existing
    .filter((b) => b.startsAt.getTime() === start)
    .reduce((a, b) => a + b.guests, 0);
  if (sameSlot + guests > rules.slotCapacity) return false;

  const checkpoints = [
    start,
    ...existing.map((b) => b.startsAt.getTime()).filter((t) => t > start && t < end),
  ];
  for (const t of checkpoints) {
    const seated = existing
      .filter((b) => b.startsAt.getTime() <= t && b.startsAt.getTime() + windowMs > t)
      .reduce((a, b) => a + b.guests, 0);
    if (seated + guests > rules.windowCapacity) return false;
  }
  return true;
}

/** Cancellation is possible until the reservation start. */
export function canCancel(startsAt: Date, now: Date, status: string): boolean {
  return (status === 'pending' || status === 'confirmed') && now < startsAt;
}
