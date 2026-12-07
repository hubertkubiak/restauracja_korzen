import { describe, expect, it } from 'vitest';
import { type Zone, findZone } from './delivery';

const zones: Zone[] = [
  {
    id: 'A',
    name: 'Strefa A',
    prefixes: ['02-5', '02-6', '00-7'],
    minOrder: 5000,
    fee: 700,
    freeFrom: 12000,
  },
  {
    id: 'B',
    name: 'Strefa B',
    prefixes: ['02-0', '02-7', '00-5', '00-6', '02-9'],
    minOrder: 8000,
    fee: 1200,
    freeFrom: 18000,
  },
  { id: 'X', name: 'Specific', prefixes: ['02-55'], minOrder: 0, fee: 0, freeFrom: 0 },
];

describe('findZone', () => {
  it('matches by prefix', () => {
    expect(findZone(zones, '02-612').zone?.id).toBe('A');
    expect(findZone(zones, '00-701').zone?.id).toBe('A');
    expect(findZone(zones, '02-950').zone?.id).toBe('B');
  });
  it('prefers the longest prefix', () => {
    expect(findZone(zones, '02-551').zone?.id).toBe('X');
  });
  it('returns null zone for valid codes outside zones', () => {
    expect(findZone(zones, '30-001')).toEqual({ valid: true, zone: null });
  });
  it('flags invalid format', () => {
    expect(findZone(zones, '02512')).toEqual({ valid: false, zone: null });
  });
});
