import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TEMPLATES,
  TEMPLATE_KEYS,
  renderTemplate,
} from "../src/lib/templates";
import {
  formatPickup,
  formatPickupDate,
  formatPickupTime,
  formatPrice,
} from "../src/lib/format";

test("template defaults: all 14 keys from spec 1.8 present", () => {
  assert.equal(TEMPLATE_KEYS.length, 14);
  for (const key of TEMPLATE_KEYS) {
    assert.ok(DEFAULT_TEMPLATES[key].length > 0, `${key} has default text`);
  }
});

test("renderTemplate substitutes placeholders", () => {
  const out = renderTemplate("Hello {shop}, part: {part}", {
    shop: "Demo Auto",
    part: "brake pads",
  });
  assert.equal(out, "Hello Demo Auto, part: brake pads");
});

test("renderTemplate drops missing placeholders", () => {
  const out = renderTemplate("Hello {shop}, {note}", { shop: "Demo Auto" });
  assert.equal(out, "Hello Demo Auto, ");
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

test("renderTemplate drops empty-string placeholders like unset settings", () => {
  const out = renderTemplate("Hi[[ {owner}]]!", { owner: "" });
  assert.equal(out, "Hi!");
});

test("request template: form_url block drops, note block kept", () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.request, {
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

test("request template: both optional blocks kept when set", () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.request, {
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

test("owner_order template: all three blocks", () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.owner_order, {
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
    '✅ Order confirmed with Demo Auto: honda city 2019, air filter at RM 45.00.\nPickup: Sun, 6 Dec 2026 at 2:30 pm\nhttps://app.example.com/requests/12',
  );
});

test("owner_order template: link drops when APP_URL unset (empty)", () => {
  const out = renderTemplate(DEFAULT_TEMPLATES.owner_order, {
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

test("formatPrice: sen to RM display", () => {
  assert.equal(formatPrice(18000), "RM 180.00");
  assert.equal(formatPrice(45), "RM 0.45");
  assert.equal(formatPrice(0), "RM 0.00");
});

test("formatPickupDate: en-MY short date", () => {
  assert.equal(formatPickupDate("2026-12-06"), "Sun, 6 Dec 2026");
});

test("formatPickupTime: afternoon and just-after-midnight", () => {
  assert.equal(formatPickupTime("14:30"), "2:30 pm");
  assert.equal(formatPickupTime("00:05"), "12:05 am");
});

test("formatPickup: date at time", () => {
  assert.equal(
    formatPickup("2026-12-06", "14:30"),
    "Sun, 6 Dec 2026 at 2:30 pm",
  );
});
