/**
 * Public quote form endpoints. Authenticated by the secret form_token in
 * the URL (the same token embedded in the Telegram broadcast message).
 * GET returns only this row's status; POST saves the shop's answer.
 */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { quotes, requestShops, requests, shops } from "@/db/schema";
import { jsonError, readJson } from "@/lib/api";
import {
  alertOwner,
  requestLink,
} from "@/lib/owner-alert";
import { renderTemplateFromDb } from "@/lib/template-resolver";
import { safeTelegramError, sendMessage } from "@/lib/telegram";

type Params = { params: Promise<{ token: string }> };

type FormRow = {
  linkId: number;
  requestId: number;
  requestStatus: string;
  makeName: string;
  modelName: string;
  year: number;
  partText: string | null;
  note: string | null;
  shopId: number;
  shopName: string;
  telegramChatId: number | null;
};

async function lookupForm(token: string): Promise<FormRow | null> {
  const row = (
    await db
      .select({
        linkId: requestShops.id,
        requestId: requests.id,
        requestStatus: requests.status,
        makeName: requests.makeName,
        modelName: requests.modelName,
        year: requests.year,
        partText: requests.partText,
        note: requests.note,
        shopId: shops.id,
        shopName: shops.name,
        telegramChatId: shops.telegramChatId,
      })
      .from(requestShops)
      .innerJoin(requests, eq(requestShops.requestId, requests.id))
      .innerJoin(shops, eq(requestShops.shopId, shops.id))
      .where(eq(requestShops.formToken, token))
  )[0];
  return row ?? null;
}

export async function GET(_request: Request, { params }: Params) {
  const { token } = await params;
  const form = await lookupForm(token);
  if (!form) return jsonError("This form link is not valid.", 404);
  return Response.json({ status: form.requestStatus });
}

export async function POST(request: Request, { params }: Params) {
  const { token } = await params;
  const form = await lookupForm(token);
  if (!form) return jsonError("This form link is not valid.", 404);
  if (form.requestStatus !== "open") {
    return jsonError(
      "This request is already ordered or closed. No further quotes are accepted.",
      409,
    );
  }

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request body.");

  const answer = body.answer;
  if (answer !== "in_stock" && answer !== "no_stock") {
    return jsonError('answer must be "in_stock" or "no_stock".');
  }

  const conditionNote =
    typeof body.conditionNote === "string" && body.conditionNote.trim().length > 0
      ? body.conditionNote.trim()
      : null;
  const pickupNote =
    typeof body.pickupNote === "string" && body.pickupNote.trim().length > 0
      ? body.pickupNote.trim()
      : null;

  let priceSen: number | null = null;
  if (answer === "in_stock") {
    const price = body.price;
    if (
      typeof price !== "string" ||
      !/^\d+(\.\d{1,2})?$/.test(price) ||
      Number(price) <= 0
    ) {
      return jsonError(
        "Enter a valid price in RM (for example 180 or 180.50).",
        400,
      );
    }
    priceSen = Math.round(Number(price) * 100);
  }

  // One quote per shop per request: update when one already exists.
  const existing = (
    await db
      .select({ id: quotes.id })
      .from(quotes)
      .where(
        and(
          eq(quotes.requestId, form.requestId),
          eq(quotes.shopId, form.shopId),
        ),
      )
  )[0];

  const rawText =
    answer === "in_stock"
      ? `In stock — RM ${Number(body.price).toFixed(2)}`
      : "No stock";
  const quoteValues = {
    requestId: form.requestId,
    shopId: form.shopId,
    priceSen,
    rawText,
    conditionNote,
    pickupNote,
  };

  if (existing) {
    await db.update(quotes).set(quoteValues).where(eq(quotes.id, existing.id));
  } else {
    await db.insert(quotes).values(quoteValues);
  }

  const newStatus = answer === "in_stock" ? "form_quoted" : "no_stock";
  await db
    .update(requestShops)
    .set({ status: newStatus, submittedAt: new Date() })
    .where(eq(requestShops.id, form.linkId));

  // Owner alert (template based; falls back to logging when the owner
  // chat isn't connected yet).
  const link = requestLink(process.env.APP_URL, form.requestId);
  if (answer === "in_stock") {
    await alertOwner(db, "shop_reply", "owner_quote", {
      shop: form.shopName,
      price: `RM ${Number(body.price).toFixed(2)}`,
      car: form.makeName.toLowerCase(),
      model: form.modelName.toLowerCase(),
      year: String(form.year),
      part: (form.partText ?? "").toLowerCase(),
      reply: rawText,
      link,
    });
  } else {
    await alertOwner(db, "shop_reply", "owner_no_stock", {
      shop: form.shopName,
      car: form.makeName.toLowerCase(),
      model: form.modelName.toLowerCase(),
      year: String(form.year),
      part: (form.partText ?? "").toLowerCase(),
      link,
    });
  }

  // Best-effort confirmation to the shop's Telegram; never fail the form.
  if (form.telegramChatId !== null) {
    try {
      const text = await renderTemplateFromDb(db, "form_confirm", {
        shop: form.shopName,
        price: `RM ${Number(body.price).toFixed(2)}`,
        car: form.makeName.toLowerCase(),
        model: form.modelName.toLowerCase(),
        year: String(form.year),
        part: (form.partText ?? "").toLowerCase(),
      });
      await sendMessage(form.telegramChatId, text);
    } catch (e) {
      console.error(
        "[quote-form] shop confirmation failed:",
        safeTelegramError(e),
      );
    }
  }

  return Response.json({ ok: true, status: newStatus });
}
