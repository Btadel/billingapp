const WORD_CHAR = /[\p{L}\p{N}'’-]/u;

// Returns the word around a caret position, or '' if the caret is not on a word.
export function wordAt(text, index) {
  let start = index;
  let end = index;
  while (start > 0 && WORD_CHAR.test(text[start - 1])) start--;
  while (end < text.length && WORD_CHAR.test(text[end])) end++;
  return text.slice(start, end);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Finds every occurrence of `term` in `text` as a whole word, ignoring case.
export function findRanges(text, term) {
  if (!term) return [];
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`,
    'giu'
  );
  const ranges = [];
  for (const match of text.matchAll(pattern)) {
    ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

// True if `word` is one of the words of the expression `phrase`.
export function phraseContains(phrase, word) {
  const needle = word.toLocaleLowerCase();
  return phrase
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}'’-]+/u)
    .includes(needle);
}
