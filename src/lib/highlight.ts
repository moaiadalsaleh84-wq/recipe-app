/**
 * Cook mode colors the quantities and times in a step ("8 minutes", "30 g", "200°C"), so you find them from
 * across the kitchen. Splits a step into plain and highlighted pieces. Tests: scripts/highlight.test.ts.
 */
export type Piece = { text: string; on: boolean };

/** "30", "1.5", "1/2", "1 1/2", "½", "1½". */
const NUMBER = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s?[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])`;
/** Longer words first, so "minutes" isn't read as "min". */
const UNIT = [
  'hours?', 'hrs?', 'minutes?', 'mins?', 'seconds?', 'secs?',
  'kilograms?', 'kg', 'milligrams?', 'mg', 'grams?', 'g', 'milliliters?', 'millilitres?', 'ml', 'liters?', 'litres?', 'l',
  'tablespoons?', 'tbsps?', 'teaspoons?', 'tsps?', 'cups?', 'fl\\.? oz', 'ounces?', 'oz', 'pounds?', 'lbs?', 'pints?', 'quarts?',
  'centimeters?', 'centimetres?', 'cm', 'millimeters?', 'millimetres?', 'mm', 'inch(?:es)?',
].join('|');
const RANGE = String.raw`${NUMBER}(?:\s*(?:-|–|—|to)\s*${NUMBER})?`;
const FIND = new RegExp(String.raw`(?<![\w.,/])(?:${RANGE}\s*°\s*[CF]?(?![\w])|${RANGE}[\s-]*(?:${UNIT})(?![\w]))`, 'gi');

export function highlight(step: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of step.matchAll(FIND)) {
    const start = m.index ?? 0;
    if (start > at) out.push({ text: step.slice(at, start), on: false });
    out.push({ text: m[0], on: true });
    at = start + m[0].length;
  }
  if (at < step.length) out.push({ text: step.slice(at), on: false });
  return out;
}
