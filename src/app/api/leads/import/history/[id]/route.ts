import mongoose from "mongoose";
import Lead from "@/models/Lead";
import LeadImport from "@/models/LeadImport";
import User from "@/models/User";
import { withAuth, ok, bad } from "@/lib/api";
import { canDistributeLeads, canImportLeads, type Role } from "@/lib/roles";

export const GET = withAuth<{ id: string }>(async ({ session, params }) => {
  if (!canImportLeads(session.role as Role)) {
    return bad("Only Owner and Super Admin can view import details.", 403);
  }
  if (!mongoose.isValidObjectId(params.id)) return bad("Invalid import id.");

  const workspaceId = new mongoose.Types.ObjectId(session.workspaceId);
  const importDoc = await LeadImport.findOne({ _id: params.id, workspaceId })
    .populate({ path: "importedBy", select: "name email role" })
    .lean();
  if (!importDoc) return bad("Import not found.", 404);

  const [leads, users] = await Promise.all([
    Lead.find({ workspaceId, importBatchId: importDoc._id })
      .sort({ createdAt: -1 })
      .limit(500)
      .populate({ path: "assignedTo", select: "name email role" })
      .lean(),
    canDistributeLeads(session.role as Role)
      ? User.find({ workspaceId, status: { $ne: "suspended" } })
          .select("name email role")
          .sort({ role: 1, name: 1 })
          .lean()
      : Promise.resolve([]),
  ]);

  return ok({ import: importDoc, leads, users, canAssign: canDistributeLeads(session.role as Role) });
});
