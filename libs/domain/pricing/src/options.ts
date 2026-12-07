export interface OptionDef {
  id: string;
  priceDelta: number;
}

export interface OptionGroupDef {
  id: string;
  type: 'single' | 'multiple';
  required: boolean;
  min: number;
  max: number;
  options: readonly OptionDef[];
}

export interface OptionSelection {
  groupId: string;
  optionIds: readonly string[];
}

export type OptionError =
  | { code: 'UNKNOWN_GROUP'; groupId: string }
  | { code: 'UNKNOWN_OPTION'; groupId: string; optionId: string }
  | { code: 'REQUIRED'; groupId: string }
  | { code: 'TOO_FEW'; groupId: string; min: number }
  | { code: 'TOO_MANY'; groupId: string; max: number }
  | { code: 'DUPLICATE'; groupId: string };

export type ResolvedOptions =
  | {
      ok: true;
      selected: { groupId: string; optionId: string; priceDelta: number }[];
      optionsTotal: number;
    }
  | { ok: false; errors: OptionError[] };

/** Validates the option selection against item option groups and returns the price delta sum. */
export function resolveOptions(
  groups: readonly OptionGroupDef[],
  selection: readonly OptionSelection[],
): ResolvedOptions {
  const errors: OptionError[] = [];
  const selected: { groupId: string; optionId: string; priceDelta: number }[] = [];
  const byGroup = new Map<string, readonly string[]>();

  for (const s of selection) {
    if (!groups.some((g) => g.id === s.groupId)) {
      errors.push({ code: 'UNKNOWN_GROUP', groupId: s.groupId });
      continue;
    }
    byGroup.set(s.groupId, [...(byGroup.get(s.groupId) ?? []), ...s.optionIds]);
  }

  for (const group of groups) {
    const ids = byGroup.get(group.id) ?? [];
    if (new Set(ids).size !== ids.length) {
      errors.push({ code: 'DUPLICATE', groupId: group.id });
      continue;
    }
    const min = group.required ? Math.max(1, group.min) : group.min;
    const max = group.type === 'single' ? 1 : group.max;
    if (ids.length === 0 && group.required) {
      errors.push({ code: 'REQUIRED', groupId: group.id });
      continue;
    }
    if (ids.length > 0 && ids.length < min)
      errors.push({ code: 'TOO_FEW', groupId: group.id, min });
    if (ids.length > max) errors.push({ code: 'TOO_MANY', groupId: group.id, max });
    for (const id of ids) {
      const option = group.options.find((o) => o.id === id);
      if (!option) {
        errors.push({ code: 'UNKNOWN_OPTION', groupId: group.id, optionId: id });
        continue;
      }
      selected.push({ groupId: group.id, optionId: id, priceDelta: option.priceDelta });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, selected, optionsTotal: selected.reduce((a, s) => a + s.priceDelta, 0) };
}
