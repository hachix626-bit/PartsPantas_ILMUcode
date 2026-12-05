"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "@/lib/client-api";
import { formatPrice, formatPickup } from "@/lib/templates";
import Modal from "@/components/modal";

type ThreadMessage = {
  id: number;
  shopId: number;
  shopName: string;
  direction: string;
  text: string;
  telegramMessageId: number | null;
  createdAt: string;
};

type RequestDetail = {
  request: {
    id: number;
    makeName: string;
    modelName: string;
    year: number;
    partText: string | null;
    note: string | null;
    status: string;
    createdAt: string;
    pickupDate: string | null;
    pickupTime: string | null;
  };
  shops: {
    id: number;
    shopId: number;
    shopName: string;
    status: string;
    formToken: string;
    submittedAt: string | null;
  }[];
  quotes: {
    id: number;
    shopId: number;
    shopName: string;
    priceSen: number | null;
    rawText: string;
    conditionNote: string | null;
    pickupNote: string | null;
    isChosen: boolean;
    createdAt: string;
  }[];
  messages: ThreadMessage[];
};

const shopStatusStyles: Record<string, string> = {
  sent: "bg-slate-100 text-slate-600",
  opened: "bg-blue-100 text-blue-800",
  quoted: "bg-green-100 text-green-800",
  form_quoted: "bg-green-100 text-green-800",
  no_stock: "bg-red-100 text-red-700",
  failed: "bg-red-100 text-red-700",
};

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [data, setData] = useState<RequestDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replyShopId, setReplyShopId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);

  // Order dialog state
  const [choosing, setChoosing] = useState<RequestDetail["quotes"][number] | null>(null);
  const [pickupDate, setPickupDate] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const d = await apiRequest<RequestDetail>(`/api/requests/${id}`);
      setData(d);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load request.");
    }
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!data || replyShopId === null) return;
    setSending(true);
    setSendError(null);
    setSendNotice(null);
    try {
      await apiRequest(`/api/requests/${data.request.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ shopId: replyShopId, text: replyText }),
      });
      setReplyText("");
      setSendNotice("Message sent.");
      await load();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Failed to send.");
    } finally {
      setSending(false);
    }
  }

  async function confirmOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !choosing) return;
    setOrdering(true);
    setOrderError(null);
    try {
      await apiRequest(`/api/requests/${data.request.id}/order`, {
        method: "POST",
        body: JSON.stringify({
          quoteId: choosing.id,
          pickupDate: pickupDate || null,
          pickupTime: pickupTime || null,
        }),
      });
      setChoosing(null);
      setPickupDate("");
      setPickupTime("");
      await load();
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Failed to order.");
    } finally {
      setOrdering(false);
    }
  }

  if (error) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Request</h1>
        <p className="mt-4 text-sm text-red-600">{error}</p>
        <Link href="/" className="mt-4 inline-block text-sm underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-slate-500">Loading…</p>;
  }

  const { request } = data;
  const noStockShops = data.shops.filter((s) => s.status === "no_stock");
  const failedShops = data.shops.filter((s) => s.status === "failed");
  const pendingShops = data.shops.filter(
    (s) => !["quoted", "form_quoted", "no_stock", "failed"].includes(s.status),
  );
  const sortedQuotes = [...data.quotes].sort(
    (a, b) => (a.priceSen ?? Infinity) - (b.priceSen ?? Infinity),
  );
  const cheapest = sortedQuotes.find((q) => q.priceSen !== null);

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            <span className="capitalize">{request.makeName}</span>{" "}
            {request.modelName} {request.year}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {request.partText} · requested{" "}
            {new Date(request.createdAt).toLocaleString("en-MY")}
          </p>
          {request.note && (
            <p className="mt-1 text-sm text-slate-500">Note: {request.note}</p>
          )}
        </div>
        <Link href="/" className="text-sm underline text-slate-600 hover:text-slate-900">
          Back
        </Link>
      </div>

      {/* Pickup info banner after ordering */}
      {request.status === "ordered" && (
        <section className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4">
          <p className="text-sm font-medium text-green-900">
            Order placed
            {cheapest && cheapest.isChosen
              ? ` — ${cheapest.shopName} at ${formatPrice(cheapest.priceSen ?? 0)}`
              : ""}
            {request.pickupDate || request.pickupTime
              ? ` · Pickup: ${formatPickup(request.pickupDate, request.pickupTime) || "—"}`
              : ""}
          </p>
        </section>
      )}

      {/* Quotes comparison */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">
          Quotes ({sortedQuotes.length})
        </h2>
        <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="px-4 py-2.5 font-medium">Shop</th>
                <th className="px-4 py-2.5 font-medium">Price</th>
                <th className="px-4 py-2.5 font-medium">Message</th>
                <th className="px-4 py-2.5 font-medium">Condition</th>
                <th className="px-4 py-2.5 font-medium">Pickup</th>
                {request.status === "open" && (
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {sortedQuotes.length === 0 ? (
                <tr>
                  <td colSpan={request.status === "open" ? 6 : 5} className="px-4 py-6 text-center text-slate-500">
                    No quotes yet — the table updates automatically as shops reply.
                  </td>
                </tr>
              ) : (
                sortedQuotes.map((q) => {
                  const isCheapest = cheapest !== undefined && q.id === cheapest.id;
                  return (
                    <tr
                      key={q.id}
                      className={`border-b border-slate-100 last:border-b-0 ${
                        isCheapest ? "bg-green-50" : ""
                      }`}
                    >
                      <td className="px-4 py-2.5">
                        {q.shopName}
                        {isCheapest && (
                          <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                            Cheapest
                          </span>
                        )}
                        {q.isChosen && (
                          <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
                            Chosen
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-medium">
                        {q.priceSen !== null ? formatPrice(q.priceSen) : "—"}
                      </td>
                      <td className="max-w-xs px-4 py-2.5">
                        <span className="line-clamp-2 text-slate-700">
                          {q.rawText}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {q.conditionNote ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {q.pickupNote ?? "—"}
                      </td>
                      {request.status === "open" && (
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setOrderError(null);
                              setChoosing(q);
                            }}
                            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                          >
                            Choose
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* No stock */}
      {noStockShops.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">No stock</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {noStockShops.map((s) => (
              <li
                key={s.id}
                className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-700"
              >
                {s.shopName}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Shops without a reply yet — amber */}
      {pendingShops.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Waiting for reply</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {pendingShops.map((s) => (
              <li
                key={s.id}
                className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm text-amber-800"
              >
                {s.shopName}
                <span
                  className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                    shopStatusStyles[s.status] ?? ""
                  }`}
                >
                  {s.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Chat threads */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Chat</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {data.shops.map((s) => {
            const thread = data.messages.filter((m) => m.shopId === s.shopId);
            return (
              <div
                key={s.id}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <h3 className="text-sm font-semibold">{s.shopName}</h3>
                <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
                  {thread.length === 0 ? (
                    <p className="text-xs text-slate-400">No messages yet.</p>
                  ) : (
                    thread.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-md px-3 py-2 text-sm ${
                          m.direction === "out"
                            ? "bg-slate-100 text-slate-800"
                            : "bg-blue-50 text-slate-800"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {m.direction === "out" ? "You" : s.shopName} ·{" "}
                          {new Date(m.createdAt).toLocaleTimeString("en-MY", {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={sendReply} className="mt-3">
                  <div className="flex gap-2">
                    <input
                      value={replyShopId === s.shopId ? replyText : ""}
                      onChange={(e) => {
                        setReplyShopId(s.shopId);
                        setReplyText(e.target.value);
                      }}
                      placeholder={`Reply to ${s.shopName}…`}
                      disabled={s.status === "failed"}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                    />
                    <button
                      type="submit"
                      disabled={
                        sending ||
                        replyShopId !== s.shopId ||
                        replyText.trim().length === 0 ||
                        s.status === "failed"
                      }
                      className="shrink-0 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      Send
                    </button>
                  </div>
                </form>
                {sendError && replyShopId === s.shopId && (
                  <p className="mt-2 text-xs text-red-600">{sendError}</p>
                )}
                {sendNotice && replyShopId === s.shopId && (
                  <p className="mt-2 text-xs text-green-700">{sendNotice}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Failed sends */}
      {failedShops.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Failed to send</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {failedShops.map((s) => (
              <li
                key={s.id}
                className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-700"
              >
                {s.shopName}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Order confirm dialog */}
      {choosing && (
        <Modal title="Choose this quote" onClose={() => setChoosing(null)}>
          <p className="text-sm text-slate-700">
            Choose <strong>{choosing.shopName}</strong> at{" "}
            <strong>
              {choosing.priceSen !== null
                ? formatPrice(choosing.priceSen)
                : "no price"}
            </strong>
            ?
          </p>

          <form onSubmit={confirmOrder}>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pickup-date"
                  className="block text-sm font-medium text-slate-700"
                >
                  Pickup date{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input
                  id="pickup-date"
                  type="date"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="pickup-time"
                  className="block text-sm font-medium text-slate-700"
                >
                  Pickup time{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input
                  id="pickup-time"
                  type="time"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            {orderError && (
              <p className="mt-3 text-sm text-red-600">{orderError}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChoosing(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={ordering}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {ordering ? "Placing order…" : "Confirm order"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
