"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Shuffle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { ROLE_LABELS } from "@/lib/roles";

interface UserItem { _id: string; name: string; email: string; role: keyof typeof ROLE_LABELS }
interface LeadItem {
  _id: string;
  contact: { name: string; primaryPhone: string; email?: string };
  stage: string;
  source?: { primary?: string };
  importedAt?: string;
  assignedTo?: UserItem | null;
}

export default function LeadDistributionPage() {
  const { user, loading: authLoading } = useAuth();
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [mode, setMode] = useState<"manual" | "bulk" | "auto">("manual");
  const [filters, setFilters] = useState({ importedDate: "", status: "all", assignedUser: "all", source: "all" });
  const [saving, setSaving] = useState(false);

  const allowed = user?.role === "owner";
  const params = useMemo(() => {
    const p = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== "all") p.set(k, v);
    });
    return p.toString();
  }, [filters]);

  const load = useCallback(() => {
    fetch(`/api/leads/distribution?${params}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) return;
        setLeads(d.leads ?? []);
        setUsers(d.users ?? []);
        setStats(d.stats ?? null);
      });
  }, [params]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  const toggleLead = (id: string) =>
    setSelected((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const toggleUser = (id: string) =>
    setSelectedUsers((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

  const assign = async () => {
    if (!selected.length || !selectedUsers.length) {
      toast.error("Select leads and users first.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/leads/distribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds: selected, userIds: selectedUsers, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Assignment failed.");
        return;
      }
      toast.success(`${data.updated} leads assigned.`);
      setSelected([]);
      load();
    } finally {
      setSaving(false);
    }
  };

  if (!authLoading && !allowed) {
    return <div className="p-8 text-sm text-slate-600">Only Owner can distribute leads.</div>;
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900">Lead Distribution</h1>
          <p className="mt-1 text-[13px] text-slate-500">Assign imported leads manually, in bulk, or equally by auto distribution.</p>
        </div>
        <Button onClick={assign} loading={saving} className="gap-2">
          <Shuffle className="size-4" /> Assign
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Total Imported" value={stats?.totalImportedLeads ?? 0} />
        <Stat label="Assigned" value={stats?.totalAssignedLeads ?? 0} />
        <Stat label="Unassigned" value={stats?.totalUnassignedLeads ?? 0} />
        <Stat label="Selected" value={selected.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-3">
            <Input type="date" className="w-44" value={filters.importedDate} onChange={(e) => setFilters({ ...filters, importedDate: e.target.value })} />
            <Select value={filters.status} onValueChange={(v) => setFilters({ ...filters, status: v })}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All status</SelectItem><SelectItem value="new">New</SelectItem><SelectItem value="warm">Warm</SelectItem><SelectItem value="hot">Hot</SelectItem><SelectItem value="booked">Booked</SelectItem></SelectContent>
            </Select>
            <Select value={filters.assignedUser} onValueChange={(v) => setFilters({ ...filters, assignedUser: v })}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All assigned</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {users.map((u) => <SelectItem key={u._id} value={u._id}>{u.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.source} onValueChange={(v) => setFilters({ ...filters, source: v })}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All sources</SelectItem><SelectItem value="import">Import</SelectItem><SelectItem value="website">Website</SelectItem><SelectItem value="facebook">Facebook</SelectItem><SelectItem value="google_ads">Google Ads</SelectItem><SelectItem value="other">Other</SelectItem></SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3"><input type="checkbox" checked={selected.length === leads.length && leads.length > 0} onChange={(e) => setSelected(e.target.checked ? leads.map((l) => l._id) : [])} /></th>
                  <th className="px-4 py-3">Lead</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Assigned User</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead._id} className="border-t border-slate-100">
                    <td className="px-4 py-3"><input type="checkbox" checked={selected.includes(lead._id)} onChange={() => toggleLead(lead._id)} /></td>
                    <td className="px-4 py-3 font-medium">{lead.contact.name}</td>
                    <td className="px-4 py-3">{lead.contact.primaryPhone}</td>
                    <td className="px-4 py-3">{lead.stage}</td>
                    <td className="px-4 py-3">{lead.source?.primary ?? "-"}</td>
                    <td className="px-4 py-3">{lead.assignedTo?.name ?? <span className="text-slate-400">Unassigned</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Assignment mode</p>
            <Select value={mode} onValueChange={(v) => setMode(v as any)}>
              <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">Manual Assignment</SelectItem>
                <SelectItem value="bulk">Bulk Assignment</SelectItem>
                <SelectItem value="auto">Auto Distribution</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-900"><Users className="size-4" /> Assign to users</p>
            <div className="max-h-[420px] space-y-2 overflow-auto">
              {users.map((u) => (
                <label key={u._id} className="flex cursor-pointer items-start gap-2 rounded-md p-2 hover:bg-slate-50">
                  <input type="checkbox" checked={selectedUsers.includes(u._id)} onChange={() => toggleUser(u._id)} />
                  <span>
                    <span className="block text-sm font-medium text-slate-800">{u.name}</span>
                    <span className="text-xs text-slate-500">{ROLE_LABELS[u.role] ?? u.role}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </aside>
      </div>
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
