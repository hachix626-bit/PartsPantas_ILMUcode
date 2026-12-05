"use client";

import { useState } from "react";
import DataTable from "@/components/data-table";
import Modal from "@/components/modal";
import { apiRequest, useList } from "@/lib/client-api";

type Make = { id: number; name: string };
type Model = {
  id: number;
  makeId: number;
  name: string;
  yearFrom: number;
  yearTo: number;
};

export default function CarsPage() {
  const makes = useList<Make>("/api/cars");
  const models = useList<Model>("/api/models");
  const [selected, setSelected] = useState<Make | null>(null);

  // Make modal state
  const [makeModal, setMakeModal] = useState<
    { mode: "add" } | { mode: "edit"; make: Make } | null
  >(null);
  const [makeName, setMakeName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete confirmation state
  const [deleting, setDeleting] = useState<Make | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function submitMake(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const isEdit = makeModal?.mode === "edit";
      await apiRequest(
        isEdit ? `/api/makes/${makeModal.make.id}` : "/api/cars",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({ name: makeName }),
        },
      );
      setMakeModal(null);
      await makes.refresh();
      if (selected) await models.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setSaving(true);
    setDeleteError(null);
    try {
      await apiRequest(`/api/makes/${deleting.id}`, { method: "DELETE" });
      if (selected?.id === deleting.id) setSelected(null);
      setDeleting(null);
      await makes.refresh();
      await models.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete.");
    } finally {
      setSaving(false);
    }
  }

  const selectedModels = selected
    ? models.rows.filter((m) => m.makeId === selected.id)
    : [];

  return (
    <div className="space-y-8">
      <DataTable
        title="Car makes"
        columns={[
          { header: "Name", render: (m) => m.name },
          {
            header: "Models",
            render: (m) => (
              <button
                type="button"
                onClick={() => setSelected(m)}
                className="text-slate-600 underline hover:text-slate-900"
              >
                View models
              </button>
            ),
          },
        ]}
        rows={makes.rows}
        error={makes.error ?? (deleteError && !deleting ? deleteError : null)}
        onAdd={() => {
          setMakeName("");
          setFormError(null);
          setMakeModal({ mode: "add" });
        }}
        onEdit={(m) => {
          setMakeName(m.name);
          setFormError(null);
          setMakeModal({ mode: "edit", make: m });
        }}
        onDelete={(m) => {
          setDeleteError(null);
          setDeleting(m);
        }}
      />

      {selected && (
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">
              Models — {selected.name}
            </h2>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              Clear selection
            </button>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {selectedModels.length} model{selectedModels.length === 1 ? "" : "s"}
            . Add, edit and delete models on the Models page.
          </p>
          {selectedModels.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {selectedModels.map((m) => (
                <li
                  key={m.id}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm"
                >
                  {m.name}{" "}
                  <span className="text-slate-500">
                    ({m.yearFrom}–{m.yearTo})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {makeModal && (
        <Modal
          title={makeModal.mode === "add" ? "Add make" : "Edit make"}
          onClose={() => setMakeModal(null)}
        >
          <form onSubmit={submitMake}>
            <label
              htmlFor="make-name"
              className="block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="make-name"
              value={makeName}
              onChange={(e) => setMakeName(e.target.value)}
              autoFocus
              required
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            {formError && (
              <p className="mt-3 text-sm text-red-600">{formError}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMakeModal(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal title="Delete make" onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-700">
            Delete make <strong>{deleting.name}</strong>?
          </p>
          {deleteError && (
            <p className="mt-3 text-sm text-red-600">{deleteError}</p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={saving}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
            >
              {saving ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
