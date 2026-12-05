/**
 * Telegram Bot API client — plain fetch, no bot framework.
 *
 * All calls go to https://api.telegram.org/bot<TOKEN>/<method>.
 */
import { renderTemplateFromDb } from "@/lib/template-resolver";
import type { Db } from "@/db";

const API_BASE = "https://api.telegram.org/bot";

function token(): string {
  const value = process.env.TELEGRAM_BOT_TOKEN;
  if (!value) {
    throw new Error("TELEGRAM_BOT_TOKEN is not set.");
  }
  return value;
}

type TelegramResponse<T> = {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
};

async function call<T>(method: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = (await res.json().catch(() => null)) as TelegramResponse<T> | null;
  if (!data) {
    throw new Error(`Telegram ${method}: invalid response (HTTP ${res.status})`);
  }
  if (!data.ok) {
    throw new Error(
      `Telegram ${method} failed (${data.error_code ?? res.status}): ${data.description ?? "unknown error"}`,
    );
  }
  return data.result as T;
}

export type InlineKeyboard = {
  inline_keyboard: { text: string; callback_data: string }[][];
};

export type SentMessage = {
  message_id: number;
  chat: { id: number };
  date: number;
  text?: string;
};

export async function sendMessage(
  chatId: number,
  text: string,
  options?: {
    replyToMessageId?: number;
    replyMarkup?: InlineKeyboard;
  },
): Promise<SentMessage> {
  return call<SentMessage>("sendMessage", {
    chat_id: chatId,
    text,
    ...(options?.replyToMessageId !== undefined
      ? { reply_to_message_id: options.replyToMessageId }
      : {}),
    ...(options?.replyMarkup
      ? { reply_markup: options.replyMarkup }
      : {}),
  });
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string,
): Promise<void> {
  await call("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  });
}

export async function setWebhook(
  url: string,
  secretToken: string,
): Promise<void> {
  await call("setWebhook", {
    url,
    secret_token: secretToken,
    allowed_updates: ["message", "callback_query"],
  });
}

export async function getMe(): Promise<{
  id: number;
  username: string;
  first_name: string;
}> {
  return call("getMe");
}

export type WebhookInfo = {
  url: string;
  has_custom_certificate: boolean;
  pending_update_count: number;
  last_error_message?: string;
  last_error_date?: number;
  max_connections?: number;
};

export async function getWebhookInfo(): Promise<WebhookInfo> {
  return call("getWebhookInfo");
}

export async function deleteWebhook(): Promise<void> {
  await call("deleteWebhook");
}

/** Strip the bot token from any error text before showing or logging it. */
export function safeTelegramError(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (botToken && message.includes(botToken)) {
    return message.replaceAll(botToken, "***");
  }
  return message;
}

/** Render a template by key from the DB (falling back to spec 1.8 defaults). */
export async function sendTemplate(
  db: Db,
  chatId: number,
  key: Parameters<typeof renderTemplateFromDb>[1],
  values: Record<string, string | null | undefined>,
  options?: { replyToMessageId?: number },
): Promise<SentMessage> {
  const text = await renderTemplateFromDb(db, key, values);
  return sendMessage(chatId, text, {
    replyToMessageId: options?.replyToMessageId,
  });
}
