"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";

interface ImportItem {
  _id: string;
  fileName: string;
  importedBy?: { name: string };
  importedAt: string;
  totalRecords: number;
  successfulRecords: number;
  failedRecords: number;
  assignedRecords?: number;
  pendingRecords?: number;
  assignmentStatus?: "completed" | "pending";
}

export default function ImportHistoryPage() {
  const [items, setItems] = useState<ImportItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/leads/import/history", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setItems(d.imports ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-6 lg:p-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Import History</h1>
        <p className="mt-1 text-[13px] text-slate-500">CSV imports and row-level results.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">File Name</th>
              <th className="px-4 py-3">Imported By</th>
              <th className="px-4 py-3">Import Date</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Successful</th>
              <th className="px-4 py-3">Failed</th>
              <th className="px-4 py-3">Assignment</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="px-4 py-6 text-slate-500" colSpan={8}>Loading...</td></tr>
            ) : items.length ? (
              items.map((item) => (
                <tr key={item._id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <FileText className="size-4 text-slate-400" />
                      {item.fileName}
                    </span>
                  </td>
                  <td className="px-4 py-3">{item.importedBy?.name ?? "-"}</td>
                  <td className="px-4 py-3">{new Date(item.importedAt).toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3">{item.totalRecords}</td>
                  <td className="px-4 py-3 text-emerald-700">{item.successfulRecords}</td>
                  <td className="px-4 py-3 text-red-600">{item.failedRecords}</td>
                  <td className="px-4 py-3">
                    {item.assignmentStatus === "completed" ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        Completed
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                        Pending {item.pendingRecords ?? item.successfulRecords}
                      </span>
                    )}
                    <span className="ml-2 text-xs text-slate-500">
                      {item.assignedRecords ?? 0}/{item.successfulRecords}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link className="font-semibold text-emerald-700 hover:underline" href={`/leads/import/history/${item._id}`}>
                      View
                    </Link>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td className="px-4 py-6 text-slate-500" colSpan={8}>No imports yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
