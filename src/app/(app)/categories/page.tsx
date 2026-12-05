"use client";

import { useState } from "react";
import DataTable from "@/components/data-table";
import Modal from "@/components/modal";
import { apiRequest, useList } from "@/lib/client-api";

type Category = { id: number; name: string; partCount: number };

export default function CategoriesPage() {
  const categories = useList<Category>("/api/categories");

  const [modal, setModal] = useState<
    { mode: "add" } | { mode: "edit"; category: Category } | null
  >(null);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Category | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const isEdit = modal?.mode === "edit";
      await apiRequest(
        isEdit ? `/api/categories/${modal.category.id}` : "/api/categories",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({ name }),
        },
      );
      setModal(null);
      await categories.refresh();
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
      await apiRequest(`/api/categories/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await categories.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <DataTable
        title="Categories"
        columns={[
          { header: "Name", render: (c) => c.name },
          { header: "Parts", render: (c) => c.partCount },
        ]}
        rows={categories.rows}
        error={
          categories.error ?? (deleteError && !deleting ? deleteError : null)
        }
        onAdd={() => {
          setName("");
          setFormError(null);
          setModal({ mode: "add" });
        }}
        onEdit={(c) => {
          setName(c.name);
          setFormError(null);
          setModal({ mode: "edit", category: c });
        }}
        onDelete={(c) => {
          setDeleteError(null);
          setDeleting(c);
        }}
      />

      {modal && (
        <Modal
          title={modal.mode === "add" ? "Add category" : "Edit category"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={submit}>
            <label
              htmlFor="category-name"
              className="block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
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
        <Modal title="Delete category" onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-700">
            Delete category <strong>{deleting.name}</strong>?
          </p>
          {deleting.partCount > 0 && (
            <p className="mt-2 text-sm text-amber-700">
              This category still has {deleting.partCount} part
              {deleting.partCount === 1 ? "" : "s"} — deletion will be
              rejected.
            </p>
          )}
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
