"use client";

import { useState } from "react";
import DataTable from "@/components/data-table";
import Modal from "@/components/modal";
import { apiRequest, useList } from "@/lib/client-api";

type Make = { id: number; name: string };
type Model = {
  id: number;
  makeId: number;
  makeName: string;
  name: string;
  yearFrom: number;
  yearTo: number;
};

const emptyForm = { makeId: "", name: "", yearFrom: "2005", yearTo: "2026" };

export default function ModelsPage() {
  const models = useList<Model>("/api/models");
  const makes = useList<Make>("/api/cars");

  const [modal, setModal] = useState<
    { mode: "add" } | { mode: "edit"; model: Model } | null
  >(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Model | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const isEdit = modal?.mode === "edit";
      await apiRequest(
        isEdit ? `/api/models/${modal.model.id}` : "/api/models",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({
            makeId: Number(form.makeId),
            name: form.name,
            yearFrom: Number(form.yearFrom),
            yearTo: Number(form.yearTo),
          }),
        },
      );
      setModal(null);
      await models.refresh();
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
      await apiRequest(`/api/models/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await models.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none";

  return (
    <>
      <DataTable
        title="Car models"
        columns={[
          { header: "Make", render: (m) => m.makeName },
          { header: "Model", render: (m) => m.name },
          {
            header: "Years",
            render: (m) => `${m.yearFrom}–${m.yearTo}`,
          },
        ]}
        rows={models.rows}
        error={models.error ?? (deleteError && !deleting ? deleteError : null)}
        onAdd={() => {
          setForm({ ...emptyForm, makeId: makes.rows[0]?.id.toString() ?? "" });
          setFormError(null);
          setModal({ mode: "add" });
        }}
        onEdit={(m) => {
          setForm({
            makeId: m.makeId.toString(),
            name: m.name,
            yearFrom: m.yearFrom.toString(),
            yearTo: m.yearTo.toString(),
          });
          setFormError(null);
          setModal({ mode: "edit", model: m });
        }}
        onDelete={(m) => {
          setDeleteError(null);
          setDeleting(m);
        }}
      />

      {modal && (
        <Modal
          title={modal.mode === "add" ? "Add model" : "Edit model"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={submit}>
            <label
              htmlFor="model-make"
              className="block text-sm font-medium text-slate-700"
            >
              Make
            </label>
            <select
              id="model-make"
              value={form.makeId}
              onChange={(e) => setForm({ ...form, makeId: e.target.value })}
              required
              className={inputClass}
            >
              {makes.rows.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <label
              htmlFor="model-name"
              className="mt-4 block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="model-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
              required
              className={inputClass}
            />

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="model-year-from"
                  className="block text-sm font-medium text-slate-700"
                >
                  Year from
                </label>
                <input
                  id="model-year-from"
                  type="number"
                  value={form.yearFrom}
                  onChange={(e) =>
                    setForm({ ...form, yearFrom: e.target.value })
                  }
                  required
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="model-year-to"
                  className="block text-sm font-medium text-slate-700"
                >
                  Year to
                </label>
                <input
                  id="model-year-to"
                  type="number"
                  value={form.yearTo}
                  onChange={(e) => setForm({ ...form, yearTo: e.target.value })}
                  required
                  className={inputClass}
                />
              </div>
            </div>

            {formError && (
              <p className="mt-3 text-sm text-red-600">{formError}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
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
        <Modal title="Delete model" onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-700">
            Delete model <strong>{deleting.name}</strong>?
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
    </>
  );
}
