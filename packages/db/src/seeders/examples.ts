import { eq } from "drizzle-orm";
import type { Database } from "../client.js";
import { users } from "../schema/users.js";

/** Shared ids and labels for example seeders. Ignored by the numbered runner. */

export const exampleOwnerEmail = "ada.lim@ithaca.example";

export async function requireExampleOwnerId(
  database: Database,
): Promise<string> {
  const rows = await database
    .select({ userId: users.userId })
    .from(users)
    .where(eq(users.email, exampleOwnerEmail))
    .limit(1);

  const userId = rows[0]?.userId;
  if (userId === undefined) {
    throw new Error(
      `Example owner ${exampleOwnerEmail} was not found. Run the users seeder first.`,
    );
  }

  return userId;
}

export const exampleProfileIds = {
  software: "a1000001-0000-4000-8000-000000000001",
  logistics: "a1000001-0000-4000-8000-000000000002",
  hardware: "a1000001-0000-4000-8000-000000000003",
} as const;

export const exampleProfileNames = {
  software: "Mid-market B2B software, Singapore",
  logistics: "Regional logistics operators",
  hardware: "Consumer hardware retailers",
} as const;

export const exampleCompanyIds = {
  harbourLedger: "a2000001-0000-4000-8000-000000000001",
  northwindAnalytics: "a2000001-0000-4000-8000-000000000002",
  keppelFreight: "a2000001-0000-4000-8000-000000000003",
} as const;

export const exampleContactIds = {
  harbourLedger: "a3000001-0000-4000-8000-000000000001",
  northwindAnalytics: "a3000001-0000-4000-8000-000000000002",
  keppelFreight: "a3000001-0000-4000-8000-000000000003",
} as const;

export const exampleLeadIds = {
  harbourLedger: "a4000001-0000-4000-8000-000000000001",
  northwindAnalytics: "a4000001-0000-4000-8000-000000000002",
  keppelFreight: "a4000001-0000-4000-8000-000000000003",
} as const;

export const exampleSourceReferenceIds = {
  northwindAnalytics: "a5000001-0000-4000-8000-000000000001",
  keppelFreight: "a5000001-0000-4000-8000-000000000002",
} as const;

export const exampleWorkflowRunIds = {
  completed: "a6000001-0000-4000-8000-000000000001",
  failed: "a6000001-0000-4000-8000-000000000002",
} as const;

export const exampleWorkflowStepIds = {
  completedIdentify: "a7000001-0000-4000-8000-000000000001",
  completedQualify: "a7000001-0000-4000-8000-000000000002",
  completedSummarize: "a7000001-0000-4000-8000-000000000003",
  completedDraft: "a7000001-0000-4000-8000-000000000004",
  failedIdentify: "a7000001-0000-4000-8000-000000000005",
  failedQualify: "a7000001-0000-4000-8000-000000000006",
  failedSummarize: "a7000001-0000-4000-8000-000000000007",
  failedDraft: "a7000001-0000-4000-8000-000000000008",
} as const;

export const exampleQualificationIds = {
  northwindAnalytics: "a8000001-0000-4000-8000-000000000001",
  keppelFreight: "a8000001-0000-4000-8000-000000000002",
} as const;

export const exampleSummaryIds = {
  northwindAnalytics: "a9000001-0000-4000-8000-000000000001",
} as const;

export const exampleOutreachDraftIds = {
  northwindAnalytics: "aa000001-0000-4000-8000-000000000001",
} as const;
