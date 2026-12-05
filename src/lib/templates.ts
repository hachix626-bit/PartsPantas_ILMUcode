/**
 * Message templates (default wording) — spec 1.8.
 *
 * Each template can be edited in the app; a missing row in the
 * message_templates table means "use the default text" from here.
 *
 * Placeholders are written as {name}. Text inside [[ ... ]] is only sent
 * when every placeholder inside it has a value.
 */

export const TEMPLATE_KEYS = [
  "request",
  "no_stock_button",
  "no_stock_thanks",
  "order_confirm",
  "shop_joined",
  "invalid_join",
  "not_partner",
  "unmatched_reply",
  "form_confirm",
  "owner_connected",
  "owner_quote",
  "owner_reply",
  "owner_no_stock",
  "owner_order",
] as const;

export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

export const DEFAULT_TEMPLATES: Record<TemplateKey, string> = {
  request:
    "Salam boss. {car} {model} {year}, {part}. Ada stok? Berapa harga? Reply to this message with your price." +
    "[[\nOr submit it here: {form_url}]][[\nNote: {note}]]",
  no_stock_button: "Tiada stok / No stock",
  no_stock_thanks: "Noted, terima kasih.",
  order_confirm:
    "Order confirmed: {car} {model} {year}, {part} at {price}.[[\nPickup: {pickup}]]\nTerima kasih!",
  shop_joined: "Terima kasih! {shop} is now connected.",
  invalid_join:
    "Sorry, this join link is not valid. Please ask PartsPantas for a new link.",
  not_partner:
    "Sorry, this bot is for PartsPantas partner shops only. If you are a partner shop, please use your personal join link.",
  unmatched_reply:
    "Noted, terima kasih. But I could not match this to an open request — please use Reply on the request message, or wait for a new request.",
  form_confirm:
    "Terima kasih {shop}! Your price of {price} for {car} {model} {year}, {part} has been received.",
  owner_connected:
    "Hi {owner}! You'll now get PartsPantas alerts here when shops reply and when orders are confirmed.",
  owner_quote:
    '💰 {shop} quoted {price}\n{car} {model} {year}, {part}\n"{reply}"[[\n{link}]]',
  owner_reply:
    '💬 {shop} replied about {car} {model} {year}, {part}:\n"{reply}"[[\n{link}]]',
  owner_no_stock:
    "❌ {shop} has no stock for {car} {model} {year}, {part}.[[\n{link}]]",
  owner_order:
    "✅ Order confirmed with {shop}: {car} {model} {year}, {part} at {price}.[[\nPickup: {pickup}]][[\n{link}]]",
};

const PLACEHOLDER_RE = /\{([a-z_]+)\}/g;
const CONDITIONAL_RE = /\[\[([\s\S]*?)\]\]/g;

/**
 * Render a template body with the given placeholder values.
 *
 * Every {name} whose value is missing (undefined, null or empty string) is
 * removed. A [[ ... ]] block is kept only when every placeholder inside it
 * has a value; otherwise the whole block (including surrounding whitespace
 * within the block) is dropped.
 */
export function renderTemplate(
  body: string,
  values: Record<string, string | null | undefined>,
): string {
  const hasValue = (name: string) => {
    const value = values[name];
    return value !== undefined && value !== null && value !== "";
  };

  let text = body.replace(CONDITIONAL_RE, (_, block: string) => {
    const names = [...block.matchAll(PLACEHOLDER_RE)].map((m) => m[1]);
    if (!names.every(hasValue)) return "";
    return block.replace(PLACEHOLDER_RE, (match, name: string) =>
      hasValue(name) ? (values[name] as string) : match,
    );
  });

  text = text.replace(PLACEHOLDER_RE, (match, name: string) =>
    hasValue(name) ? (values[name] as string) : "",
  );

  return text;
}
