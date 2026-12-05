"use client";

import { useEffect, useState } from "react";
import DataTable from "@/components/data-table";
import Modal from "@/components/modal";
import { apiRequest, useList } from "@/lib/client-api";
import JoinLinkDialog from "./join-link-dialog";

type ShopCategory = { id: number; name: string };
type Shop = {
  id: number;
  name: string;
  phone: string | null;
  telegramChatId: number | null;
  joinCode: string;
  active: boolean;
  categories: ShopCategory[];
};
type Category = { id: number; name: string };

type ShopForm = {
  name: string;
  phone: string;
  active: boolean;
  categoryIds: number[];
};

export default function ShopsPage() {
  const shops = useList<Shop>("/api/shops");
  const categories = useList<Category>("/api/categories");
  const [botUsername, setBotUsername] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ botUsername: string | null }>("/api/telegram/config")
      .then((data) => setBotUsername(data.botUsername))
      .catch(() => setBotUsername(null));
  }, []);

  const [modal, setModal] = useState<
    { mode: "add" } | { mode: "edit"; shop: Shop } | null
  >(null);
  const [form, setForm] = useState<ShopForm>({
    name: "",
    phone: "",
    active: true,
    categoryIds: [],
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Shop | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [joinShop, setJoinShop] = useState<Shop | null>(null);

  function toggleCategory(id: number) {
    setForm((f) => ({
      ...f,
      categoryIds: f.categoryIds.includes(id)
        ? f.categoryIds.filter((c) => c !== id)
        : [...f.categoryIds, id],
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const isEdit = modal?.mode === "edit";
      await apiRequest(
        isEdit ? `/api/shops/${modal.shop.id}` : "/api/shops",
        {
          method: isEdit ? "PATCH" : "POST",
          body: JSON.stringify({
            name: form.name,
            phone: form.phone.trim() || null,
            active: form.active,
            categoryIds: form.categoryIds,
          }),
        },
      );
      setModal(null);
      await shops.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(shop: Shop) {
    try {
      await apiRequest(`/api/shops/${shop.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: shop.name,
          phone: shop.phone,
          active: !shop.active,
          categoryIds: shop.categories.map((c) => c.id),
        }),
      });
      await shops.refresh();
    } catch (err) {
      shops.setError(
        err instanceof Error ? err.message : "Failed to update shop.",
      );
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setSaving(true);
    setDeleteError(null);
    try {
      await apiRequest(`/api/shops/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await shops.refresh();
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
        title="Shops"
        columns={[
          { header: "Name", render: (s) => s.name },
          {
            header: "Categories",
            render: (s) =>
              s.categories.length === 0
                ? "—"
                : s.categories.map((c) => c.name).join(", "),
          },
          { header: "Phone", render: (s) => s.phone ?? "—" },
          {
            header: "Active",
            render: (s) => (
              <button
                type="button"
                onClick={() => toggleActive(s)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  s.active
                    ? "bg-green-100 text-green-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {s.active ? "Active" : "Inactive"}
              </button>
            ),
          },
          {
            header: "Connection",
            render: (s) =>
              s.telegramChatId !== null ? (
                <span className="text-green-700">Connected</span>
              ) : (
                <span className="text-slate-500">Not connected</span>
              ),
          },
          {
            header: "Join link",
            render: (s) => (
              <button
                type="button"
                onClick={() => setJoinShop(s)}
                className="text-slate-600 underline hover:text-slate-900"
              >
                Show
              </button>
            ),
          },
        ]}
        rows={shops.rows}
        error={shops.error ?? (deleteError && !deleting ? deleteError : null)}
        onAdd={() => {
          setForm({ name: "", phone: "", active: true, categoryIds: [] });
          setFormError(null);
          setModal({ mode: "add" });
        }}
        onEdit={(s) => {
          setForm({
            name: s.name,
            phone: s.phone ?? "",
            active: s.active,
            categoryIds: s.categories.map((c) => c.id),
          });
          setFormError(null);
          setModal({ mode: "edit", shop: s });
        }}
        onDelete={(s) => {
          setDeleteError(null);
          setDeleting(s);
        }}
      />

      {modal && (
        <Modal
          title={modal.mode === "add" ? "Add shop" : "Edit shop"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={submit}>
            <label
              htmlFor="shop-name"
              className="block text-sm font-medium text-slate-700"
            >
              Name
            </label>
            <input
              id="shop-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
              required
              className={inputClass}
            />

            <label
              htmlFor="shop-phone"
              className="mt-4 block text-sm font-medium text-slate-700"
            >
              Phone{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="shop-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputClass}
            />

            <label
              htmlFor="shop-active"
              className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-700"
            >
              <input
                id="shop-active"
                type="checkbox"
                checked={form.active}
                onChange={(e) =>
                  setForm({ ...form, active: e.target.checked })
                }
                className="h-4 w-4"
              />
              Active (receives new part requests)
            </label>

            <span className="mt-4 block text-sm font-medium text-slate-700">
              Categories
            </span>
            <div className="mt-1 max-h-40 space-y-1 overflow-y-auto rounded-md border border-slate-300 p-2">
              {categories.rows.map((c) => (
                <label
                  key={c.id}
                  className="flex items-center gap-2 rounded px-2 py-1 text-sm hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={form.categoryIds.includes(c.id)}
                    onChange={() => toggleCategory(c.id)}
                    className="h-4 w-4"
                  />
                  {c.name}
                </label>
              ))}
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
        <Modal title="Delete shop" onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-700">
            Delete shop <strong>{deleting.name}</strong>? Its join code stops
            working immediately.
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

      {joinShop && (
        <JoinLinkDialog
          shopName={joinShop.name}
          joinCode={joinShop.joinCode}
          botUsername={botUsername}
          onClose={() => setJoinShop(null)}
        />
      )}
    </>
  );
}
