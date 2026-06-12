import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const LeadImportSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    fileName: { type: String, required: true },
    importedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    importedAt: { type: Date, default: Date.now, index: true },
    totalRecords: { type: Number, default: 0 },
    successfulRecords: { type: Number, default: 0 },
    failedRecords: { type: Number, default: 0 },
    duplicateRecords: { type: Number, default: 0 },
    status: { type: String, enum: ["completed", "failed"], default: "completed", index: true },
    importErrors: [
      {
        rowNumber: Number,
        message: String,
        data: Schema.Types.Mixed,
      },
    ],
  },
  { timestamps: true },
);

LeadImportSchema.index({ workspaceId: 1, importedAt: -1 });

export type LeadImportDoc = InferSchemaType<typeof LeadImportSchema> & {
  _id: mongoose.Types.ObjectId;
};

const LeadImport =
  (mongoose.models.LeadImport as Model<LeadImportDoc>) ||
  mongoose.model<LeadImportDoc>("LeadImport", LeadImportSchema);

export default LeadImport;
