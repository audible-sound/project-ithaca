import type {
  WorkflowLeadStatus,
  WorkflowRunStatus,
  WorkflowStage,
  WorkflowStepStatus,
  WorkflowStepType,
} from "@ithaca/shared";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { requireDb } from "../client.js";
import { companies, leads } from "../schema/leads.js";
import type {
  TokenUsage,
  TokenUsageAgentType,
  WorkflowRun,
  WorkflowRunLead,
  WorkflowStep,
} from "../schema/workflows.js";
import {
  tokenUsages,
  workflowRunLeads,
  workflowRuns,
  workflowSteps,
} from "../schema/workflows.js";

export type WorkflowRunDraft = {
  userId: string;
  icpId: string;
  status: WorkflowRunStatus;
  /** How many companies identify should search for. */
  leadCount: number;
};

export type WorkflowStepDraft = {
  workflowRunId: string;
  stepType: WorkflowStepType;
  status: WorkflowStepStatus;
  attemptCount: number;
};

export type WorkflowRunLeadDraft = {
  workflowRunId: string;
  leadId: string;
  currentStage: WorkflowStage;
  status: WorkflowLeadStatus;
  attemptCount?: number;
};

export type TokenUsageDraft = {
  workflowRunId: string;
  workflowStepId: string;
  agentType: TokenUsageAgentType;
  modelName: string;
  estimatedCost: string;
  promptTokens?: number;
  completionTokens?: number;
};

export type WorkflowRunStatusPatch = {
  status: WorkflowRunStatus;
  errorMessage?: string | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
};

export type WorkflowStepStatusPatch = {
  status: WorkflowStepStatus;
  attemptCount?: number;
  errorMessage?: string | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  durationMs?: number | null;
};

export type WorkflowRunLeadStatusPatch = {
  currentStage?: WorkflowStage;
  status?: WorkflowLeadStatus;
  attemptCount?: number;
  errorMessage?: string | null;
};

export async function findWorkflowRunById(
  workflowRunId: string,
  userId: string,
): Promise<WorkflowRun | null> {
  const rows = await requireDb()
    .select()
    .from(workflowRuns)
    .where(
      and(
        eq(workflowRuns.workflowRunId, workflowRunId),
        eq(workflowRuns.userId, userId),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function findWorkflowRunByIcpId(
  icpId: string,
): Promise<WorkflowRun | null> {
  const rows = await requireDb()
    .select()
    .from(workflowRuns)
    .where(eq(workflowRuns.icpId, icpId))
    .limit(1);

  return rows[0] ?? null;
}

/**
 * Lists workflow runs by a user's ID.
 * @param userId - The ID of the user who owns the workflow runs.
 * @returns The workflow runs if found, otherwise an empty array.
 */
export async function listWorkflowRunsByUser(
  userId: string,
): Promise<WorkflowRun[]> {
  return requireDb()
    .select()
    .from(workflowRuns)
    .where(eq(workflowRuns.userId, userId))
    .orderBy(desc(workflowRuns.startedAt), desc(workflowRuns.workflowRunId));
}

/**
 * Lists workflow steps by a workflow run's ID.
 * @param workflowRunId - The ID of the workflow run to list steps for.
 * @returns The workflow steps if found, otherwise an empty array.
 */
export async function listWorkflowStepsByRunId(
  workflowRunId: string,
): Promise<WorkflowStep[]> {
  return requireDb()
    .select()
    .from(workflowSteps)
    .where(eq(workflowSteps.workflowRunId, workflowRunId))
    .orderBy(
      sql`CASE ${workflowSteps.stepType}
        WHEN 'identify' THEN 1
        WHEN 'qualify' THEN 2
        WHEN 'summarize' THEN 3
        WHEN 'draft' THEN 4
        ELSE 5
      END`,
      asc(workflowSteps.workflowStepId),
    );
}

export type WorkflowRunLeadListRow = WorkflowRunLead & {
  companyName: string;
  sourceType: string;
};

/**
 * Lists workflow run leads by a workflow run's ID, including soft-deleted leads.
 * @param workflowRunId - The ID of the workflow run to list leads for.
 * @returns The workflow run leads if found, otherwise an empty array.
 */
export async function listWorkflowRunLeadsByRunId(
  workflowRunId: string,
): Promise<WorkflowRunLeadListRow[]> {
  return requireDb()
    .select({
      workflowRunId: workflowRunLeads.workflowRunId,
      leadId: workflowRunLeads.leadId,
      currentStage: workflowRunLeads.currentStage,
      status: workflowRunLeads.status,
      attemptCount: workflowRunLeads.attemptCount,
      errorMessage: workflowRunLeads.errorMessage,
      companyName: companies.name,
      sourceType: leads.sourceType,
    })
    .from(workflowRunLeads)
    .innerJoin(leads, eq(workflowRunLeads.leadId, leads.leadId))
    .innerJoin(companies, eq(leads.companyId, companies.companyId))
    .where(eq(workflowRunLeads.workflowRunId, workflowRunId))
    .orderBy(asc(workflowRunLeads.leadId));
}

export type WorkflowRunLeadByLeadRow = WorkflowRunLead & {
  runStatus: string;
  runStartedAt: Date | null;
};


/**
 * Find the workflow run stages for a lead.
 * @param leadId - The ID of the lead to list workflow run leads for.
 * @returns The workflow run leads if found, otherwise an empty array.
 */
export async function listWorkflowRunLeadsByLeadId(
  leadId: string,
): Promise<WorkflowRunLeadByLeadRow[]> {
  const rows = await requireDb()
    .select({
      workflowRunId: workflowRunLeads.workflowRunId,
      leadId: workflowRunLeads.leadId,
      currentStage: workflowRunLeads.currentStage,
      status: workflowRunLeads.status,
      attemptCount: workflowRunLeads.attemptCount,
      errorMessage: workflowRunLeads.errorMessage,
      runStatus: workflowRuns.status,
      runStartedAt: workflowRuns.startedAt,
    })
    .from(workflowRunLeads)
    .innerJoin(
      workflowRuns,
      eq(workflowRunLeads.workflowRunId, workflowRuns.workflowRunId),
    )
    .where(eq(workflowRunLeads.leadId, leadId))
    .orderBy(
      sql`${workflowRuns.startedAt} DESC NULLS LAST`,
      desc(workflowRuns.workflowRunId),
    );

  return rows;
}

export async function insertWorkflowRun(
  draft: WorkflowRunDraft,
): Promise<WorkflowRun> {
  const rows = await requireDb()
    .insert(workflowRuns)
    .values({
      userId: draft.userId,
      icpId: draft.icpId,
      status: draft.status,
      leadCount: draft.leadCount,
      errorMessage: null,
      startedAt: null,
      completedAt: null,
    })
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Workflow run was not created.");
  }

  return row;
}

/**
 * Inserts workflow steps for a workflow run.
 * @param drafts - The workflow steps to insert.
 * @returns The workflow steps if inserted, otherwise an empty array.
 */
export async function insertWorkflowSteps(
  drafts: WorkflowStepDraft[],
): Promise<WorkflowStep[]> {
  if (drafts.length === 0) {
    return [];
  }

  const rows = await requireDb()
    .insert(workflowSteps)
    .values(
      drafts.map((draft) => ({
        workflowRunId: draft.workflowRunId,
        stepType: draft.stepType,
        status: draft.status,
        attemptCount: draft.attemptCount,
        errorMessage: null,
        startedAt: null,
        completedAt: null,
        durationMs: null,
      })),
    )
    .returning();

  if (rows.length !== drafts.length) {
    throw new Error("Workflow steps were not created.");
  }

  return rows;
}

/**
 * Inserts workflow run leads for a workflow run.
 * @param drafts - The workflow run leads to insert.
 * @returns The workflow run leads if inserted, otherwise an empty array.
 */
export async function insertWorkflowRunLeads(
  drafts: WorkflowRunLeadDraft[],
): Promise<WorkflowRunLead[]> {
  if (drafts.length === 0) {
    return [];
  }

  const rows = await requireDb()
    .insert(workflowRunLeads)
    .values(
      drafts.map((draft) => ({
        workflowRunId: draft.workflowRunId,
        leadId: draft.leadId,
        currentStage: draft.currentStage,
        status: draft.status,
        attemptCount: draft.attemptCount ?? 0,
        errorMessage: null,
      })),
    )
    .returning();

  if (rows.length !== drafts.length) {
    throw new Error("Workflow run leads were not created.");
  }

  return rows;
}

export type TokenUsageByRunRow = {
  workflowRunId: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCost: string;
};

export type TokenUsageByStepRow = {
  workflowStepId: string;
  estimatedCost: string;
};

/**
 * Sums estimated cost per workflow step for one run.
 * Rows without a workflow step id are left out.
 * @param workflowRunId - The run whose step costs to sum.
 */
export async function listTokenUsageByWorkflowStepIds(
  workflowRunId: string,
): Promise<TokenUsageByStepRow[]> {
  const rows = await requireDb()
    .select({
      workflowStepId: tokenUsages.workflowStepId,
      estimatedCost: sql<string>`coalesce(sum(${tokenUsages.estimatedCost}), 0)::text`,
    })
    .from(tokenUsages)
    .where(
      and(
        eq(tokenUsages.workflowRunId, workflowRunId),
        isNotNull(tokenUsages.workflowStepId),
      ),
    )
    .groupBy(tokenUsages.workflowStepId);

  return rows.flatMap((row) => {
    if (row.workflowStepId === null) {
      return [];
    }
    return [
      {
        workflowStepId: row.workflowStepId,
        estimatedCost: row.estimatedCost,
      },
    ];
  });
}

/**
 * Sums prompt tokens, completion tokens, and estimated cost per workflow run.
 * @param workflowRunIds - Runs to include. Empty returns an empty list.
 */
export async function listTokenUsageByWorkflowRunIds(
  workflowRunIds: string[],
): Promise<TokenUsageByRunRow[]> {
  if (workflowRunIds.length === 0) {
    return [];
  }

  const rows = await requireDb()
    .select({
      workflowRunId: tokenUsages.workflowRunId,
      promptTokens: sql<number>`coalesce(sum(${tokenUsages.promptTokens}), 0)::int`,
      completionTokens: sql<number>`coalesce(sum(${tokenUsages.completionTokens}), 0)::int`,
      estimatedCost: sql<string>`coalesce(sum(${tokenUsages.estimatedCost}), 0)::text`,
    })
    .from(tokenUsages)
    .where(inArray(tokenUsages.workflowRunId, workflowRunIds))
    .groupBy(tokenUsages.workflowRunId);

  return rows;
}

export async function insertTokenUsage(
  draft: TokenUsageDraft,
): Promise<TokenUsage> {
  const rows = await requireDb()
    .insert(tokenUsages)
    .values({
      workflowRunId: draft.workflowRunId,
      workflowStepId: draft.workflowStepId,
      agentType: draft.agentType,
      modelName: draft.modelName,
      promptTokens: draft.promptTokens ?? null,
      completionTokens: draft.completionTokens ?? null,
      estimatedCost: draft.estimatedCost,
      createdAt: new Date(),
    })
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Token usage was not created.");
  }

  return row;
}

/**
 * Updates the status of a workflow run.
 * @param workflowRunId - The ID of the workflow run to update.
 * @param patch - The status patch to apply.
 * @returns The workflow run if updated, otherwise null.
 */
export async function updateWorkflowRunStatus(
  workflowRunId: string,
  patch: WorkflowRunStatusPatch,
): Promise<WorkflowRun> {
  const rows = await requireDb()
    .update(workflowRuns)
    .set(patch)
    .where(eq(workflowRuns.workflowRunId, workflowRunId))
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Workflow run was not updated.");
  }

  return row;
}

/**
 * Updates the status of a workflow step.
 * @param workflowStepId - The ID of the workflow step to update.
 * @param patch - The status patch to apply.
 * @returns The workflow step if updated, otherwise null.
 */
export async function updateWorkflowStepStatus(
  workflowStepId: string,
  patch: WorkflowStepStatusPatch,
): Promise<WorkflowStep> {
  const rows = await requireDb()
    .update(workflowSteps)
    .set(patch)
    .where(eq(workflowSteps.workflowStepId, workflowStepId))
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Workflow step was not updated.");
  }

  return row;
}

/**
 * Updates the status of a workflow run lead.
 * @param workflowRunId - The ID of the workflow run to update.
 * @param leadId - The ID of the lead to update.
 * @param patch - The status patch to apply.
 * @returns The workflow run lead if updated, otherwise null.
 */
export async function updateWorkflowRunLeadStatus(
  workflowRunId: string,
  leadId: string,
  patch: WorkflowRunLeadStatusPatch,
): Promise<WorkflowRunLead> {
  const rows = await requireDb()
    .update(workflowRunLeads)
    .set(patch)
    .where(
      and(
        eq(workflowRunLeads.workflowRunId, workflowRunId),
        eq(workflowRunLeads.leadId, leadId),
      ),
    )
    .returning();

  const row = rows[0];
  if (!row) {
    throw new Error("Workflow run lead was not updated.");
  }

  return row;
}

const retryableLeadStages = ["qualify", "summarize", "draft"] as const;

/**
 * Claims a failed lead for a manual retry. Increments attempt_count only when
 * the lead is still failed at qualify, summarize, or draft.
 * @returns The claimed row, or null when the lead cannot be retried.
 */
export async function claimFailedWorkflowRunLead(
  workflowRunId: string,
  leadId: string,
): Promise<WorkflowRunLead | null> {
  const rows = await requireDb()
    .update(workflowRunLeads)
    .set({
      status: "running",
      errorMessage: null,
      attemptCount: sql`${workflowRunLeads.attemptCount} + 1`,
    })
    .where(
      and(
        eq(workflowRunLeads.workflowRunId, workflowRunId),
        eq(workflowRunLeads.leadId, leadId),
        eq(workflowRunLeads.status, "failed"),
        inArray(workflowRunLeads.currentStage, [...retryableLeadStages]),
      ),
    )
    .returning();

  return rows[0] ?? null;
}

/**
 * Claims a failed workflow step for a manual retry. Increments attempt_count
 * only when the step is still failed.
 * @returns The claimed row, or null when the step cannot be retried.
 */
export async function claimFailedWorkflowStep(
  workflowStepId: string,
): Promise<WorkflowStep | null> {
  const rows = await requireDb()
    .update(workflowSteps)
    .set({
      status: "running",
      errorMessage: null,
      startedAt: new Date(),
      completedAt: null,
      durationMs: null,
      attemptCount: sql`${workflowSteps.attemptCount} + 1`,
    })
    .where(
      and(
        eq(workflowSteps.workflowStepId, workflowStepId),
        eq(workflowSteps.status, "failed"),
      ),
    )
    .returning();

  return rows[0] ?? null;
}

/**
 * Finds one workflow step for a run by step type.
 */
export async function findWorkflowStepByRunAndType(
  workflowRunId: string,
  stepType: WorkflowStepType,
): Promise<WorkflowStep | null> {
  const rows = await requireDb()
    .select()
    .from(workflowSteps)
    .where(
      and(
        eq(workflowSteps.workflowRunId, workflowRunId),
        eq(workflowSteps.stepType, stepType),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}
