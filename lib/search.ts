import type { Guide } from './data';
// Forgiving search: ignores filler words, matches word starts, small typos and related words (hostel = accommodation).
const GROUPS = [['hostel', 'accommodation', 'hall', 'room'], ['fee', 'payment', 'pay', 'tuition'], ['register', 'registration', 'enrol', 'enroll', 'enrolment'],
  ['portal', 'login', 'account', 'password', 'pin'], ['result', 'score', 'grade', 'gpa'], ['clearance', 'clear'], ['transcript', 'certificate'],
  ['notice', 'announcement', 'news', 'update'], ['contact', 'phone', 'email', 'office', 'number'], ['course', 'unit']];
const STOP = new Set('how to do i the for a an my of in on and is what where can get me please'.split(' '));
const stem = (w: string) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w);
const toks = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)).map(stem);
const group = (w: string) => GROUPS.findIndex((g) => g.map(stem).includes(w));

function lev(a: string, b: string, max: number) { // edit distance; swapping two neighbouring letters counts as one typo
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function hit(q: string, words: string[]) {
  const g = group(q), tol = q.length >= 8 ? 2 : 1;
  return words.some((w) => w === q || (q.length >= 3 && w.startsWith(q)) || (g >= 0 && group(w) === g) || (q.length >= 4 && lev(q, w, tol) <= tol));
}
export function searchGuides(list: Guide[], q: string): Guide[] {
  const qs = toks(q);
  if (!qs.length) return list;
  return list.map((g) => {
    const f = [toks(g.title), toks(g.category), toks(g.summary), toks(g.steps.join(' '))];
    let score = 0;
    for (const w of qs) { const i = f.findIndex((words) => hit(w, words)); if (i < 0) return { g, score: 0 }; score += 4 - i; }
    return { g, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.g);
}
