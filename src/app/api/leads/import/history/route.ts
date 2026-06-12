import mongoose from "mongoose";
import Lead from "@/models/Lead";
import LeadImport from "@/models/LeadImport";
import { withAuth, ok, bad } from "@/lib/api";
import { canImportLeads, type Role } from "@/lib/roles";

export const GET = withAuth(async ({ session }) => {
  if (!canImportLeads(session.role as Role)) {
    return bad("Only Owner and Super Admin can view import history.", 403);
  }

  const workspaceId = new mongoose.Types.ObjectId(session.workspaceId);

  const imports = await LeadImport.find({ workspaceId })
    .sort({ importedAt: -1 })
    .limit(100)
    .populate({ path: "importedBy", select: "name email role" })
    .lean();

  const importIds = imports.map((item) => item._id);
  const assignmentCounts = importIds.length
    ? await Lead.aggregate<{ _id: mongoose.Types.ObjectId; assignedRecords: number }>([
        {
          $match: {
            workspaceId,
            importBatchId: { $in: importIds },
            assignedTo: { $exists: true },
          },
        },
        { $group: { _id: "$importBatchId", assignedRecords: { $sum: 1 } } },
      ])
    : [];
  const assignedMap = new Map(
    assignmentCounts.map((row) => [String(row._id), row.assignedRecords]),
  );

  return ok({
    imports: imports.map((item) => {
      const assignedRecords = assignedMap.get(String(item._id)) ?? 0;
      const successfulRecords = item.successfulRecords ?? 0;
      return {
        ...item,
        assignedRecords,
        pendingRecords: Math.max(successfulRecords - assignedRecords, 0),
        assignmentStatus:
          successfulRecords > 0 && assignedRecords >= successfulRecords
            ? "completed"
            : "pending",
      };
    }),
  });
});
