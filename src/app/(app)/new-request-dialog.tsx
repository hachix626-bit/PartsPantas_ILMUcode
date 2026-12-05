"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/modal";
import { apiRequest } from "@/lib/client-api";

type Make = { id: number; name: string };
type Model = { id: number; makeId: number; name: string; yearFrom: number; yearTo: number };
type Category = { id: number; name: string };
type Part = { id: number; name: string; categoryId: number };
type Shop = {
  id: number;
  name: string;
  active: boolean;
  telegramChatId: number | null;
  categories: { id: number; name: string }[];
};

export default function NewRequestDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const router = useRouter();
  const [makes, setMakes] = useState<Make[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [makeId, setMakeId] = useState("");
  const [modelId, setModelId] = useState("");
  const [year, setYear] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [partMode, setPartMode] = useState<"list" | "other">("list");
  const [partId, setPartId] = useState("");
  const [otherPart, setOtherPart] = useState("");
  const [note, setNote] = useState("");
  const [selectedShops, setSelectedShops] = useState<number[]>([]);
  const [autoTickDone, setAutoTickDone] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<Make[]>("/api/cars"),
      apiRequest<Model[]>("/api/models"),
      apiRequest<Category[]>("/api/categories"),
      apiRequest<Part[]>("/api/parts"),
      apiRequest<Shop[]>("/api/shops"),
    ])
      .then(([m, md, c, p, s]) => {
        setMakes(m);
        setModels(md);
        setCategories(c);
        setParts(p);
        setShops(s);
      })
      .catch((e) =>
        setLoadError(e instanceof Error ? e.message : "Failed to load form data."),
      );
  }, []);

  const modelsForMake = useMemo(
    () => models.filter((m) => m.makeId === Number(makeId)),
    [models, makeId],
  );
  const selectedModel = models.find((m) => m.id === Number(modelId));
  const partsForCategory = useMemo(
    () => parts.filter((p) => p.categoryId === Number(categoryId)),
    [parts, categoryId],
  );
  const selectedCategory = categories.find((c) => c.id === Number(categoryId));

  // Auto-tick shops tagged with the chosen category (connected ones only)
  useEffect(() => {
    if (autoTickDone || !selectedCategory) return;
    setSelectedShops(
      shops
        .filter(
          (s) =>
            s.active &&
            s.telegramChatId !== null &&
            s.categories.some((c) => c.id === selectedCategory.id),
        )
        .map((s) => s.id),
    );
    setAutoTickDone(true);
  }, [selectedCategory, shops, autoTickDone]);

  function toggleShop(id: number) {
    setSelectedShops((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const payload: Record<string, unknown> = {
        makeName: makes.find((m) => m.id === Number(makeId))?.name,
        modelName: selectedModel?.name,
        year: Number(year),
        shopIds: selectedShops,
        categoryId: categoryId === "" ? null : Number(categoryId),
        note: note || null,
      };
      if (partMode === "other") {
        payload.partId = null;
        payload.partText = otherPart;
      } else {
        payload.partId = Number(partId);
      }
      const res = await apiRequest<{ requestId: number }>("/api/requests", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      router.push(`/requests/${res.requestId}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create request.");
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none";

  const years = useMemo(() => {
    if (!selectedModel) return [];
    const out: number[] = [];
    for (let y = selectedModel.yearFrom; y <= selectedModel.yearTo; y++) {
      out.push(y);
    }
    return out;
  }, [selectedModel]);

  return (
    <Modal title="New part request" onClose={onClose}>
      {loadError ? (
        <p className="text-sm text-red-600">{loadError}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="req-make" className="block text-sm font-medium text-slate-700">
                Make
              </label>
              <select
                id="req-make"
                value={makeId}
                onChange={(e) => {
                  setMakeId(e.target.value);
                  setModelId("");
                  setYear("");
                }}
                required
                className={inputClass}
              >
                <option value="">—</option>
                {makes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-model" className="block text-sm font-medium text-slate-700">
                Model
              </label>
              <select
                id="req-model"
                value={modelId}
                onChange={(e) => {
                  setModelId(e.target.value);
                  setYear("");
                }}
                required
                disabled={!makeId}
                className={inputClass}
              >
                <option value="">—</option>
                {modelsForMake.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-year" className="block text-sm font-medium text-slate-700">
                Year
              </label>
              <select
                id="req-year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                required
                disabled={!modelId}
                className={inputClass}
              >
                <option value="">—</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-category" className="block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                id="req-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPartId("");
                }}
                required
                className={inputClass}
              >
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-part" className="block text-sm font-medium text-slate-700">
                Part
              </label>
              {partMode === "list" ? (
                <div className="flex gap-2">
                  <select
                    id="req-part"
                    value={partId}
                    onChange={(e) => setPartId(e.target.value)}
                    required
                    disabled={!categoryId}
                    className={inputClass}
                  >
                    <option value="">—</option>
                    {partsForCategory.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setPartMode("other")}
                    className="mt-1 shrink-0 rounded-md border border-slate-300 px-2 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    Other
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={otherPart}
                    onChange={(e) => setOtherPart(e.target.value)}
                    placeholder="Part name"
                    required
                    autoFocus
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setPartMode("list")}
                    className="mt-1 shrink-0 rounded-md border border-slate-300 px-2 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    List
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="req-note" className="block text-sm font-medium text-slate-700">
              Note <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="req-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">
              Send to shops
            </span>
            <div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-md border border-slate-300 p-2">
              {shops.length === 0 && (
                <p className="px-2 py-1 text-sm text-slate-400">No shops yet.</p>
              )}
              {shops.map((s) => {
                const connected = s.active && s.telegramChatId !== null;
                const ticked = selectedShops.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${
                      connected ? "hover:bg-slate-50" : "text-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={ticked}
                      onChange={() => toggleShop(s.id)}
                      disabled={!connected}
                      className="h-4 w-4"
                    />
                    {s.name}
                    {!connected && (
                      <span className="text-xs text-slate-400">
                        {s.active ? "not connected" : "inactive"}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Shops tagged with the chosen category are ticked automatically.
            </p>
          </div>

          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || selectedShops.length === 0}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "Sending…" : "Send request"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
