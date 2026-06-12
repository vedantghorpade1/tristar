import mongoose from "mongoose";
import LeadActivity from "@/models/LeadActivity";
import { withAuth, ok, bad } from "@/lib/api";
import { canDistributeLeads, type Role } from "@/lib/roles";

export const GET = withAuth(async ({ session }) => {
  if (!canDistributeLeads(session.role as Role)) {
    return bad("Only Owner can view lead assignment history.", 403);
  }

  const activities = await LeadActivity.find({
    workspaceId: new mongoose.Types.ObjectId(session.workspaceId),
    type: "lead_assigned",
  })
    .sort({ occurredAt: -1 })
    .limit(200)
    .populate({ path: "leadId", select: "leadNumber contact assignedTo" })
    .populate({ path: "actorId", select: "name email role" })
    .lean();

  return ok({ activities });
});
