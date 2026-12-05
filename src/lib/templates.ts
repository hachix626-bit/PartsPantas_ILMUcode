/**
 * Message templates (default wording) — spec 1.8.
 *
 * Each template can be edited in the app; a missing row in the
 * message_templates table means "use the default text" from here.
 *
 * Placeholders are written as {name}. Text inside [[ ... ]] is only sent
 * when every placeholder inside it has a non-empty value; otherwise the
 * whole block is removed. Unknown placeholders stay as written.
 */

export type TemplateDef = {
  key: string;
  label: string;
  description: string;
  placeholders: string[];
  defaultBody: string;
};

export const TEMPLATE_DEFS: TemplateDef[] = [
  {
    key: "request",
    label: "Part request to shop",
    description: "Sent to a shop when a new part request matches it.",
    placeholders: ["car", "model", "year", "part", "form_url", "note"],
    defaultBody:
      "Salam boss. {car} {model} {year}, {part}. Ada stok? Berapa harga? Reply to this message with your price." +
      "[[\nOr submit it here: {form_url}]][[\nNote: {note}]]",
  },
  {
    key: "no_stock_button",
    label: "No stock button",
    description: "Label of the 'no stock' inline button under a request.",
    placeholders: [],
    defaultBody: "Tiada stok / No stock",
  },
  {
    key: "no_stock_thanks",
    label: "No stock thanks",
    description: "Sent after a shop presses the no-stock button.",
    placeholders: [],
    defaultBody: "Noted, terima kasih.",
  },
  {
    key: "order_confirm",
    label: "Order confirmation to shop",
    description: "Sent to the chosen shop when the order is placed.",
    placeholders: ["car", "model", "year", "part", "price", "pickup"],
    defaultBody:
      "Order confirmed: {car} {model} {year}, {part} at {price}.[[\nPickup: {pickup}]]\nTerima kasih!",
  },
  {
    key: "shop_joined",
    label: "Shop joined",
    description: "Sent when a shop presses Start with its join code.",
    placeholders: ["shop"],
    defaultBody: "Terima kasih! {shop} is now connected.",
  },
  {
    key: "invalid_join",
    label: "Invalid join code",
    description: "Sent when /start is used with an unknown join code.",
    placeholders: [],
    defaultBody:
      "Sorry, this join link is not valid. Please ask PartsPantas for a new link.",
  },
  {
    key: "not_partner",
    label: "Not a partner shop",
    description:
      "Sent when a chat that is not a connected shop messages the bot.",
    placeholders: [],
    defaultBody:
      "Sorry, this bot is for PartsPantas partner shops only. If you are a partner shop, please use your personal join link.",
  },
  {
    key: "unmatched_reply",
    label: "Unmatched reply",
    description:
      "Sent when a shop replies but the reply cannot be matched to an open request.",
    placeholders: [],
    defaultBody:
      "Noted, terima kasih. But I could not match this to an open request — please use Reply on the request message, or wait for a new request.",
  },
  {
    key: "form_confirm",
    label: "Web form confirmation",
    description: "Shown on the quote web form after a successful submit.",
    placeholders: ["shop", "price", "car", "model", "year", "part"],
    defaultBody:
      "Terima kasih {shop}! Your price of {price} for {car} {model} {year}, {part} has been received.",
  },
  {
    key: "owner_connected",
    label: "Owner connected",
    description: "Sent to the owner the first time they press Start.",
    placeholders: ["owner"],
    defaultBody:
      "Hi {owner}! You'll now get PartsPantas alerts here when shops reply and when orders are confirmed.",
  },
  {
    key: "owner_quote",
    label: "Owner alert: quote",
    description: "Alert to the owner when a shop sends a price.",
    placeholders: ["shop", "price", "car", "model", "year", "part", "reply", "link"],
    defaultBody:
      '💰 {shop} quoted {price}\n{car} {model} {year}, {part}\n"{reply}"[[\n{link}]]',
  },
  {
    key: "owner_reply",
    label: "Owner alert: reply",
    description: "Alert to the owner when a shop replies without a price.",
    placeholders: ["shop", "car", "model", "year", "part", "reply", "link"],
    defaultBody:
      '💬 {shop} replied about {car} {model} {year}, {part}:\n"{reply}"[[\n{link}]]',
  },
  {
    key: "owner_no_stock",
    label: "Owner alert: no stock",
    description:
      "Alert to the owner when a shop reports no stock (button or form).",
    placeholders: ["shop", "car", "model", "year", "part", "link"],
    defaultBody:
      "❌ {shop} has no stock for {car} {model} {year}, {part}.[[\n{link}]]",
  },
  {
    key: "owner_order",
    label: "Owner alert: order placed",
    description: "Alert to the owner when an order is confirmed.",
    placeholders: ["shop", "car", "model", "year", "part", "price", "pickup", "link"],
    defaultBody:
      "✅ Order confirmed with {shop}: {car} {model} {year}, {part} at {price}.[[\nPickup: {pickup}]][[\n{link}]]",
  },
];

export const TEMPLATE_KEYS = TEMPLATE_DEFS.map((t) => t.key);

const defsByKey = new Map(TEMPLATE_DEFS.map((t) => [t.key, t]));

export function getTemplateDef(key: string): TemplateDef | undefined {
  return defsByKey.get(key);
}

/** Default body for a key; empty string for unknown keys. */
export function defaultBody(key: string): string {
  return defsByKey.get(key)?.defaultBody ?? "";
}

const PLACEHOLDER_RE = /\{([a-z_]+)\}/g;
const CONDITIONAL_RE = /\[\[([\s\S]*?)\]\]/g;

/**
 * Render a template body with the given placeholder values.
 *
 * - {name} is replaced when the value is a non-empty string; otherwise the
 *   placeholder stays as written.
 * - A [[ ... ]] block is kept only when every placeholder inside it has a
 *   non-empty value; otherwise the whole block (including its brackets and
 *   any newline inside) is removed.
 * - The final result is trimmed.
 */
export function renderTemplate(
  body: string,
  vars: Record<string, string | null | undefined>,
): string {
  const valueOf = (name: string): string | undefined => {
    const value = vars[name];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  };

  let text = body.replace(CONDITIONAL_RE, (_, block: string) => {
    const names = [...block.matchAll(PLACEHOLDER_RE)].map((m) => m[1]);
    // "Every placeholder inside has a value" is vacuously true for a block
    // with no placeholders, so such blocks are always kept.
    if (!names.every((n) => valueOf(n) !== undefined)) {
      return "";
    }
    return block.replace(PLACEHOLDER_RE, (match, name: string) =>
      valueOf(name) ?? match,
    );
  });

  text = text.replace(PLACEHOLDER_RE, (match, name: string) =>
    valueOf(name) ?? match,
  );

  return text.trim();
}

/**
 * Format a price in sen as a display string, e.g. 18000 → "RM 180.00".
 */
export function formatPrice(priceSen: number): string {
  return `RM ${(priceSen / 100).toFixed(2)}`;
}

const enMY = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-MY", options);

/** Format a YYYY-MM-DD string as "Sun, 6 Dec 2026" (en-MY locale). */
export function formatPickupDate(pickupDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(pickupDate);
  if (!match) return pickupDate;
  const [, year, month, day] = match;
  // Parsed in local time to avoid timezone shifting of the calendar date.
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return enMY({
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Format a HH:MM string as "2:30 pm" (en-MY locale, 12-hour clock). */
export function formatPickupTime(pickupTime: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(pickupTime);
  if (!match) return pickupTime;
  const [, hours, minutes] = match;
  const date = new Date(2000, 0, 1, Number(hours), Number(minutes));
  return enMY({
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Combine pickup date and time: "Sun, 6 Dec 2026 at 2:30 pm".
 * Returns just the date or just the time when one is missing, and ""
 * when neither is present.
 */
export function formatPickup(
  pickupDate?: string | null,
  pickupTime?: string | null,
): string {
  const date = pickupDate ? formatPickupDate(pickupDate) : "";
  const time = pickupTime ? formatPickupTime(pickupTime) : "";
  if (date && time) return `${date} at ${time}`;
  return date || time;
}
