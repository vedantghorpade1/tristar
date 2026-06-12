"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Shuffle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLE_LABELS } from "@/lib/roles";

interface LeadItem {
  _id: string;
  leadNumber?: string;
  contact: { name: string; primaryPhone: string; email?: string };
  assignedTo?: { _id?: string; name: string; role?: keyof typeof ROLE_LABELS } | null;
  stage: string;
}

interface UserItem {
  _id: string;
  name: string;
  email: string;
  role: keyof typeof ROLE_LABELS;
}

export default function ImportDetailsPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<{
    import?: any;
    leads?: LeadItem[];
    users?: UserItem[];
    canAssign?: boolean;
  }>({});
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [selectedRole, setSelectedRole] = useState("all");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [mode, setMode] = useState<"manual" | "bulk" | "auto">("manual");
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch(`/api/leads/import/history/${params.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setData);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const item = data.import;
  const leads = data.leads ?? [];
  const users = data.users ?? [];
  const pendingLeads = leads.filter((lead) => !lead.assignedTo?.name);
  const completedLeads = leads.length - pendingLeads.length;
  const visibleUsers =
    selectedRole === "all" ? users : users.filter((user) => user.role === selectedRole);
  const roleOptions = Array.from(new Set(users.map((user) => user.role)));
  const allSelected =
    pendingLeads.length > 0 && selectedLeadIds.length === pendingLeads.length;

  const toggleLead = (lead: LeadItem) => {
    if (lead.assignedTo?.name) return;
    setSelectedLeadIds((current) =>
      current.includes(lead._id)
        ? current.filter((leadId) => leadId !== lead._id)
        : [...current, lead._id],
    );
  };

  const toggleUser = (id: string) => {
    setSelectedUserIds((current) =>
      current.includes(id) ? current.filter((userId) => userId !== id) : [...current, id],
    );
  };

  const assignLeads = async () => {
    if (!selectedLeadIds.length) {
      toast.error("Select at least one lead.");
      return;
    }
    if (!selectedUserIds.length) {
      toast.error("Select at least one user.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/leads/distribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadIds: selectedLeadIds,
          userIds: selectedUserIds,
          mode,
          onlyUnassigned: true,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast.error(result.error || "Could not assign leads.");
        return;
      }
      toast.success(`${result.updated} lead${result.updated === 1 ? "" : "s"} assigned.`);
      setSelectedLeadIds([]);
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-6 lg:p-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
          {item?.fileName ?? "Import Details"}
        </h1>
        {item ? (
          <p className="mt-1 text-[13px] text-slate-500">
            Imported by {item.importedBy?.name ?? "-"} on {new Date(item.importedAt).toLocaleString("en-IN")}
          </p>
        ) : null}
      </div>
      {item ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat label="Total" value={item.totalRecords} />
          <Stat label="Successful" value={item.successfulRecords} />
          <Stat label="Failed" value={item.failedRecords} />
          <Stat label="Duplicates" value={item.duplicateRecords ?? 0} />
        </div>
      ) : null}
      {data.canAssign ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                  Assignment Mode
                </p>
                <Select value={mode} onValueChange={(value) => setMode(value as typeof mode)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual Assignment</SelectItem>
                    <SelectItem value="bulk">Bulk Assignment</SelectItem>
                    <SelectItem value="auto">Auto Distribution</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                  Role
                </p>
                <Select
                  value={selectedRole}
                  onValueChange={(value) => {
                    setSelectedRole(value);
                    setSelectedUserIds([]);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All roles</SelectItem>
                    {roleOptions.map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role] ?? role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                  Selected
                </p>
                <div className="flex h-10 items-center rounded-md border border-slate-200 px-3 text-sm text-slate-700">
                  {selectedLeadIds.length} leads, {selectedUserIds.length} users
                </div>
              </div>
            </div>
            <Button onClick={assignLeads} loading={saving} className="gap-2">
              <Shuffle className="size-4" />
              Assign selected
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">
              Pending: {pendingLeads.length}
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
              Completed: {completedLeads}
            </span>
          </div>
          <div className="mt-4">
            <p className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="size-4" />
              Assign to available users
            </p>
            <div className="grid max-h-44 gap-2 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
              {visibleUsers.map((user) => (
                <label
                  key={user._id}
                  className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 p-2 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selectedUserIds.includes(user._id)}
                    onChange={() => toggleUser(user._id)}
                  />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">
                      {user.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      {ROLE_LABELS[user.role] ?? user.role} · {user.email}
                    </span>
                  </span>
                </label>
              ))}
              {!visibleUsers.length ? (
                <p className="text-sm text-slate-500">No users available for this role.</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              {data.canAssign ? (
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    disabled={!pendingLeads.length}
                    onChange={(e) =>
                      setSelectedLeadIds(
                        e.target.checked ? pendingLeads.map((lead) => lead._id) : [],
                      )
                    }
                    aria-label="Select all pending leads"
                  />
                </th>
              ) : null}
              <th className="px-4 py-3">Lead</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Assignment</th>
              <th className="px-4 py-3">Assigned To</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr
                key={lead._id}
                className={lead.assignedTo?.name ? "border-t border-slate-100 bg-emerald-50/30" : "border-t border-slate-100"}
              >
                {data.canAssign ? (
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.includes(lead._id)}
                      disabled={Boolean(lead.assignedTo?.name)}
                      onChange={() => toggleLead(lead)}
                      aria-label={`Select ${lead.contact.name}`}
                    />
                  </td>
                ) : null}
                <td className="px-4 py-3 font-medium">{lead.contact.name}</td>
                <td className="px-4 py-3">{lead.contact.primaryPhone}</td>
                <td className="px-4 py-3">{lead.contact.email ?? "-"}</td>
                <td className="px-4 py-3">{lead.stage}</td>
                <td className="px-4 py-3">
                  {lead.assignedTo?.name ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                      Completed
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700">
                      Pending
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {lead.assignedTo?.name ? (
                    <span>
                      {lead.assignedTo.name}
                      {lead.assignedTo.role ? (
                        <span className="ml-1 text-xs text-slate-500">
                          ({ROLE_LABELS[lead.assignedTo.role] ?? lead.assignedTo.role})
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-slate-400">Unassigned</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
