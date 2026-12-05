"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { renderTemplate, TEMPLATE_DEFS } from "@/lib/templates";
import { apiRequest } from "@/lib/client-api";

type TemplateData = {
  key: string;
  label: string;
  description: string;
  placeholders: string[];
  defaultBody: string;
  body: string;
  saved: boolean;
};

const SAMPLE_VALUES: Record<string, string> = {
  car: "perodua",
  model: "myvi",
  year: "2018",
  part: "brake pads",
  note: "Original only, no aftermarket",
  shop: "Demo Auto Parts Sdn Bhd",
  price: "RM 180.00",
  pickup: "Sun, 6 Dec 2026 at 2:30 pm",
  pickup_date: "2026-12-06",
  pickup_time: "14:30",
  form_url: "https://partspantas.example.com/quote/abc123",
  reply: "Ada stok, RM180 boleh ambil esok",
  link: "https://partspantas.example.com/requests/12",
  owner: "Boss",
};

export default function TemplatesPage() {
  const defs = TEMPLATE_DEFS;
  const [selectedKey, setSelectedKey] = useState<string>(defs[0]?.key ?? "");
  const [data, setData] = useState<TemplateData | null>(null);
  const [draft, setDraft] = useState("");
  const [savedFlag, setSavedFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async (key: string) => {
    setError(null);
    setNotice(null);
    try {
      const t = await apiRequest<TemplateData>(`/api/templates/${key}`);
      setData(t);
      setDraft(t.body);
      setSavedFlag(t.saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load template.");
    }
  }, []);

  useEffect(() => {
    if (selectedKey) load(selectedKey);
  }, [selectedKey, load]);

  async function save() {
    if (!data) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/templates/${data.key}`, {
        method: "PUT",
        body: JSON.stringify({ body: draft }),
      });
      setNotice("Saved.");
      await load(data.key);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function resetToDefault() {
    if (!data) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/templates/${data.key}`, { method: "DELETE" });
      setNotice("Reset to default.");
      await load(data.key);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to reset.");
    } finally {
      setSaving(false);
    }
  }

  function insertPlaceholder(name: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart ?? draft.length;
    const end = textarea.selectionEnd ?? draft.length;
    const token = `{${name}}`;
    const next = draft.slice(0, start) + token + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      textarea.focus();
      const pos = start + token.length;
      textarea.setSelectionRange(pos, pos);
    });
  }

  const dirty = data !== null && draft !== data.body;
  const preview = renderTemplate(draft, SAMPLE_VALUES);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Message templates</h1>
      <p className="mt-1 text-sm text-slate-600">
        Texts sent by the Telegram bot and shown on the web form. A missing
        row uses the built-in default.
      </p>

      <div className="mt-6 flex gap-6">
        {/* Template list */}
        <ul className="w-72 shrink-0 space-y-1">
          {defs.map((def) => (
            <li key={def.key}>
              <button
                type="button"
                onClick={() => setSelectedKey(def.key)}
                className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                  def.key === selectedKey
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {def.label}
              </button>
            </li>
          ))}
        </ul>

        {/* Editor */}
        <div className="min-w-0 flex-1">
          {error && <p className="text-sm text-red-600">{error}</p>}
          {notice && <p className="text-sm text-green-700">{notice}</p>}

          {data && (
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{data.label}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {data.description}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    savedFlag
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {savedFlag ? "Customized" : "Default"}
                </span>
              </div>

              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={6}
                className="mt-4 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
              />

              <div className="mt-3">
                <span className="text-xs font-medium text-slate-500">
                  Placeholders — click to insert at cursor
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {data.placeholders.length === 0 && (
                    <span className="text-xs text-slate-400">None</span>
                  )}
                  {data.placeholders.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => insertPlaceholder(name)}
                      className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700 hover:bg-slate-100"
                    >
                      {`{${name}}`}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Wrap optional text in <code className="font-mono">[[ ... ]]</code>{" "}
                  — it is only sent when every placeholder inside has a value.
                </p>
              </div>

              <div className="mt-4">
                <span className="text-xs font-medium text-slate-500">
                  Live preview (sample values)
                </span>
                <pre className="mt-1.5 whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
                  {preview || "(empty)"}
                </pre>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving || !dirty}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={resetToDefault}
                  disabled={saving || !savedFlag}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
                >
                  Reset to default
                </button>
                {dirty && (
                  <span className="text-xs text-amber-700">
                    Unsaved changes
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
