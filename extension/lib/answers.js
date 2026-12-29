// Plain-code answer checking.

const LEAD_INS =
  /^(is it|it is|its|is this|is that|could it be|would it be|i think|i guess|maybe|perhaps|you are|youre|a|an|the|thee|teh|hte|my|your)\s+/;

/** "It's a Spider's Web!" becomes "spiders web". */
export function normalise(text) {
  let out = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  while (LEAD_INS.test(out)) out = out.replace(LEAD_INS, "");
  return out;
}

/** True when the guess is the answer or a listed alternative, ignoring plurals. */
export function isExactMatch(riddle, guess) {
  const wanted = singular(normalise(guess));
  if (!wanted) return false;
  return [riddle.answer, ...riddle.accept].some((a) => singular(normalise(a)) === wanted);
}

/** Like isExactMatch, but forgives a typo or two, so "mirorr" counts as "mirror". */
export function isCloseMatch(riddle, guess) {
  if (isExactMatch(riddle, guess)) return true;
  const typed = singular(normalise(guess));
  return [riddle.answer, ...riddle.accept].some((a) => isTypoOf(typed, singular(normalise(a))));
}

// Changing one letter often makes a different word, such as "battle" for "bottle", so only long
// words may have a changed letter. Shorter ones may have one missing, extra or swapped.
function isTypoOf(typed, wanted) {
  if (wanted.length < 4 || typed[0] !== wanted[0]) return false;
  if (wanted.length < 8 && typed.length === wanted.length && !isSwap(typed, wanted)) return false;
  return editDistance(typed, wanted) <= (wanted.length >= 8 ? 2 : 1);
}

const isSwap = (a, b) => [...a].sort().join("") === [...b].sort().join("");

/** How many letters must be added, removed, changed or swapped with a neighbour. */
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + change);
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      if (swapped) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** True when the riddle or its hint contains one of its own answers. */
export function givesItselfAway(riddle) {
  const text = ` ${words(`${riddle.text} ${riddle.hint}`)} `;
  return [riddle.answer, ...riddle.accept].some((a) => text.includes(` ${words(a)} `));
}

const words = (text) => normalise(text).split(" ").map(singular).join(" ");
const singular = (word) => (word.length > 3 ? word.replace(/s$/, "") : word);
