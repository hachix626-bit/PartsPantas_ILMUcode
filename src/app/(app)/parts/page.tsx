"use client";

import { useState } from "react";
import DataTable from "@/components/data-table";
import Modal from "@/components/modal";
import { apiRequest, useList } from "@/lib/client-api";

type Category = { id: number; name: string };
type Part = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
};

export default function PartsPage() {
  const parts = useList<Part>("/api/parts");
  const categories = useList<Category>("/api/categories");

  const [modal, setModal] = useState<
    { mode: "add" } | { mode: "edit"; part: Part } | null
  >(null);
  const [form, setForm] = useState({ name: "", categoryId: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Part | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const isEdit = modal?.mode === "edit";
      await apiRequest(
        isEdit ? `/api/parts/${modal.part.id}` : "/api/parts",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({
            name: form.name,
            categoryId: Number(form.categoryId),
          }),
        },
      );
      setModal(null);
      await parts.refresh();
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
      await apiRequest(`/api/parts/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await parts.refresh();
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
        title="Parts"
        columns={[
          { header: "Name", render: (p) => p.name },
          { header: "Category", render: (p) => p.categoryName },
        ]}
        rows={parts.rows}
        error={parts.error ?? (deleteError && !deleting ? deleteError : null)}
        onAdd={() => {
          setForm({
            name: "",
            categoryId: categories.rows[0]?.id.toString() ?? "",
          });
          setFormError(null);
          setModal({ mode: "add" });
        }}
        onEdit={(p) => {
          setForm({ name: p.name, categoryId: p.categoryId.toString() });
          setFormError(null);
          setModal({ mode: "edit", part: p });
        }}
        onDelete={(p) => {
          setDeleteError(null);
          setDeleting(p);
        }}
      />

      {modal && (
        <Modal
          title={modal.mode === "add" ? "Add part" : "Edit part"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={submit}>
            <label
              htmlFor="part-name"
              className="block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="part-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
              required
              className={inputClass}
            />

            <label
              htmlFor="part-category"
              className="mt-4 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="part-category"
              value={form.categoryId}
              onChange={(e) =>
                setForm({ ...form, categoryId: e.target.value })
              }
              required
              className={inputClass}
            >
              {categories.rows.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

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
        <Modal title="Delete part" onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-700">
            Delete part <strong>{deleting.name}</strong>?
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
