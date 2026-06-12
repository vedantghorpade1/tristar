import mongoose from "mongoose";
import Lead from "@/models/Lead";
import User from "@/models/User";
import LeadActivity from "@/models/LeadActivity";
import AuditLog from "@/models/AuditLog";
import { withAuth, ok, bad } from "@/lib/api";
import { canDistributeLeads, type Role } from "@/lib/roles";

export const GET = withAuth(async ({ req, session }) => {
  if (!canDistributeLeads(session.role as Role)) {
    return bad("Only Owner can distribute leads.", 403);
  }

  const url = new URL(req.url);
  const workspaceId = new mongoose.Types.ObjectId(session.workspaceId);
  const filter: Record<string, unknown> = { workspaceId, importedAt: { $exists: true } };
  const importedDate = url.searchParams.get("importedDate");
  const status = url.searchParams.get("status");
  const assignedUser = url.searchParams.get("assignedUser");
  const source = url.searchParams.get("source");

  if (importedDate) {
    const start = new Date(importedDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    filter.importedAt = { $gte: start, $lt: end };
  }
  if (status && status !== "all") filter.stage = status;
  if (source && source !== "all") filter["source.primary"] = source;
  if (assignedUser === "unassigned") filter.assignedTo = { $exists: false };
  else if (assignedUser && mongoose.isValidObjectId(assignedUser)) {
    filter.assignedTo = new mongoose.Types.ObjectId(assignedUser);
  }

  const [leads, users, totalImported, totalAssigned, perUser, recentImports] = await Promise.all([
    Lead.find(filter)
      .sort({ importedAt: -1, createdAt: -1 })
      .limit(500)
      .populate({ path: "assignedTo", select: "name email role" })
      .lean(),
    User.find({ workspaceId, status: { $ne: "suspended" } })
      .select("name email role")
      .sort({ name: 1 })
      .lean(),
    Lead.countDocuments({ workspaceId, importedAt: { $exists: true } }),
    Lead.countDocuments({ workspaceId, importedAt: { $exists: true }, assignedTo: { $exists: true } }),
    Lead.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $match: { workspaceId, importedAt: { $exists: true }, assignedTo: { $exists: true } } },
      { $group: { _id: "$assignedTo", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]),
    Lead.aggregate<{ _id: mongoose.Types.ObjectId; fileName: string; importedAt: Date; count: number }>([
      { $match: { workspaceId, importedAt: { $exists: true } } },
      { $group: { _id: "$importBatchId", fileName: { $first: "$importFileName" }, importedAt: { $first: "$importedAt" }, count: { $sum: 1 } } },
      { $sort: { importedAt: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  return ok({
    leads,
    users,
    stats: {
      totalImportedLeads: totalImported,
      totalAssignedLeads: totalAssigned,
      totalUnassignedLeads: totalImported - totalAssigned,
      leadsAssignedPerUser: perUser.map((row) => ({
        user: userMap.get(String(row._id)),
        count: row.count,
      })),
      recentImports,
    },
  });
});

export const POST = withAuth(async ({ req, session }) => {
  if (!canDistributeLeads(session.role as Role)) {
    return bad("Only Owner can distribute leads.", 403);
  }

  const body = (await req.json()) as {
    leadIds?: string[];
    userIds?: string[];
    mode?: "manual" | "bulk" | "auto";
    onlyUnassigned?: boolean;
  };
  const leadIds = (body.leadIds ?? []).filter((id) => mongoose.isValidObjectId(id));
  const userIds = (body.userIds ?? []).filter((id) => mongoose.isValidObjectId(id));
  if (!leadIds.length) return bad("Select at least one lead.");
  if (!userIds.length) return bad("Select at least one user.");

  const workspaceId = new mongoose.Types.ObjectId(session.workspaceId);
  const actorId = new mongoose.Types.ObjectId(session.userId);
  const users = await User.find({
    _id: { $in: userIds },
    workspaceId,
    status: { $ne: "suspended" },
  })
    .select("name email role")
    .lean();
  if (users.length !== userIds.length) return bad("One or more users are invalid.");

  const leadFilter: Record<string, unknown> = {
    _id: { $in: leadIds },
    workspaceId,
    importedAt: { $exists: true },
  };
  if (body.onlyUnassigned) {
    leadFilter.assignedTo = { $exists: false };
  }

  const leads = await Lead.find(leadFilter)
    .select("_id assignedTo contact.name")
    .lean();
  if (!leads.length) {
    return bad(
      body.onlyUnassigned
        ? "Selected leads are already assigned."
        : "No imported leads found.",
    );
  }

  const now = new Date();
  const operations = leads.map((lead, idx) => {
    const targetUser = body.mode === "auto" ? users[idx % users.length] : users[0];
    return {
      updateOne: {
        filter: { _id: lead._id, workspaceId },
        update: { $set: { assignedTo: targetUser._id, assignedAt: now } },
      },
    };
  });
  await Lead.bulkWrite(operations);

  await LeadActivity.insertMany(
    leads.map((lead, idx) => {
      const targetUser = body.mode === "auto" ? users[idx % users.length] : users[0];
      const wasAssigned = Boolean(lead.assignedTo);
      return {
        workspaceId,
        leadId: lead._id,
        actorId,
        actorType: "user",
        type: "lead_assigned",
        description: wasAssigned
          ? `Lead reassigned to ${targetUser.name}.`
          : `Lead assigned to ${targetUser.name}.`,
        fromValue: lead.assignedTo ? String(lead.assignedTo) : null,
        toValue: String(targetUser._id),
        metadata: { mode: body.mode ?? "manual" },
        occurredAt: now,
      };
    }),
  );

  await AuditLog.create({
    workspaceId,
    actorId,
    action: "leads_distributed",
    entityType: "Lead",
    description: `${leads.length} leads distributed.`,
    metadata: { leadIds, userIds, mode: body.mode ?? "manual", onlyUnassigned: body.onlyUnassigned ?? false },
    occurredAt: now,
  });

  return ok({ updated: leads.length });
});
