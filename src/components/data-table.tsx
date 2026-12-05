"use client";

/**
 * Reusable CRUD table: renders rows with Edit/Delete buttons and an
 * "Add" button that opens the caller's modal form.
 */
export type Column<T> = {
  header: string;
  render: (row: T) => React.ReactNode;
};

export default function DataTable<T extends { id: number }>({
  title,
  columns,
  rows,
  onAdd,
  onEdit,
  onDelete,
  error,
}: {
  title: string;
  columns: Column<T>[];
  rows: T[];
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  error?: string | null;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <button
          type="button"
          onClick={onAdd}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Add
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
              {columns.map((col) => (
                <th key={col.header} className="px-4 py-2.5 font-medium">
                  {col.header}
                </th>
              ))}
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No records yet.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-100 last:border-b-0"
                >
                  {columns.map((col) => (
                    <td key={col.header} className="px-4 py-2.5">
                      {col.render(row)}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onEdit(row)}
                      className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(row)}
                      className="rounded px-2 py-1 text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
