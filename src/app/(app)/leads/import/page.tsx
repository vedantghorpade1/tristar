"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Upload, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

export default function ImportLeadsPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");

  const allowed = user?.role === "owner" || user?.role === "super_admin";

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.error("Please upload a CSV file.");
      return;
    }
    setFileName(file.name);
    setCsvText(await file.text());
  };

  const preview = () => {
    if (!csvText.trim()) {
      toast.error("Choose a CSV file first.");
      return;
    }
    localStorage.setItem("tristar.import.csvText", csvText);
    localStorage.setItem("tristar.import.fileName", fileName || "leads.csv");
    router.push("/leads/import/preview");
  };

  if (!loading && !allowed) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <h1 className="text-xl font-bold text-slate-900">Import Leads</h1>
        <p className="mt-2 text-sm text-slate-500">
          Only Owner and Super Admin can import CSV leads.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 p-6 lg:p-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Import Leads</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Upload a CSV, validate it, preview clean rows, then import leads as unassigned.
        </p>
      </div>

      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-8">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-md bg-white px-6 py-10 text-center shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50">
          <Upload className="size-8 text-emerald-600" strokeWidth={1.8} />
          <span className="mt-3 text-sm font-semibold text-slate-900">
            Choose CSV file
          </span>
          <span className="mt-1 text-xs text-slate-500">
            Required columns: name and phone. Optional: email, source, status, description.
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>

        {fileName ? (
          <div className="mt-4 flex items-center justify-between rounded-md border border-slate-200 bg-white px-4 py-3">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
              <FileText className="size-4 text-slate-400" />
              {fileName}
            </span>
            <Button onClick={preview}>Validate and preview</Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
