"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PreviewRow {
  rowNumber: number;
  name: string;
  phone: string;
  email?: string;
  source?: string;
  stage?: string;
}

interface PreviewData {
  fileName: string;
  totalRecords: number;
  importableRecords: number;
  duplicateRecords: number;
  failedRecords: number;
  preview: PreviewRow[];
  issues: { rowNumber: number; message: string }[];
}

export default function ImportPreviewPage() {
  const router = useRouter();
  const [data, setData] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const csvText = localStorage.getItem("tristar.import.csvText");
    const fileName = localStorage.getItem("tristar.import.fileName") ?? "leads.csv";
    if (!csvText) {
      router.replace("/leads/import");
      return;
    }
    fetch("/api/leads/import/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText, fileName }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) toast.error(d.error);
        else setData(d);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const commit = async () => {
    const csvText = localStorage.getItem("tristar.import.csvText");
    const fileName = localStorage.getItem("tristar.import.fileName") ?? "leads.csv";
    if (!csvText) return;
    setImporting(true);
    try {
      const res = await fetch("/api/leads/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText, fileName }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Import failed.");
        return;
      }
      toast.success(`${result.successfulRecords} leads imported.`);
      localStorage.removeItem("tristar.import.csvText");
      localStorage.removeItem("tristar.import.fileName");
      router.push("/leads/import/history");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Import Preview</h1>
          <p className="mt-1 text-[13px] text-slate-500">{data?.fileName ?? "Validating CSV"}</p>
        </div>
        <Button onClick={commit} loading={importing} disabled={!data?.importableRecords}>
          Final import
        </Button>
      </div>

      {loading || !data ? (
        <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Total records" value={data.totalRecords} />
            <Stat label="Importable" value={data.importableRecords} />
            <Stat label="Duplicates" value={data.duplicateRecords} />
            <Stat label="Failed" value={data.failedRecords} />
          </div>

          {data.issues.length ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <AlertTriangle className="size-4" />
                Validation issues
              </div>
              <div className="mt-2 max-h-36 overflow-auto text-xs text-amber-800">
                {data.issues.map((issue, idx) => (
                  <p key={`${issue.rowNumber}-${idx}`}>
                    Row {issue.rowNumber}: {issue.message}
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="size-4" />
              CSV looks ready to import.
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.preview.map((row) => (
                  <tr key={row.rowNumber} className="border-t border-slate-100">
                    <td className="px-4 py-2">{row.rowNumber}</td>
                    <td className="px-4 py-2 font-medium">{row.name}</td>
                    <td className="px-4 py-2">{row.phone}</td>
                    <td className="px-4 py-2">{row.email ?? "-"}</td>
                    <td className="px-4 py-2">{row.source}</td>
                    <td className="px-4 py-2">{row.stage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value.toLocaleString("en-IN")}</p>
    </div>
  );
}
