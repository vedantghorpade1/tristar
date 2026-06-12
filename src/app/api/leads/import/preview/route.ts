import mongoose from "mongoose";
import { withAuth, ok, bad } from "@/lib/api";
import { canImportLeads, type Role } from "@/lib/roles";
import { findDuplicateCsvLeads, normalizeCsvLeads } from "@/lib/csv-leads";

export const POST = withAuth(async ({ req, session }) => {
  if (!canImportLeads(session.role as Role)) {
    return bad("Only Owner and Super Admin can import leads.", 403);
  }

  const body = (await req.json()) as { csvText?: string; fileName?: string };
  if (!body.csvText?.trim()) return bad("CSV file content is required.");

  const workspaceId = new mongoose.Types.ObjectId(session.workspaceId);
  const parsed = normalizeCsvLeads(body.csvText);
  const duplicates = await findDuplicateCsvLeads(workspaceId, parsed.validRows);
  const duplicateKeys = new Set(duplicates.map((r) => `${r.email ?? ""}|${r.phone}`));
  const importableRows = parsed.validRows.filter(
    (r) => !duplicateKeys.has(`${r.email ?? ""}|${r.phone}`),
  );

  return ok({
    fileName: body.fileName ?? "leads.csv",
    totalRecords: parsed.totalRecords,
    validRecords: parsed.validRows.length,
    importableRecords: importableRows.length,
    duplicateRecords: duplicates.length,
    failedRecords: parsed.issues.length,
    preview: importableRows.slice(0, 50),
    issues: [
      ...parsed.issues.slice(0, 100),
      ...duplicates.slice(0, 100).map((row) => ({
        rowNumber: row.rowNumber,
        message: "Duplicate lead already exists by email or phone.",
        data: row.raw,
      })),
    ],
  });
});
