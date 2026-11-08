// Logic of the random draw tool (/playground/au-hasard), kept out of the component to be unit-tested.

export type Random = () => number;

/** Fisher-Yates shuffle into a new array; `random` returns a number in [0, 1). */
export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Shuffles, and shuffles again (up to `attempts` times) while the first item is `avoidFirst`:
 * the same person should not open the meeting twice in a row.
 */
export function shuffleAvoidingFirst<T>(
  items: readonly T[],
  avoidFirst: (item: T) => boolean,
  random: Random = Math.random,
  attempts = 10,
): T[] {
  let result = shuffle(items, random);
  for (let i = 1; i < attempts && result.length > 1 && avoidFirst(result[0]); i++) {
    result = shuffle(items, random);
  }
  if (result.length > 1 && avoidFirst(result[0])) {
    [result[0], result[1]] = [result[1], result[0]];
  }
  return result;
}

/**
 * The intermediate orders shown by the shuffle animation (like cups in a shell game):
 * `steps` random orders, then the final one.
 */
export function shuffleSteps<T>(items: readonly T[], final: readonly T[], steps: number, random: Random = Math.random): T[][] {
  const orders: T[][] = [];
  for (let i = 0; i < steps; i++) orders.push(shuffle(items, random));
  orders.push([...final]);
  return orders;
}

/** Names typed or pasted: one per line, or separated by commas or semicolons; blanks ignored. */
export function parseNames(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((name) => name.trim())
    .filter(Boolean);
}

/** The draw as text, to paste in a chat: "1. Alice" one per line. */
export function formatOrder(names: readonly string[]): string {
  return names.map((name, i) => `${i + 1}. ${name}`).join('\n');
}
