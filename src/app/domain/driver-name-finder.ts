export type FoundName = { name: string; start: number; end: number };

/** Lower case without accents, one character for each original one, so positions stay the same. */
const fold = (text: string) => text.split('').map(char => char.normalize('NFD')[0].toLowerCase()[0]).join('');
const partOfWord = (char: string | undefined) => !!char && /[\p{L}\p{N}]/u.test(char);

/** The driver whose full name is written around this position in a text, or null. The longest name wins. */
export function driverNameAt(text: string, offset: number, names: readonly string[]): FoundName | null {
  const folded = fold(text);
  let found: FoundName | null = null;
  for (const name of names) {
    const wanted = fold(name.trim());
    if (!wanted || (found && wanted.length <= found.end - found.start)) continue;
    for (let start = folded.indexOf(wanted); start >= 0 && start <= offset; start = folded.indexOf(wanted, start + 1)) {
      const end = start + wanted.length;
      if (offset <= end && !partOfWord(text[start - 1]) && !partOfWord(text[end])) { found = { name, start, end }; break; }
    }
  }
  return found;
}
