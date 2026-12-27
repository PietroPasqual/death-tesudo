import { describe, expect, it } from 'vitest';
import { calculate, formatResult } from '../src/lib/math-parser';

describe('calculate', () => {
  it.each([['100 * 1.15', '115'], ['1450 * 1.12', '1624'], ['2 + 3 * 4', '14'], ['(2+3)*4', '20'],
    ['-2^2', '-4'], ['2^3^2', '512'], ['10 % 4', '2'], ['1,5 * 2', '3']])('%s = %s', (e, r) => {
    expect(formatResult(calculate(e)!)).toBe(r);
  });
  it.each(['', '2 +', 'alert(1)', '1/0', '(1', '1 2', 'constructor'])('rejects %j', (e) => {
    expect(calculate(e)).toBeNull();
  });
});
