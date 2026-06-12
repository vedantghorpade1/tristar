import mongoose from "mongoose";
import Lead from "@/models/Lead";

export interface CsvLeadRow {
  rowNumber: number;
  name: string;
  phone: string;
  email?: string;
  source?: string;
  stage?: string;
  description?: string;
  raw: Record<string, string>;
}

export interface CsvLeadIssue {
  rowNumber: number;
  message: string;
  data?: Record<string, string>;
}

const SOURCE_VALUES = new Set([
  "walkin",
  "channel_partner",
  "telecalling",
  "website",
  "whatsapp_bot",
  "facebook",
  "instagram",
  "google_ads",
  "magicbricks",
  "99acres",
  "housing",
  "newspaper",
  "hoarding",
  "referral",
  "exhibition",
  "import",
  "api",
  "other",
]);

const HEADER_ALIASES: Record<string, keyof Omit<CsvLeadRow, "rowNumber" | "raw">> = {
  name: "name",
  full_name: "name",
  fullname: "name",
  customer_name: "name",
  lead_name: "name",
  phone: "phone",
  mobile: "phone",
  mobile_number: "phone",
  phone_number: "phone",
  primary_phone: "phone",
  contact_number: "phone",
  email: "email",
  email_id: "email",
  source: "source",
  lead_source: "source",
  status: "stage",
  stage: "stage",
  lead_status: "stage",
  description: "description",
  notes: "description",
  remark: "description",
  remarks: "description",
};

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);

  const [headers = [], ...body] = rows;
  const keys = headers.map((h) => normalizeHeader(h));
  return body.map((values) => {
    const out: Record<string, string> = {};
    keys.forEach((key, idx) => {
      if (key) out[key] = (values[idx] ?? "").trim();
    });
    return out;
  });
}

export function normalizeCsvLeads(text: string) {
  const records = parseCsv(text);
  const validRows: CsvLeadRow[] = [];
  const issues: CsvLeadIssue[] = [];
  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();

  records.forEach((record, idx) => {
    const mapped: Partial<CsvLeadRow> = {};
    for (const [key, value] of Object.entries(record)) {
      const alias = HEADER_ALIASES[key];
      if (alias && value) mapped[alias] = value;
    }

    const rowNumber = idx + 2;
    const phone = normalizePhone(mapped.phone ?? "");
    const email = (mapped.email ?? "").trim().toLowerCase();
    const name = (mapped.name ?? "").trim();
    if (!name || !phone) {
      issues.push({ rowNumber, message: "Name and phone are required.", data: record });
      return;
    }
    if (email && seenEmails.has(email)) {
      issues.push({ rowNumber, message: "Duplicate email inside this file.", data: record });
      return;
    }
    if (seenPhones.has(phone)) {
      issues.push({ rowNumber, message: "Duplicate phone inside this file.", data: record });
      return;
    }
    if (email) seenEmails.add(email);
    seenPhones.add(phone);

    const sourceInput = normalizeHeader(mapped.source ?? "import");
    validRows.push({
      rowNumber,
      name,
      phone,
      email: email || undefined,
      source: SOURCE_VALUES.has(sourceInput) ? sourceInput : "import",
      stage: normalizeHeader(mapped.stage ?? "new") || "new",
      description: mapped.description,
      raw: record,
    });
  });

  return { totalRecords: records.length, validRows, issues };
}

export async function findDuplicateCsvLeads(
  workspaceId: mongoose.Types.ObjectId,
  rows: CsvLeadRow[],
) {
  const phones = [...new Set(rows.map((r) => r.phone))];
  const emails = [...new Set(rows.map((r) => r.email).filter(Boolean))];
  const existing = await Lead.find({
    workspaceId,
    $or: [
      { "contact.primaryPhone": { $in: phones } },
      ...(emails.length ? [{ "contact.email": { $in: emails } }] : []),
    ],
  })
    .select("contact.primaryPhone contact.email")
    .lean();

  const duplicatePhones = new Set(existing.map((l) => l.contact.primaryPhone));
  const duplicateEmails = new Set(existing.map((l) => l.contact.email).filter(Boolean));
  return rows.filter(
    (r) => duplicatePhones.has(r.phone) || (r.email && duplicateEmails.has(r.email)),
  );
}

export function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
