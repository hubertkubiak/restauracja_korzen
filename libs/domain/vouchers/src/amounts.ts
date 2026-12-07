export interface VoucherAmountRules {
  presetAmounts: readonly number[];
  customMin: number;
  customMax: number;
}

/** Valid if it is a preset or a whole-złoty amount within the custom range. */
export function isValidVoucherAmount(amount: number, rules: VoucherAmountRules): boolean {
  if (!Number.isSafeInteger(amount) || amount <= 0) return false;
  if (rules.presetAmounts.includes(amount)) return true;
  return amount % 100 === 0 && amount >= rules.customMin && amount <= rules.customMax;
}

/** Scheduled send must be in the future but no more than `maxMonthsAhead` months ahead. */
export function isValidSendAt(sendAt: Date, now: Date, maxMonthsAhead = 6): boolean {
  const max = new Date(now.getTime());
  max.setUTCMonth(max.getUTCMonth() + maxMonthsAhead);
  return sendAt.getTime() > now.getTime() - 60_000 && sendAt <= max;
}
