import type { MenuItem } from '@korzen/contracts';
import { applyFilters, parseFilters } from './filters';

const item = (id: string, allergens: string[], tags: string[] = []) =>
  ({ id, allergens, tags }) as unknown as MenuItem;

describe('menu filters', () => {
  const items = [
    item('hummus', ['gluten', 'sesame', 'nuts']),
    item('tatar', ['nuts', 'mustard']),
    item('curry', ['celery'], ['spicy']),
    item('kimchi', [], ['spicy']),
    item('mus', ['soy']),
  ];

  it('parses only known filters from the query string', () => {
    expect(parseFilters('gluten,foo,spicy')).toEqual(['gluten', 'spicy']);
    expect(parseFilters(undefined)).toEqual([]);
  });

  it('hides items containing the selected allergens', () => {
    expect(applyFilters(items, ['nuts']).map((i) => i.id)).toEqual(['curry', 'kimchi', 'mus']);
    expect(applyFilters(items, ['spicy', 'soy']).map((i) => i.id)).toEqual(['hummus', 'tatar']);
    expect(applyFilters(items, [])).toHaveLength(5);
  });
});
