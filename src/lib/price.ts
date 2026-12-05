/**
 * Price parsing for shop replies — spec step: parse a price from text.
 *
 * Rules:
 * 1. Look for "RM" (any case), optional space, then a number. Accepts
 *    RM180, RM 180, rm180, RM 180.50, RM10,000. If found and > 0, use it.
 * 2. Otherwise take the first standalone number (not inside a word, not
 *    attached to "." or ",") whose value is between 5 and 50000 inclusive.
 * 3. Convert to sen: "180" → 18000, "180.50" → 18050, "180,50" → 18050
 *    (comma + 1 or 2 digits is a decimal), "10,000" → 1000000
 *    (comma + exactly 3 digits is a thousands separator).
 */

/** Numeric token: digits with optional . or , groups. */
const NUM_TOKEN = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d{1,2})?|\d+`;

/**
 * Convert a numeric token to sen, applying the comma rules:
 * "10,000" is thousands (comma + exactly 3 digits), "180,50" is decimal
 * (comma + 1 or 2 digits), "180.50" is decimal.
 */
function tokenToSen(token: string): number | null {
  // Thousands form: 1-3 digits, then one or more ,ddd groups, optional decimals
  const thousands = /^(\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(token);
  if (thousands) {
    const whole = Number(thousands[1].replaceAll(",", ""));
    const sen = whole * 100 + (thousands[2] ? Number(`0.${thousands[2]}`) * 100 : 0);
    return Math.round(sen);
  }

  // Decimal form with dot: 180.50
  const dotDecimal = /^(\d+)\.(\d{1,2})$/.exec(token);
  if (dotDecimal) {
    return Math.round(Number(dotDecimal[1]) * 100 + Number(`0.${dotDecimal[2]}`) * 100);
  }

  // Decimal form with comma + exactly 1 or 2 digits: 180,50 / 180,5
  const commaDecimal = /^(\d+),(\d{1,2})$/.exec(token);
  if (commaDecimal) {
    return Math.round(Number(commaDecimal[1]) * 100 + Number(`0.${commaDecimal[2]}`) * 100);
  }

  // Plain integer
  if (/^\d+$/.test(token)) {
    return Number(token) * 100;
  }

  return null;
}

/**
 * Parse a price in sen from shop message text. Returns null when no
 * usable price is found.
 */
export function parsePriceSen(text: string): number | null {
  const rmMatch = new RegExp(
    String.raw`rm\s*(${NUM_TOKEN})`,
    "i",
  ).exec(text);
  if (rmMatch) {
    const sen = tokenToSen(rmMatch[1]);
    if (sen !== null && sen > 0) return sen;
  }

  // Fallback: first standalone number — not inside a word, not attached
  // to "." or "," (so URLs, decimals glued to words, and lists are skipped).
  const standalone = new RegExp(
    String.raw`(?<![\w.,])(${NUM_TOKEN})(?![\w.,])`,
    "g",
  );
  for (const match of text.matchAll(standalone)) {
    const sen = tokenToSen(match[1]);
    if (sen !== null && sen >= 5 * 100 && sen <= 50000 * 100) {
      return sen;
    }
  }

  return null;
}
