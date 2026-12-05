import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePriceSen } from "../src/lib/price";

test("RM180 gives 18000", () => {
  assert.equal(parsePriceSen("RM180"), 18000);
});

test("rm 180.50 gives 18050", () => {
  assert.equal(parsePriceSen("rm 180.50"), 18050);
});

test("180,50 gives 18050 (comma decimal)", () => {
  assert.equal(parsePriceSen("180,50"), 18050);
});

test("RM10,000 gives 1000000 (thousands separator)", () => {
  assert.equal(parsePriceSen("RM10,000"), 1000000);
});

test("Ada boss 250 ori gives 25000 (fallback standalone number)", () => {
  assert.equal(parsePriceSen("Ada boss 250 ori"), 25000);
});

test("no stock gives null", () => {
  assert.equal(parsePriceSen("no stock"), null);
});

test("3 gives null (below minimum 5)", () => {
  assert.equal(parsePriceSen("3"), null);
});

test("99999 gives null (above maximum 50000)", () => {
  assert.equal(parsePriceSen("99999"), null);
});

// extra edge cases

test("RM180 and RM 180 variants", () => {
  assert.equal(parsePriceSen("RM 180"), 18000);
  assert.equal(parsePriceSen("rm180"), 18000);
  assert.equal(parsePriceSen("Rm 180.50"), 18050);
});

test("RM0 ignored (must be greater than 0), falls back", () => {
  assert.equal(parsePriceSen("RM0 free la"), null);
});

test("decimal attached to word is skipped in fallback", () => {
  // "abc180" — 180 is inside a word, not standalone
  assert.equal(parsePriceSen("abc180 ok"), null);
});

test("number attached to a period is skipped in fallback", () => {
  // "see item.250" — 250 attached to a period
  assert.equal(parsePriceSen("see item.250"), null);
});

test("comma-decimal vs thousands disambiguation", () => {
  assert.equal(parsePriceSen("1,500"), 150000); // ,500 → thousands
  // "1,50" (150 sen = RM1.50) is below the 5 RM minimum in the fallback
  assert.equal(parsePriceSen("1,50"), null);
  assert.equal(parsePriceSen("RM1,50"), 150); // but accepted via RM rule
});

test("first standalone number wins in fallback", () => {
  assert.equal(parsePriceSen("range 100 sampai 200"), 10000);
});

test("RM value above 50000 is still accepted (RM rule has no upper bound)", () => {
  assert.equal(parsePriceSen("RM60000"), 6000000);
});

test("plain 180 gives 18000", () => {
  assert.equal(parsePriceSen("180"), 18000);
});
