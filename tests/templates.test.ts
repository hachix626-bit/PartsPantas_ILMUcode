import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TEMPLATE_DEFS,
  TEMPLATE_KEYS,
  defaultBody,
  getTemplateDef,
  renderTemplate,
  formatPickup,
  formatPickupDate,
  formatPickupTime,
  formatPrice,
} from "../src/lib/templates";

// ---- Template definitions ----

test("template defs: all 14 keys from spec 1.8 present", () => {
  assert.equal(TEMPLATE_DEFS.length, 14);
  assert.deepEqual([...TEMPLATE_KEYS].sort(), [
    "form_confirm",
    "invalid_join",
    "no_stock_button",
    "no_stock_thanks",
    "not_partner",
    "order_confirm",
    "owner_connected",
    "owner_no_stock",
    "owner_order",
    "owner_quote",
    "owner_reply",
    "request",
    "shop_joined",
    "unmatched_reply",
  ].sort());
});

test("template defs: every def has label, description and default body", () => {
  for (const def of TEMPLATE_DEFS) {
    assert.ok(def.label.length > 0, `${def.key} has label`);
    assert.ok(def.description.length > 0, `${def.key} has description`);
    assert.ok(def.defaultBody.length > 0, `${def.key} has default body`);
    assert.ok(Array.isArray(def.placeholders), `${def.key} has placeholders`);
  }
});

test("template defs: placeholder lists match placeholders used in bodies", () => {
  for (const def of TEMPLATE_DEFS) {
    const used = new Set(
      [...def.defaultBody.matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]),
    );
    for (const name of used) {
      assert.ok(
        def.placeholders.includes(name),
        `${def.key}: {${name}} used in body but missing from placeholders list`,
      );
    }
  }
});

test("defaultBody and getTemplateDef work for known/unknown keys", () => {
  assert.equal(
    defaultBody("no_stock_thanks"),
    "Noted, terima kasih.",
  );
  assert.equal(defaultBody("nonexistent"), "");
  assert.ok(getTemplateDef("request"));
  assert.equal(getTemplateDef("nonexistent"), undefined);
});

// ---- renderTemplate ----

test("renderTemplate substitutes placeholders", () => {
  const out = renderTemplate("Hello {shop}, part: {part}", {
    shop: "Demo Auto",
    part: "brake pads",
  });
  assert.equal(out, "Hello Demo Auto, part: brake pads");
});

test("renderTemplate leaves unknown placeholders as written", () => {
  const out = renderTemplate("Hello {shop} {unknown_thing}", {
    shop: "Demo Auto",
  });
  assert.equal(out, "Hello Demo Auto {unknown_thing}");
});

test("renderTemplate leaves known placeholders with missing values as written", () => {
  const out = renderTemplate("Hi {owner}, from {shop}", { shop: "X Shop" });
  assert.equal(out, "Hi {owner}, from X Shop");
});

test("renderTemplate treats empty string as missing", () => {
  const out = renderTemplate("Hi {owner}!", { owner: "" });
  assert.equal(out, "Hi {owner}!");
});

test("renderTemplate keeps [[...]] block when all placeholders have values", () => {
  const out = renderTemplate("Order at {price}[[\nPickup: {pickup}]]", {
    price: "RM 180.00",
    pickup: "Sun, 6 Dec 2026 at 2:30 pm",
  });
  assert.equal(out, "Order at RM 180.00\nPickup: Sun, 6 Dec 2026 at 2:30 pm");
});

test("renderTemplate drops [[...]] block when any placeholder is missing", () => {
  const out = renderTemplate("Order at {price}[[\nPickup: {pickup}]]", {
    price: "RM 180.00",
  });
  assert.equal(out, "Order at RM 180.00");
});

test("renderTemplate keeps [[...]] block with no placeholders", () => {
  // A block without placeholders has nothing missing, so it is kept.
  const out = renderTemplate("Hi[[ friend]]!", {});
  assert.equal(out, "Hi friend!");
});

test("renderTemplate trims the final result", () => {
  const out = renderTemplate("  {greeting} world  \n", { greeting: "Hello" });
  assert.equal(out, "Hello world");
});

test("request template: form_url block drops when empty, note block kept", () => {
  const def = getTemplateDef("request")!;
  const out = renderTemplate(def.defaultBody, {
    car: "perodua",
    model: "myvi",
    year: "2018",
    part: "brake pads",
    form_url: "",
    note: "Original only",
  });
  assert.equal(
    out,
    "Salam boss. perodua myvi 2018, brake pads. Ada stok? Berapa harga? Reply to this message with your price.\nNote: Original only",
  );
});

test("request template: form_url block kept when set, note drops when null", () => {
  const def = getTemplateDef("request")!;
  const out = renderTemplate(def.defaultBody, {
    car: "proton",
    model: "saga",
    year: "2020",
    part: "front bumper",
    form_url: "https://app.example.com/quote/tok123",
    note: null,
  });
  assert.equal(
    out,
    "Salam boss. proton saga 2020, front bumper. Ada stok? Berapa harga? Reply to this message with your price.\nOr submit it here: https://app.example.com/quote/tok123",
  );
});

test("owner_order template: all three blocks kept", () => {
  const def = getTemplateDef("owner_order")!;
  const out = renderTemplate(def.defaultBody, {
    shop: "Demo Auto",
    car: "honda",
    model: "city",
    year: "2019",
    part: "air filter",
    price: "RM 45.00",
    pickup: "Sun, 6 Dec 2026 at 2:30 pm",
    link: "https://app.example.com/requests/12",
  });
  assert.equal(
    out,
    "✅ Order confirmed with Demo Auto: honda city 2019, air filter at RM 45.00.\nPickup: Sun, 6 Dec 2026 at 2:30 pm\nhttps://app.example.com/requests/12",
  );
});

test("owner_order template: link and pickup blocks drop when unset", () => {
  const def = getTemplateDef("owner_order")!;
  const out = renderTemplate(def.defaultBody, {
    shop: "Demo Auto",
    car: "honda",
    model: "city",
    year: "2019",
    part: "air filter",
    price: "RM 45.00",
    pickup: null,
    link: "",
  });
  assert.equal(
    out,
    "✅ Order confirmed with Demo Auto: honda city 2019, air filter at RM 45.00.",
  );
});

// ---- formatPrice ----

test("formatPrice: sen to RM display", () => {
  assert.equal(formatPrice(18000), "RM 180.00");
  assert.equal(formatPrice(45), "RM 0.45");
  assert.equal(formatPrice(0), "RM 0.00");
});

// ---- formatPickupDate ----

test("formatPickupDate: en-MY short date", () => {
  assert.equal(formatPickupDate("2026-12-06"), "Sun, 6 Dec 2026");
});

// ---- formatPickupTime ----

test("formatPickupTime: afternoon, just-after-midnight and noon", () => {
  assert.equal(formatPickupTime("14:30"), "2:30 pm");
  assert.equal(formatPickupTime("00:05"), "12:05 am");
  assert.equal(formatPickupTime("12:00"), "12:00 pm");
});

// ---- formatPickup ----

test("formatPickup: joins date and time with 'at'", () => {
  assert.equal(
    formatPickup("2026-12-06", "14:30"),
    "Sun, 6 Dec 2026 at 2:30 pm",
  );
});

test("formatPickup: returns just the date when time is missing", () => {
  assert.equal(formatPickup("2026-12-06", null), "Sun, 6 Dec 2026");
  assert.equal(formatPickup("2026-12-06", undefined), "Sun, 6 Dec 2026");
});

test("formatPickup: returns just the time when date is missing", () => {
  assert.equal(formatPickup(null, "14:30"), "2:30 pm");
});

test("formatPickup: returns empty string when neither is present", () => {
  assert.equal(formatPickup(null, null), "");
  assert.equal(formatPickup(undefined, undefined), "");
});
