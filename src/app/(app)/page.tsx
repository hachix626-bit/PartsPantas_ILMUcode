"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import NewRequestDialog from "./new-request-dialog";
import { apiRequest } from "@/lib/client-api";

type RequestRow = {
  id: number;
  makeName: string;
  modelName: string;
  year: number;
  partText: string | null;
  status: string;
  createdAt: string;
};

const statusStyles: Record<string, string> = {
  open: "bg-blue-100 text-blue-800",
  ordered: "bg-green-100 text-green-800",
  closed: "bg-slate-200 text-slate-600",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DashboardPage() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  async function load() {
    try {
      setRows(await apiRequest<RequestRow[]>("/api/requests"));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load requests.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          New request
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
              <th className="px-4 py-2.5 font-medium">Car</th>
              <th className="px-4 py-2.5 font-medium">Part</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Created</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No requests yet. Click “New request” to send one to shops.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-4 py-2.5">
                    <span className="capitalize">{r.makeName}</span> {r.modelName}{" "}
                    <span className="text-slate-500">{r.year}</span>
                  </td>
                  <td className="px-4 py-2.5">{r.partText ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        statusStyles[r.status] ?? "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {formatDate(r.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={`/requests/${r.id}`}
                      className="text-slate-600 underline hover:text-slate-900"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {dialogOpen && (
        <NewRequestDialog
          onClose={() => {
            setDialogOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}
