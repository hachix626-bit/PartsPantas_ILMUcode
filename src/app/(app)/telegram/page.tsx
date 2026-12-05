"use client";

import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { apiRequest } from "@/lib/client-api";

type Status = {
  env: {
    botToken: boolean;
    botUsername: boolean;
    webhookSecret: boolean;
    appUrl: boolean;
  };
  expectedWebhookUrl: string | null;
  bot?: { id: number; username: string; first_name: string };
  botError?: string;
  webhook?: {
    url: string;
    pending_update_count: number;
    last_error_message?: string;
    last_error_date?: number;
  };
  webhookError?: string;
};

const envLabels: { key: keyof Status["env"]; label: string }[] = [
  { key: "botToken", label: "TELEGRAM_BOT_TOKEN" },
  { key: "botUsername", label: "TELEGRAM_BOT_USERNAME" },
  { key: "webhookSecret", label: "TELEGRAM_WEBHOOK_SECRET" },
  { key: "appUrl", label: "APP_URL" },
];

type OwnerStatus = {
  connected: boolean;
  ownerName: string | null;
  alertShopReply: boolean;
  alertOrder: boolean;
  pendingLink: string | null;
  botUsername: string | null;
};

export default function TelegramPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  // Owner alerts state
  const [owner, setOwner] = useState<OwnerStatus | null>(null);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const [ownerNotice, setOwnerNotice] = useState<string | null>(null);
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerBusy, setOwnerBusy] = useState(false);

  const loadOwner = useCallback(async () => {
    try {
      setOwner(await apiRequest<OwnerStatus>("/api/telegram/owner"));
      setOwnerError(null);
    } catch (e) {
      setOwnerError(e instanceof Error ? e.message : "Failed to load.");
    }
  }, []);

  useEffect(() => {
    loadOwner();
  }, [loadOwner]);

  async function ownerAction(body: Record<string, unknown>, label: string) {
    setOwnerBusy(true);
    setOwnerError(null);
    setOwnerNotice(null);
    try {
      await apiRequest("/api/telegram/owner", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setOwnerNotice(label);
      await loadOwner();
    } catch (e) {
      setOwnerError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setOwnerBusy(false);
    }
  }

  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest<Status>("/api/telegram/webhook");
      setStatus(data);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load status.");
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function runAction(action: "set" | "reset" | "remove", label: string) {
    setActing(true);
    setActionError(null);
    setNotice(null);
    try {
      await apiRequest("/api/telegram/webhook", {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      setNotice(label);
      await refresh();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setActing(false);
    }
  }

  const hasToken = status?.env.botToken;
  const webhook = status?.webhook;
  const isSet = !!webhook?.url;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Telegram</h1>
        <button
          type="button"
          onClick={refresh}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      {loadError && <p className="mt-4 text-sm text-red-600">{loadError}</p>}
      {notice && <p className="mt-4 text-sm text-green-700">{notice}</p>}
      {actionError && <p className="mt-4 text-sm text-red-600">{actionError}</p>}

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Environment</h2>
        <ul className="mt-3 grid max-w-md grid-cols-2 gap-2 text-sm">
          {envLabels.map(({ key, label }) => (
            <li key={key} className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  status?.env[key] ? "bg-green-500" : "bg-red-400"
                }`}
              />
              <span className="font-mono text-xs">{label}</span>
              <span className="text-slate-500">
                {status ? (status.env[key] ? "set" : "not set") : "…"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Bot</h2>
        {status?.bot ? (
          <p className="mt-2 text-sm">
            Connected as{" "}
            <strong>
              {status.bot.first_name} (@{status.bot.username})
            </strong>
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-500">
            {status?.botError ??
              (hasToken
                ? "Loading…"
                : "Set TELEGRAM_BOT_TOKEN to connect the bot.")}
          </p>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Webhook</h2>
        {status?.webhookError ? (
          <p className="mt-2 text-sm text-amber-700">
            Could not reach Telegram: {status.webhookError}
          </p>
        ) : (
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-40 shrink-0 text-slate-500">Current URL</dt>
              <dd className="break-all">
                {webhook?.url ? (
                  <span className="font-mono text-xs">{webhook.url}</span>
                ) : (
                  "— not set"
                )}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-40 shrink-0 text-slate-500">Expected URL</dt>
              <dd className="break-all">
                {status?.expectedWebhookUrl ? (
                  <span className="font-mono text-xs">
                    {status.expectedWebhookUrl}
                  </span>
                ) : (
                  "APP_URL not set"
                )}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-40 shrink-0 text-slate-500">Pending updates</dt>
              <dd>{webhook?.pending_update_count ?? "—"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-40 shrink-0 text-slate-500">Last error</dt>
              <dd className="break-all">
                {webhook?.last_error_message ? (
                  <span className="text-red-600">
                    {webhook.last_error_message}
                    {webhook.last_error_date
                      ? ` (${new Date(webhook.last_error_date).toLocaleString()})`
                      : ""}
                  </span>
                ) : (
                  "none"
                )}
              </dd>
            </div>
          </dl>
        )}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            disabled={!hasToken || acting}
            onClick={() => runAction("set", "Webhook set.")}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Set webhook
          </button>
          <button
            type="button"
            disabled={!hasToken || acting || !isSet}
            onClick={() => runAction("reset", "Webhook reset.")}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
          >
            Reset webhook
          </button>
          <button
            type="button"
            disabled={!hasToken || acting || !isSet}
            onClick={() => runAction("remove", "Webhook removed.")}
            className="rounded-md border border-red-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
        {isSet && webhook.url !== status?.expectedWebhookUrl && (
          <p className="mt-3 text-sm text-amber-700">
            The registered URL differs from the expected URL. Set the webhook
            to fix it.
          </p>
        )}
      </section>

      {/* Owner alerts */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Owner alerts</h2>
        {ownerError && <p className="mt-3 text-sm text-red-600">{ownerError}</p>}
        {ownerNotice && (
          <p className="mt-3 text-sm text-green-700">{ownerNotice}</p>
        )}

        <p className="mt-3 text-sm">
          Status:{" "}
          {owner === null ? (
            "…"
          ) : owner.connected ? (
            <span className="text-green-700">
              Connected{owner.ownerName ? ` — ${owner.ownerName}` : ""}
            </span>
          ) : (
            <span className="text-slate-500">Not connected</span>
          )}
        </p>

        {/* One-time connect link */}
        {!owner?.connected && (
          <div className="mt-4">
            <button
              type="button"
              disabled={ownerBusy}
              onClick={() =>
                ownerAction({ action: "create_link" }, "Link created.")
              }
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Create owner link
            </button>

            {owner?.pendingLink && (
              <div className="mt-4 rounded-md border border-slate-200 p-4">
                <p className="font-mono text-xs break-all">
                  {owner.pendingLink}
                </p>
                <div className="mt-3 flex justify-center">
                  <QRCodeSVG value={owner.pendingLink} size={140} />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard.writeText(owner.pendingLink!)
                  }
                  className="mt-3 w-full rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
                >
                  Copy link
                </button>
              </div>
            )}
          </div>
        )}

        {/* Toggles (only meaningful when connected) */}
        <div className="mt-4 space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={owner?.alertShopReply ?? false}
              disabled={ownerBusy || !owner?.connected}
              onChange={(e) =>
                ownerAction(
                  {
                    action: "toggle",
                    setting: "alert_shop_reply",
                    enabled: e.target.checked,
                  },
                  e.target.checked ? "Shop reply alerts on." : "Shop reply alerts off.",
                )
              }
              className="h-4 w-4"
            />
            Alert me when a shop replies (quotes and messages)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={owner?.alertOrder ?? false}
              disabled={ownerBusy || !owner?.connected}
              onChange={(e) =>
                ownerAction(
                  {
                    action: "toggle",
                    setting: "alert_order",
                    enabled: e.target.checked,
                  },
                  e.target.checked ? "Order alerts on." : "Order alerts off.",
                )
              }
              className="h-4 w-4"
            />
            Alert me when an order is placed
          </label>
        </div>

        {/* Phone number for records */}
        <div className="mt-4 max-w-xs">
          <label
            htmlFor="owner-phone"
            className="block text-sm font-medium text-slate-700"
          >
            Owner phone{" "}
            <span className="font-normal text-slate-500">
              (for your records only)
            </span>
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id="owner-phone"
              type="tel"
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            <button
              type="button"
              disabled={ownerBusy}
              onClick={() =>
                ownerAction(
                  { action: "save_phone", phone: ownerPhone },
                  "Phone saved.",
                )
              }
              className="shrink-0 rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={ownerBusy || !owner?.connected}
          onClick={() => ownerAction({ action: "test_alert" }, "Test alert sent.")}
          className="mt-4 rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
        >
          Send test alert
        </button>
      </section>
    </div>
  );
}
