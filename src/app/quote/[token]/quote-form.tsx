"use client";

import { useState } from "react";

export default function QuoteForm({
  token,
  shopName,
  car,
  part,
  note,
}: {
  token: string;
  shopName: string;
  car: string;
  part: string;
  note: string | null;
}) {
  const [answer, setAnswer] = useState<"in_stock" | "no_stock" | null>(null);
  const [price, setPrice] = useState("");
  const [conditionNote, setConditionNote] = useState("");
  const [pickupNote, setPickupNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (answer === null) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/quote/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer,
          ...(answer === "in_stock"
            ? {
                price,
                conditionNote: conditionNote || null,
                pickupNote: pickupNote || null,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(
          (data as { error?: string } | null)?.error ??
            "Submission failed. Please try again.",
        );
        return;
      }
      setDone(true);
    } catch {
      setError("Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none";

  if (done) {
    return (
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 text-center">
        <p className="text-3xl">✅</p>
        <h1 className="mt-2 text-lg font-semibold">Terima kasih!</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your reply has been received. PartsPantas will contact you if the
          quote is chosen.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8"
    >
      <h1 className="text-lg font-semibold">Part request</h1>
      <p className="mt-1 text-sm text-slate-600">For {shopName}</p>

      <dl className="mt-5 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm">
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-slate-500">Car</dt>
          <dd className="font-medium">{car}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-slate-500">Part</dt>
          <dd className="font-medium">{part}</dd>
        </div>
        {note && (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">Note</dt>
            <dd>{note}</dd>
          </div>
        )}
      </dl>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setAnswer("in_stock")}
          className={`rounded-md border px-4 py-3 text-sm font-medium ${
            answer === "in_stock"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 hover:bg-slate-50"
          }`}
        >
          In stock
        </button>
        <button
          type="button"
          onClick={() => setAnswer("no_stock")}
          className={`rounded-md border px-4 py-3 text-sm font-medium ${
            answer === "no_stock"
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-300 hover:bg-slate-50"
          }`}
        >
          No stock
        </button>
      </div>

      {answer === "in_stock" && (
        <div className="mt-5">
          <label htmlFor="q-price" className="block text-sm font-medium text-slate-700">
            Price (RM)
          </label>
          <input
            id="q-price"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="180 or 180.50"
            required
            className={inputClass}
          />

          <label
            htmlFor="q-condition"
            className="mt-4 block text-sm font-medium text-slate-700"
          >
            Condition note{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="q-condition"
            value={conditionNote}
            onChange={(e) => setConditionNote(e.target.value)}
            placeholder="New / used / original"
            className={inputClass}
          />

          <label
            htmlFor="q-pickup"
            className="mt-4 block text-sm font-medium text-slate-700"
          >
            Pickup note{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="q-pickup"
            value={pickupNote}
            onChange={(e) => setPickupNote(e.target.value)}
            placeholder="Pickup times or location"
            className={inputClass}
          />
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={answer === null || submitting}
        className="mt-6 w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {submitting ? "Submitting…" : "Submit reply"}
      </button>
    </form>
  );
}
