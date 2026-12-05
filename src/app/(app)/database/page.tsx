"use client";

import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/modal";
import { apiRequest } from "@/lib/client-api";

type Counts = Record<string, number>;

export default function DatabasePage() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);

  const dbType = (() => {
    const url = process.env.DATABASE_URL ?? "";
    if (!url || url.startsWith("file:")) return "Local SQLite file";
    return `Turso (${url.replace(/^libsql:\/\//, "").split("/")[0]})`;
  })();

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<{ counts: Counts }>("/api/settings/db-reset");
      setCounts(data.counts);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load counts.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function cleanSeed() {
    setResetting(true);
    setError(null);
    try {
      await apiRequest("/api/settings/db-reset", {
        method: "POST",
        body: JSON.stringify({ confirm: confirmText }),
      });
      setDialogOpen(false);
      setConfirmText("");
      setNotice("Clean seed complete.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Clean seed failed.");
    } finally {
      setResetting(false);
    }
  }

  const tableLabels: Record<string, string> = {
    messages: "Messages",
    quotes: "Quotes",
    request_shops: "Request ↔ shops",
    requests: "Requests",
    shops: "Shops",
    shop_categories: "Shop categories",
    parts: "Parts",
    car_models: "Car models",
    car_makes: "Car makes",
    categories: "Categories",
    message_templates: "Message templates",
    settings: "Settings",
  };

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Database</h1>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Connection</h2>
        <p className="mt-2 text-sm text-slate-600">
          Type: <span className="font-medium">{dbType}</span>
        </p>
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Row counts</h2>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        {notice && <p className="mt-2 text-sm text-green-700">{notice}</p>}
        {counts ? (
          <table className="mt-3 w-full max-w-sm text-sm">
            <tbody>
              {Object.entries(tableLabels).map(([key, label]) => (
                <tr key={key} className="border-b border-slate-100 last:border-b-0">
                  <td className="py-1.5 text-slate-600">{label}</td>
                  <td className="py-1.5 text-right font-medium">{counts[key] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          !error && <p className="mt-2 text-sm text-slate-500">Loading…</p>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Clean seed</h2>
        <p className="mt-2 text-sm text-slate-600">
          Deletes all requests, quotes, messages, shops, cars, models, parts
          and categories, resets the ID counters, and re-seeds the fake
          sample data. Templates and settings are kept.
        </p>
        <button
          type="button"
          onClick={() => {
            setConfirmText("");
            setDialogOpen(true);
          }}
          className="mt-4 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Clean seed
        </button>
      </section>

      {dialogOpen && (
        <Modal title="Clean seed" onClose={() => setDialogOpen(false)}>
          <p className="text-sm text-slate-700">
            This deletes <strong>all</strong> requests, quotes, messages,
            shops, cars, models, parts and categories. Type{" "}
            <strong>RESET</strong> to confirm.
          </p>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            autoFocus
            className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
          />
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDialogOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={cleanSeed}
              disabled={resetting || confirmText !== "RESET"}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
            >
              {resetting ? "Resetting…" : "Reset database"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
