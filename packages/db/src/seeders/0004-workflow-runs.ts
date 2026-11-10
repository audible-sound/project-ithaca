import type { Database } from "../client.js";
import { outreachDrafts } from "../schema/outreach.js";
import { leadQualifications, leadSummaries } from "../schema/reviews.js";
import {
  workflowRunLeads,
  workflowRuns,
  workflowSteps,
} from "../schema/workflows.js";
import {
  exampleLeadIds,
  exampleOutreachDraftIds,
  exampleProfileIds,
  exampleQualificationIds,
  exampleSummaryIds,
  exampleWorkflowRunIds,
  exampleWorkflowStepIds,
  requireExampleOwnerId,
} from "./examples.js";

const summarizeFailureMessage =
  "Summarize stage timed out while drafting the company brief.";

const northwindCriteria = [
  { name: "Industry", result: "Match" },
  { name: "Company size", result: "Match" },
  { name: "Location", result: "Match" },
  { name: "Business need keywords", result: "Match" },
] as const;

const keppelCriteria = [
  { name: "Industry", result: "Match" },
  { name: "Company size", result: "Match" },
  { name: "Location", result: "Match" },
  { name: "Business need keywords", result: "Partial" },
] as const;

const northwindStructuredReport = {
  snapshot:
    "Northwind Analytics is a Singapore software company that sells product analytics and CRM reporting to mid-market B2B teams.",
  whyItFits:
    "It matches the mid-market software profile on industry, company size, location, and need for better lead and pipeline tooling.",
  gap: "Public pages do not name the current CRM stack or annual software budget.",
  nextStep:
    "Ask Jordan how the team prioritises outbound leads today and whether reporting is a blocker.",
  company:
    "Northwind Analytics · Software · 51-200 · Singapore · https://northwindanalytics.example",
  contact: "Jordan Lee · Head of Growth · jordan.lee@northwindanalytics.example",
  source: "About Northwind Analytics · https://northwindanalytics.example/about",
  qualification:
    "Score 82 · Strong fit · Industry, size, location, and keywords all match.",
} as const;

const northwindSummaryText = [
  northwindStructuredReport.snapshot,
  northwindStructuredReport.whyItFits,
  northwindStructuredReport.gap,
  northwindStructuredReport.nextStep,
].join("\n\n");

const northwindSubject =
  "Quick idea for Northwind's mid-market pipeline reporting";
const northwindBody = [
  "Hi Jordan,",
  "",
  "I noticed Northwind Analytics helps B2B teams with product analytics and CRM reporting. We work with similar mid-market software companies in Singapore that want cleaner lead qualification and outreach.",
  "",
  "Would you be open to a short call next week to compare notes on how your growth team prioritises outbound leads?",
  "",
  "Best,",
  "Ada Lim",
].join("\n");

function minutesAgo(base: Date, minutes: number): Date {
  return new Date(base.getTime() - minutes * 60_000);
}

export async function seed(database: Database): Promise<void> {
  const userId = await requireExampleOwnerId(database);
  const now = new Date();
  const completedStartedAt = minutesAgo(now, 90);
  const completedCompletedAt = minutesAgo(now, 75);
  const failedStartedAt = minutesAgo(now, 40);
  const failedCompletedAt = minutesAgo(now, 35);

  await database
    .insert(workflowRuns)
    .values({
      workflowRunId: exampleWorkflowRunIds.completed,
      userId,
      icpId: exampleProfileIds.software,
      status: "completed",
      errorMessage: null,
      startedAt: completedStartedAt,
      completedAt: completedCompletedAt,
    })
    .onConflictDoUpdate({
      target: workflowRuns.workflowRunId,
      set: {
        userId,
        icpId: exampleProfileIds.software,
        status: "completed",
        errorMessage: null,
        startedAt: completedStartedAt,
        completedAt: completedCompletedAt,
      },
    });

  await database
    .insert(workflowRuns)
    .values({
      workflowRunId: exampleWorkflowRunIds.failed,
      userId,
      icpId: exampleProfileIds.logistics,
      status: "failed",
      errorMessage: summarizeFailureMessage,
      startedAt: failedStartedAt,
      completedAt: failedCompletedAt,
    })
    .onConflictDoUpdate({
      target: workflowRuns.workflowRunId,
      set: {
        userId,
        icpId: exampleProfileIds.logistics,
        status: "failed",
        errorMessage: summarizeFailureMessage,
        startedAt: failedStartedAt,
        completedAt: failedCompletedAt,
      },
    });

  const completedSteps = [
    {
      workflowStepId: exampleWorkflowStepIds.completedIdentify,
      stepType: "identify",
      startedAt: completedStartedAt,
      completedAt: minutesAgo(now, 86),
      durationMs: 4 * 60_000,
    },
    {
      workflowStepId: exampleWorkflowStepIds.completedQualify,
      stepType: "qualify",
      startedAt: minutesAgo(now, 86),
      completedAt: minutesAgo(now, 82),
      durationMs: 4 * 60_000,
    },
    {
      workflowStepId: exampleWorkflowStepIds.completedSummarize,
      stepType: "summarize",
      startedAt: minutesAgo(now, 82),
      completedAt: minutesAgo(now, 78),
      durationMs: 4 * 60_000,
    },
    {
      workflowStepId: exampleWorkflowStepIds.completedDraft,
      stepType: "draft",
      startedAt: minutesAgo(now, 78),
      completedAt: completedCompletedAt,
      durationMs: 3 * 60_000,
    },
  ] as const;

  for (const step of completedSteps) {
    await database
      .insert(workflowSteps)
      .values({
        workflowStepId: step.workflowStepId,
        workflowRunId: exampleWorkflowRunIds.completed,
        stepType: step.stepType,
        status: "completed",
        attemptCount: 1,
        errorMessage: null,
        startedAt: step.startedAt,
        completedAt: step.completedAt,
        durationMs: step.durationMs,
      })
      .onConflictDoUpdate({
        target: workflowSteps.workflowStepId,
        set: {
          workflowRunId: exampleWorkflowRunIds.completed,
          stepType: step.stepType,
          status: "completed",
          attemptCount: 1,
          errorMessage: null,
          startedAt: step.startedAt,
          completedAt: step.completedAt,
          durationMs: step.durationMs,
        },
      });
  }

  const failedSteps = [
    {
      workflowStepId: exampleWorkflowStepIds.failedIdentify,
      stepType: "identify",
      status: "completed",
      attemptCount: 1,
      errorMessage: null,
      startedAt: failedStartedAt,
      completedAt: minutesAgo(now, 38),
      durationMs: 2 * 60_000,
    },
    {
      workflowStepId: exampleWorkflowStepIds.failedQualify,
      stepType: "qualify",
      status: "completed",
      attemptCount: 1,
      errorMessage: null,
      startedAt: minutesAgo(now, 38),
      completedAt: minutesAgo(now, 36),
      durationMs: 2 * 60_000,
    },
    {
      workflowStepId: exampleWorkflowStepIds.failedSummarize,
      stepType: "summarize",
      status: "failed",
      attemptCount: 2,
      errorMessage: summarizeFailureMessage,
      startedAt: minutesAgo(now, 36),
      completedAt: failedCompletedAt,
      durationMs: 60_000,
    },
    {
      workflowStepId: exampleWorkflowStepIds.failedDraft,
      stepType: "draft",
      status: "skipped",
      attemptCount: 0,
      errorMessage: null,
      startedAt: null,
      completedAt: null,
      durationMs: null,
    },
  ] as const;

  for (const step of failedSteps) {
    await database
      .insert(workflowSteps)
      .values({
        workflowStepId: step.workflowStepId,
        workflowRunId: exampleWorkflowRunIds.failed,
        stepType: step.stepType,
        status: step.status,
        attemptCount: step.attemptCount,
        errorMessage: step.errorMessage,
        startedAt: step.startedAt,
        completedAt: step.completedAt,
        durationMs: step.durationMs,
      })
      .onConflictDoUpdate({
        target: workflowSteps.workflowStepId,
        set: {
          workflowRunId: exampleWorkflowRunIds.failed,
          stepType: step.stepType,
          status: step.status,
          attemptCount: step.attemptCount,
          errorMessage: step.errorMessage,
          startedAt: step.startedAt,
          completedAt: step.completedAt,
          durationMs: step.durationMs,
        },
      });
  }

  await database
    .insert(workflowRunLeads)
    .values({
      workflowRunId: exampleWorkflowRunIds.completed,
      leadId: exampleLeadIds.northwindAnalytics,
      currentStage: "done",
      status: "completed",
      attemptCount: 1,
      errorMessage: null,
    })
    .onConflictDoUpdate({
      target: [
        workflowRunLeads.workflowRunId,
        workflowRunLeads.leadId,
      ],
      set: {
        currentStage: "done",
        status: "completed",
        attemptCount: 1,
        errorMessage: null,
      },
    });

  await database
    .insert(workflowRunLeads)
    .values({
      workflowRunId: exampleWorkflowRunIds.failed,
      leadId: exampleLeadIds.keppelFreight,
      currentStage: "summarize",
      status: "failed",
      attemptCount: 2,
      errorMessage: summarizeFailureMessage,
    })
    .onConflictDoUpdate({
      target: [
        workflowRunLeads.workflowRunId,
        workflowRunLeads.leadId,
      ],
      set: {
        currentStage: "summarize",
        status: "failed",
        attemptCount: 2,
        errorMessage: summarizeFailureMessage,
      },
    });

  await database
    .insert(leadQualifications)
    .values({
      qualificationId: exampleQualificationIds.northwindAnalytics,
      leadId: exampleLeadIds.northwindAnalytics,
      workflowRunId: exampleWorkflowRunIds.completed,
      score: "82",
      agentScore: "82",
      priorityRank: 1,
      priorityLabel: "high",
      fitLabel: "Strong fit",
      explanation:
        "Northwind matches the mid-market software profile on industry, size, location, and need for better lead qualification.",
      agentExplanation:
        "Northwind matches the mid-market software profile on industry, size, location, and need for better lead qualification.",
      evidence: [
        "Company site lists product analytics and CRM reporting for B2B teams.",
        "Headcount and Singapore base sit inside the profile range.",
      ],
      criteriaBreakdown: [...northwindCriteria],
      isUserOverride: false,
      reviewedByUserId: null,
      overriddenAt: null,
      overrideReason: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: leadQualifications.qualificationId,
      set: {
        leadId: exampleLeadIds.northwindAnalytics,
        workflowRunId: exampleWorkflowRunIds.completed,
        score: "82",
        agentScore: "82",
        priorityRank: 1,
        priorityLabel: "high",
        fitLabel: "Strong fit",
        explanation:
          "Northwind matches the mid-market software profile on industry, size, location, and need for better lead qualification.",
        agentExplanation:
          "Northwind matches the mid-market software profile on industry, size, location, and need for better lead qualification.",
        evidence: [
          "Company site lists product analytics and CRM reporting for B2B teams.",
          "Headcount and Singapore base sit inside the profile range.",
        ],
        criteriaBreakdown: [...northwindCriteria],
        isUserOverride: false,
        reviewedByUserId: null,
        overriddenAt: null,
        overrideReason: null,
        updatedAt: now,
      },
    });

  await database
    .insert(leadQualifications)
    .values({
      qualificationId: exampleQualificationIds.keppelFreight,
      leadId: exampleLeadIds.keppelFreight,
      workflowRunId: exampleWorkflowRunIds.failed,
      score: "58",
      agentScore: "58",
      priorityRank: 1,
      priorityLabel: "medium",
      fitLabel: "Partial fit",
      explanation:
        "Keppel Freight matches logistics and size, but the public need signal for digital tooling is only partial.",
      agentExplanation:
        "Keppel Freight matches logistics and size, but the public need signal for digital tooling is only partial.",
      evidence: [
        "Regional freight and warehouse operations across Singapore and Malaysia.",
        "Company size falls inside the 201-1000 band.",
      ],
      criteriaBreakdown: [...keppelCriteria],
      isUserOverride: false,
      reviewedByUserId: null,
      overriddenAt: null,
      overrideReason: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: leadQualifications.qualificationId,
      set: {
        leadId: exampleLeadIds.keppelFreight,
        workflowRunId: exampleWorkflowRunIds.failed,
        score: "58",
        agentScore: "58",
        priorityRank: 1,
        priorityLabel: "medium",
        fitLabel: "Partial fit",
        explanation:
          "Keppel Freight matches logistics and size, but the public need signal for digital tooling is only partial.",
        agentExplanation:
          "Keppel Freight matches logistics and size, but the public need signal for digital tooling is only partial.",
        evidence: [
          "Regional freight and warehouse operations across Singapore and Malaysia.",
          "Company size falls inside the 201-1000 band.",
        ],
        criteriaBreakdown: [...keppelCriteria],
        isUserOverride: false,
        reviewedByUserId: null,
        overriddenAt: null,
        overrideReason: null,
        updatedAt: now,
      },
    });

  await database
    .insert(leadSummaries)
    .values({
      summaryId: exampleSummaryIds.northwindAnalytics,
      leadId: exampleLeadIds.northwindAnalytics,
      workflowRunId: exampleWorkflowRunIds.completed,
      summaryText: northwindSummaryText,
      structuredReport: northwindStructuredReport,
      isUserOverride: false,
      reviewedByUserId: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: leadSummaries.summaryId,
      set: {
        leadId: exampleLeadIds.northwindAnalytics,
        workflowRunId: exampleWorkflowRunIds.completed,
        summaryText: northwindSummaryText,
        structuredReport: northwindStructuredReport,
        isUserOverride: false,
        reviewedByUserId: null,
        updatedAt: now,
      },
    });

  await database
    .insert(outreachDrafts)
    .values({
      outreachDraftId: exampleOutreachDraftIds.northwindAnalytics,
      leadId: exampleLeadIds.northwindAnalytics,
      workflowRunId: exampleWorkflowRunIds.completed,
      subject: northwindSubject,
      body: northwindBody,
      generatedSubject: northwindSubject,
      generatedBody: northwindBody,
      status: "draft",
      isUserEdited: false,
      approvedByUserId: null,
      approvedAt: null,
      rejectedByUserId: null,
      rejectedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: outreachDrafts.outreachDraftId,
      set: {
        leadId: exampleLeadIds.northwindAnalytics,
        workflowRunId: exampleWorkflowRunIds.completed,
        subject: northwindSubject,
        body: northwindBody,
        generatedSubject: northwindSubject,
        generatedBody: northwindBody,
        status: "draft",
        isUserEdited: false,
        approvedByUserId: null,
        approvedAt: null,
        rejectedByUserId: null,
        rejectedAt: null,
        updatedAt: now,
      },
    });
}
