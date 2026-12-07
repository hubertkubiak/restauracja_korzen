/** Orders per 15-min slot are limited (spec §6.1). */
export function isOrderSlotAvailable(ordersInSlot: number, maxOrdersPerSlot: number): boolean {
  return ordersInSlot < maxOrdersPerSlot;
}

/** Human-friendly order number derived from the database id/sequence. */
export function orderNumber(seq: number): string {
  return `K-${String(seq).padStart(4, '0')}`;
}
