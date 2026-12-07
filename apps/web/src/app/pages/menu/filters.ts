import type { MenuItem } from '@korzen/contracts';

/** Allergen filters (spec §5.3) — each hides items containing the allergen/tag. */
export const MENU_FILTERS = ['gluten', 'nuts', 'soy', 'sesame', 'spicy'] as const;
export type MenuFilter = (typeof MENU_FILTERS)[number];

export function parseFilters(param: string | null | undefined): MenuFilter[] {
  if (!param) return [];
  return param
    .split(',')
    .filter((f): f is MenuFilter => (MENU_FILTERS as readonly string[]).includes(f));
}

export function excludedBy(item: MenuItem, filter: MenuFilter): boolean {
  switch (filter) {
    case 'gluten':
      return item.allergens.includes('gluten');
    case 'nuts':
      return item.allergens.includes('nuts') || item.allergens.includes('peanuts');
    case 'soy':
      return item.allergens.includes('soy');
    case 'sesame':
      return item.allergens.includes('sesame');
    case 'spicy':
      return item.tags.includes('spicy');
  }
}

export function applyFilters(items: MenuItem[], filters: MenuFilter[]): MenuItem[] {
  return items.filter((i) => !filters.some((f) => excludedBy(i, f)));
}
