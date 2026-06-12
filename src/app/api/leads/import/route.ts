import mongoose from "mongoose";
import Lead from "@/models/Lead";
import LeadActivity from "@/models/LeadActivity";
import Pipeline, { ensureDefaultPipeline } from "@/models/Pipeline";
import LeadImport from "@/models/LeadImport";
import AuditLog from "@/models/AuditLog";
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
  const userId = new mongoose.Types.ObjectId(session.userId);
  const parsed = normalizeCsvLeads(body.csvText);
  const duplicates = await findDuplicateCsvLeads(workspaceId, parsed.validRows);
  const duplicateKeys = new Set(duplicates.map((r) => `${r.email ?? ""}|${r.phone}`));
  const rows = parsed.validRows.filter((r) => !duplicateKeys.has(`${r.email ?? ""}|${r.phone}`));

  const pipeline =
    (await Pipeline.findOne({ workspaceId, isDefault: true })) ??
    (await ensureDefaultPipeline(workspaceId, userId));
  const validStages = new Set((pipeline.stages ?? []).map((s) => s.key));
  const importedAt = new Date();

  const importDoc = await LeadImport.create({
    workspaceId,
    fileName: body.fileName ?? "leads.csv",
    importedBy: userId,
    importedAt,
    totalRecords: parsed.totalRecords,
    successfulRecords: rows.length,
    failedRecords: parsed.issues.length,
    duplicateRecords: duplicates.length,
    importErrors: [
      ...parsed.issues,
      ...duplicates.map((row) => ({
        rowNumber: row.rowNumber,
        message: "Duplicate lead already exists by email or phone.",
        data: row.raw,
      })),
    ].slice(0, 500),
  });

  const startCount = await Lead.countDocuments({ workspaceId });
  const docs = rows.map((row, idx) => {
    const [firstName = "", ...last] = row.name.split(" ");
    return {
      workspaceId,
      leadNumber: `TS-${importedAt.getFullYear()}-${String(startCount + idx + 1).padStart(5, "0")}`,
      pipelineId: pipeline._id,
      contact: {
        name: row.name,
        firstName,
        lastName: last.join(" "),
        primaryPhone: row.phone,
        email: row.email,
        whatsappOptIn: true,
        emailOptIn: true,
        smsOptIn: true,
        language: "en",
      },
      stage: validStages.has(row.stage ?? "") ? row.stage : (pipeline.stages?.[0]?.key ?? "new"),
      priority: "medium",
      source: { primary: row.source ?? "import", capturedAt: importedAt },
      description: row.description,
      tags: ["csv-import"],
      score: { value: 0, label: "cold", closeProbability: 0 },
      createdBy: userId,
      importBatchId: importDoc._id,
      importedAt,
      importedBy: userId,
      importFileName: importDoc.fileName,
    };
  });

  const inserted = docs.length ? await Lead.insertMany(docs, { ordered: false }) : [];
  if (inserted.length) {
    await LeadActivity.insertMany(
      inserted.map((lead) => ({
        workspaceId,
        leadId: lead._id,
        actorId: userId,
        actorType: "user",
        type: "imported",
        description: `Lead imported from ${importDoc.fileName}.`,
        metadata: { importBatchId: importDoc._id },
        occurredAt: importedAt,
      })),
    );
  }

  await AuditLog.create({
    workspaceId,
    actorId: userId,
    action: "csv_imported",
    entityType: "LeadImport",
    entityId: importDoc._id,
    description: `${inserted.length} leads imported from ${importDoc.fileName}.`,
    metadata: {
      totalRecords: parsed.totalRecords,
      successfulRecords: inserted.length,
      failedRecords: parsed.issues.length,
      duplicateRecords: duplicates.length,
    },
    occurredAt: importedAt,
  });

  return ok({
    import: importDoc,
    successfulRecords: inserted.length,
    failedRecords: parsed.issues.length,
    duplicateRecords: duplicates.length,
  });
});
