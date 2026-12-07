import { describe, expect, it } from 'vitest';
import { type OptionGroupDef, resolveOptions } from './options';

const burger: OptionGroupDef[] = [
  {
    id: 'extras',
    type: 'multiple',
    required: false,
    min: 0,
    max: 3,
    options: [
      { id: 'fries', priceDelta: 1200 },
      { id: 'cheese', priceDelta: 600 },
      { id: 'jalapeno', priceDelta: 300 },
    ],
  },
  {
    id: 'without',
    type: 'multiple',
    required: false,
    min: 0,
    max: 2,
    options: [
      { id: 'no-onion', priceDelta: 0 },
      { id: 'no-sauce', priceDelta: 0 },
    ],
  },
];
const bowl: OptionGroupDef[] = [
  {
    id: 'protein',
    type: 'single',
    required: true,
    min: 1,
    max: 1,
    options: [
      { id: 'tempeh', priceDelta: 0 },
      { id: 'tofu', priceDelta: 0 },
    ],
  },
];

describe('resolveOptions', () => {
  it('sums option deltas', () => {
    const r = resolveOptions(burger, [{ groupId: 'extras', optionIds: ['fries', 'cheese'] }]);
    expect(r).toMatchObject({ ok: true, optionsTotal: 1800 });
  });
  it('allows no selection for optional groups', () => {
    expect(resolveOptions(burger, [])).toEqual({ ok: true, selected: [], optionsTotal: 0 });
  });
  it('requires a choice in required groups', () => {
    expect(resolveOptions(bowl, [])).toEqual({
      ok: false,
      errors: [{ code: 'REQUIRED', groupId: 'protein' }],
    });
  });
  it('enforces single choice', () => {
    const r = resolveOptions(bowl, [{ groupId: 'protein', optionIds: ['tempeh', 'tofu'] }]);
    expect(r).toEqual({ ok: false, errors: [{ code: 'TOO_MANY', groupId: 'protein', max: 1 }] });
  });
  it('enforces min for multiple groups', () => {
    const g: OptionGroupDef[] = [{ ...burger[0]!, min: 2 }];
    const r = resolveOptions(g, [{ groupId: 'extras', optionIds: ['fries'] }]);
    expect(r).toEqual({ ok: false, errors: [{ code: 'TOO_FEW', groupId: 'extras', min: 2 }] });
  });
  it('rejects unknown groups, unknown options and duplicates', () => {
    expect(resolveOptions(burger, [{ groupId: 'nope', optionIds: ['x'] }])).toEqual({
      ok: false,
      errors: [{ code: 'UNKNOWN_GROUP', groupId: 'nope' }],
    });
    expect(resolveOptions(burger, [{ groupId: 'extras', optionIds: ['caviar'] }])).toEqual({
      ok: false,
      errors: [{ code: 'UNKNOWN_OPTION', groupId: 'extras', optionId: 'caviar' }],
    });
    expect(resolveOptions(burger, [{ groupId: 'extras', optionIds: ['fries', 'fries'] }])).toEqual({
      ok: false,
      errors: [{ code: 'DUPLICATE', groupId: 'extras' }],
    });
  });
});
