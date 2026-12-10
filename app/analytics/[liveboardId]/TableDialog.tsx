"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatCell, sortRows, type SortDirection, type TableResult } from "@/lib/table-data";

export type TableDialogState =
  | { status: "closed" }
  | { status: "loading"; title: string }
  | { status: "ready"; title: string; result: TableResult }
  | { status: "error"; title: string; message: string };

/**
 * The "View as table" dialog: a native <dialog> opened with showModal(). It
 * closes with the × button, Escape, or a click on the backdrop.
 */
export default function TableDialog({
  state,
  onClose,
}: {
  state: TableDialogState;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = state.status !== "closed";

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="table-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(960px,calc(100vw-2rem))] max-h-[85dvh] overflow-hidden rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-brand-950/50"
    >
      {open && <DialogBody state={state} onClose={onClose} />}
    </dialog>
  );
}

function DialogBody({
  state,
  onClose,
}: {
  state: Exclude<TableDialogState, { status: "closed" }>;
  onClose: () => void;
}) {
  return (
    <div className="flex max-h-[85dvh] flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <div className="min-w-0">
          <h2 id="table-dialog-title" className="truncate text-lg font-semibold text-brand-900">
            {state.title}
          </h2>
          {state.status === "ready" && state.result.truncated && (
            <p className="mt-0.5 text-sm text-muted">First 100 rows</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-muted hover:bg-brand-100 hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-brand-600"
        >
          ×
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">
        {state.status === "loading" && (
          <p role="status" className="px-6 py-10 text-center text-sm text-muted">
            Loading the table…
          </p>
        )}
        {state.status === "error" && (
          <p role="alert" className="px-6 py-10 text-center text-sm text-ink">
            {state.message}
          </p>
        )}
        {state.status === "ready" && <DataTable result={state.result} />}
      </div>
    </div>
  );
}

function DataTable({ result }: { result: TableResult }) {
  const [sort, setSort] = useState<{ column: string; direction: SortDirection } | null>(null);

  const rows = useMemo(
    () => (sort ? sortRows(result.rows, sort.column, sort.direction) : result.rows),
    [result.rows, sort],
  );

  function toggle(column: string) {
    setSort((current) =>
      current?.column === column
        ? { column, direction: current.direction === "asc" ? "desc" : "asc" }
        : { column, direction: "asc" },
    );
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead className="sticky top-0 bg-brand-50">
        <tr>
          {result.columns.map((column) => {
            const active = sort?.column === column.name;
            return (
              <th
                key={column.name}
                scope="col"
                aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}
                className={`border-b border-line px-4 py-0 font-semibold text-brand-900 ${
                  column.numeric ? "text-right" : "text-left"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggle(column.name)}
                  className="w-full cursor-pointer whitespace-nowrap py-2.5 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-brand-600"
                  style={{ textAlign: column.numeric ? "right" : "left" }}
                >
                  {column.name}
                  <span aria-hidden className="ml-1 inline-block w-3 text-xs">
                    {active ? (sort.direction === "asc" ? "▲" : "▼") : ""}
                  </span>
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index} className="border-b border-line last:border-0 hover:bg-brand-50">
            {result.columns.map((column) => (
              <td
                key={column.name}
                className={`px-4 py-2 ${column.numeric ? "text-right tabular-nums" : "text-left"}`}
              >
                {formatCell(row[column.name] ?? null, column)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
