import { describe, expect, it } from 'vitest';
import { formatOrder, parseNames, shuffle, shuffleAvoidingFirst, shuffleSteps } from './draw.ts';

/** A deterministic random function cycling through the given values. */
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('shuffle', () => {
  it('keeps every item exactly once, in a new array', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const result = shuffle(items);
    expect(result).not.toBe(items);
    expect([...result].sort()).toEqual(items);
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('follows Fisher-Yates: swaps from the end with a random index', () => {
    // i=2: j=floor(0*3)=0 → c b a ; i=1: j=floor(0.99*2)=1 → unchanged
    expect(shuffle(['a', 'b', 'c'], sequence(0, 0.99))).toEqual(['c', 'b', 'a']);
    // random always close to 1 → j=i, nothing moves
    expect(shuffle(['a', 'b', 'c'], () => 0.999)).toEqual(['a', 'b', 'c']);
  });
  it('can produce every permutation', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 500; k++) seen.add(shuffle(['a', 'b', 'c']).join(''));
    expect(seen.size).toBe(6);
  });
  it('handles empty and single lists', () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(['a'])).toEqual(['a']);
  });
});

describe('shuffleAvoidingFirst', () => {
  it('reshuffles until the avoided item is not first', () => {
    // first shuffle keeps a b c (a first, avoided); second gives c b a
    const random = sequence(0.999, 0.999, 0, 0.99);
    expect(shuffleAvoidingFirst(['a', 'b', 'c'], (x) => x === 'a', random)).toEqual(['c', 'b', 'a']);
  });
  it('swaps the first two items when the attempts run out', () => {
    expect(shuffleAvoidingFirst(['a', 'b', 'c'], (x) => x === 'a', () => 0.999, 3)).toEqual(['b', 'a', 'c']);
  });
  it('never puts the avoided item first when there is a choice', () => {
    for (let k = 0; k < 200; k++) {
      expect(shuffleAvoidingFirst(['a', 'b', 'c', 'd'], (x) => x === 'a')[0]).not.toBe('a');
    }
  });
  it('shuffles at most `attempts` times', () => {
    let calls = 0;
    shuffleAvoidingFirst(['a', 'b', 'c'], () => true, () => { calls++; return 0.999; }, 3);
    expect(calls).toBe(3 * 2); // 3 shuffles of 3 items = 2 random numbers each
  });
  it('keeps a single item even if it is the avoided one', () => {
    expect(shuffleAvoidingFirst(['a'], (x) => x === 'a')).toEqual(['a']);
  });
});

describe('shuffleSteps', () => {
  it('returns the requested number of intermediate orders, then the final order', () => {
    const steps = shuffleSteps(['a', 'b', 'c'], ['c', 'a', 'b'], 4);
    expect(steps).toHaveLength(5);
    expect(steps.at(-1)).toEqual(['c', 'a', 'b']);
    for (const order of steps) expect([...order].sort()).toEqual(['a', 'b', 'c']);
  });
  it('returns only the final order without steps', () => {
    expect(shuffleSteps(['a', 'b'], ['b', 'a'], 0)).toEqual([['b', 'a']]);
  });
});

describe('parseNames', () => {
  it('splits on new lines, commas and semicolons, trims and drops blanks', () => {
    expect(parseNames(' Alice \nBob,  Chloé;\n\n ; David ')).toEqual(['Alice', 'Bob', 'Chloé', 'David']);
  });
  it('returns nothing for blank text', () => {
    expect(parseNames('  \n , ')).toEqual([]);
  });
});

describe('formatOrder', () => {
  it('numbers the names, one per line', () => {
    expect(formatOrder(['Alice', 'Bob'])).toBe('1. Alice\n2. Bob');
    expect(formatOrder([])).toBe('');
  });
});
