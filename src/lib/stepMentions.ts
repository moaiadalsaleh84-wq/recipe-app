/**
 * Where a step names an ingredient, so the words can be highlighted ("Mix the chicken with the yogurt"). Which ingredients a step
 * uses is lib/steps.ts's job (`ingredientsInStep`); this only finds the first place each one is named in the text.
 * Tests: scripts/stepMentions.test.ts.
 */
import type { Ingredient } from '../data/mock';
// The .ts endings let the unit tests (plain Node) load this file too.
import { ingredientsInStep } from './steps.ts';
import { words } from './pantry.ts';

/** A piece of a step: plain text, or the words that name one ingredient. */
export type Mention = { text: string; ingredient?: Ingredient };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A word, with its plural ("thigh" → thigh, thighs, thighes). Letters only on either side. */
const loose = (w: string) => (/[^aeiou]y$/.test(w) ? `${escape(w.slice(0, -1))}(?:y|ies)` : `${escape(w)}(?:s|es)?`);

/** The phrases to look for, longest first: the whole name ("chicken thighs"), then its main word, then its first. */
function phrases(ing: Ingredient): RegExp[] {
  const w = words(ing.name);
  if (!w.length) return [];
  const all = w.map(loose).join('\\s+(?:and\\s+)?');
  const parts = [...new Set([w[w.length - 1], w[0]])].filter((x) => x.length > 2).map(loose);
  return [all, ...parts].map((p) => new RegExp(`(?<![A-Za-z])${p}(?![A-Za-z])`, 'i'));
}

/**
 * The step split into plain text and ingredient mentions. Each ingredient the step uses is marked once, where it is first
 * named; two never overlap. An ingredient the step uses but never names (it says "the sauce") isn't marked.
 */
export function stepMentions(text: string, ingredients: Ingredient[]): Mention[] {
  const taken: [number, number, Ingredient, boolean][] = [];
  const free = (a: number, b: number) => taken.every(([s, e]) => b <= s || a >= e);
  for (const ing of ingredientsInStep(text, ingredients)) {
    for (const [k, re] of phrases(ing).entries()) {
      const m = [...text.matchAll(new RegExp(re.source, 'gi'))].find((x) => free(x.index ?? 0, (x.index ?? 0) + x[0].length));
      if (m) {
        const at = m.index ?? 0;
        // k > 0: only a word of the name ("cheese" of "parmesan cheese"), not the whole name.
        taken.push([at, at + m[0].length, ing, k > 0]);
        break;
      }
    }
  }
  taken.sort((a, b) => a[0] - b[0]);
  // Two words side by side, each only a piece of some name ("cheese cream sauce"), are one thing that is no ingredient: not marked.
  const joined = (a: (typeof taken)[number], b: (typeof taken)[number]) => /^[ \t]*$/.test(text.slice(a[1], b[0]));
  const drop = new Set<(typeof taken)[number]>();
  for (let i = 0; i + 1 < taken.length; i++) if (joined(taken[i], taken[i + 1]) && (taken[i][3] || taken[i + 1][3])) [taken[i], taken[i + 1]].forEach((t) => t[3] && drop.add(t));
  for (let i = taken.length - 1; i >= 0; i--) if (drop.has(taken[i])) taken.splice(i, 1);
  const out: Mention[] = [];
  let at = 0;
  for (const [s, e, ing] of taken) {
    if (s > at) out.push({ text: text.slice(at, s) });
    out.push({ text: text.slice(s, e), ingredient: ing });
    at = e;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out.length ? out : [{ text }];
}
