"use client";

import { useEffect, useState } from "react";

export default function AssignmentHistoryPage() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/leads/assignment-history", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setItems(d.activities ?? []));
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-6 lg:p-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Lead Assignment History</h1>
        <p className="mt-1 text-[13px] text-slate-500">Assignment and reassignment audit trail.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">User</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t border-slate-100">
                <td className="px-4 py-3">{new Date(item.occurredAt).toLocaleString("en-IN")}</td>
                <td className="px-4 py-3 font-medium">{item.leadId?.contact?.name ?? item.leadId?.leadNumber ?? "-"}</td>
                <td className="px-4 py-3">{item.description}</td>
                <td className="px-4 py-3">{item.actorId?.name ?? "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
