import type { LeadPriority, LeadQualificationCriterion } from "./leads.js";
import type { IdealCustomerProfileInput } from "./profiles.js";

/** Agent execution order is fixed. */
export const workflowStepTypes = [
  "identify",
  "qualify",
  "summarize",
  "draft",
] as const;
export type WorkflowStepType = (typeof workflowStepTypes)[number];

export const workflowStages = [
  "identify",
  "qualify",
  "summarize",
  "draft",
  "done",
] as const;
export type WorkflowStage = (typeof workflowStages)[number];

export const workflowRunStatuses = [
  "pending",
  "running",
  "completed",
  "failed",
] as const;
export type WorkflowRunStatus = (typeof workflowRunStatuses)[number];

export const workflowStepStatuses = [
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
] as const;
export type WorkflowStepStatus = (typeof workflowStepStatuses)[number];

export const workflowLeadStatuses = [
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
] as const;
export type WorkflowLeadStatus = (typeof workflowLeadStatuses)[number];

/** Smallest lead count identification accepts. */
export const identificationLeadCountMin = 1;
/** Largest lead count Exa accepts in one company search. */
export const identificationLeadCountMax = 100;
/** Lead count used when the start request omits one. */
export const identificationLeadCountDefault = 10;

const companySearchBaseCost = 0.007;
const companySearchExtraResultCost = 0.001;
const peopleSearchCost = 0.004;
const emailLookupCost = 0.012;
const includedCompanyResults = 10;

function roundIdentificationCost(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export interface IdentificationSearchQuote {
  companySearch: number;
  contactLookup: number;
  total: number;
}

/**
 * Estimates Exa cost for identifying `leadCount` companies.
 * Company search bills from the requested count. Contact lookup is a ceiling
 * that assumes every company gets a people search and an email run.
 */
export function identificationSearchQuote(
  leadCount: number,
): IdentificationSearchQuote {
  const extraResults = Math.max(0, leadCount - includedCompanyResults);
  const companySearch = roundIdentificationCost(
    companySearchBaseCost + extraResults * companySearchExtraResultCost,
  );
  const contactLookup = roundIdentificationCost(
    leadCount * (peopleSearchCost + emailLookupCost),
  );
  return {
    companySearch,
    contactLookup,
    total: roundIdentificationCost(companySearch + contactLookup),
  };
}

export const identificationLeadCountInvalidMessage =
  "Lead count must be a whole number from 1 to 100.";

/**
 * Reads a start-run lead count. Undefined becomes the default of 10.
 * @param value - The request body value, or undefined when omitted.
 */
export function parseIdentificationLeadCount(
  value: unknown,
): number | { message: string } {
  if (value === undefined) {
    return identificationLeadCountDefault;
  }

  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < identificationLeadCountMin ||
    value > identificationLeadCountMax
  ) {
    return { message: identificationLeadCountInvalidMessage };
  }

  return value;
}

export interface LeadWorkflowInput {
  icp: IdealCustomerProfileInput;
  leadIds?: string[];
  /** When true, the run keeps the selected leads and skips identify. */
  useSelectedLeadsOnly?: boolean;
  /** How many companies identify should search for. Omitted means 10. */
  leadCount?: number;
}

export interface IdentifiedLeadCandidate {
  companyName: string;
  website?: string;
  description?: string;
  industry?: string;
  location?: string;
  /** One of `1-10`, `11-50`, `51-200`, `201-1000`, `1000+`. */
  companySizeBand?: string;
  contactName?: string;
  jobTitle?: string;
  /** Company mailbox from the company page. */
  email?: string;
  phone?: string;
  /** Company LinkedIn page. */
  linkedinUrl?: string;
  /** Work email for the contact. Absent when no person matched or enrichment found none. */
  contactEmail?: string;
  /** Public profile URL for the contact. */
  contactLinkedinUrl?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  rawSnippet?: string;
}

/** Primary person at the company, when one is known. */
export interface WorkflowLeadContact {
  fullName: string;
  jobTitle?: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
}

/** A page the lead was taken from. */
export interface WorkflowLeadSource {
  sourceProvider: string;
  sourceTitle?: string;
  sourceUrl?: string;
}

/**
 * Company and contact passed into qualify and summarize.
 * Description is the stored write-up, not the raw source page.
 */
export interface WorkflowLeadContext {
  leadId: string;
  companyName: string;
  website?: string;
  industry?: string;
  location?: string;
  /** One of `1-10`, `11-50`, `51-200`, `201-1000`, `1000+`. */
  companySizeBand?: string;
  description?: string;
  contact?: WorkflowLeadContact;
  /** `manual` was entered by a user. `identified` was found by the identify agent. */
  sourceType?: "manual" | "identified";
  /** Source pages, newest first. Absent when none are stored. */
  sources?: WorkflowLeadSource[];
  /**
   * Recommended sales action from the lead summary.
   * Absent when the lead has no summary next step.
   */
  recommendedNextStep?: string;
}

export const qualificationFitLabels = [
  "Strong fit",
  "Partial fit",
  "Weak fit",
] as const;
export type QualificationFitLabel = (typeof qualificationFitLabels)[number];

/** Priority and fit for a suitability score from 0 to 100. */
export function qualificationLabelsForScore(score: number): {
  priorityLabel: LeadPriority;
  fitLabel: QualificationFitLabel;
} {
  if (score >= 70) {
    return { priorityLabel: "high", fitLabel: "Strong fit" };
  }

  if (score >= 40) {
    return { priorityLabel: "medium", fitLabel: "Partial fit" };
  }

  return { priorityLabel: "low", fitLabel: "Weak fit" };
}

/** Suitability score for one lead. `isUserOverride` stays false for agent output. */
export interface WorkflowLeadQualification {
  leadId: string;
  score: number;
  priorityRank: number;
  priorityLabel: LeadPriority;
  fitLabel: QualificationFitLabel;
  explanation: string;
  evidence: string[];
  criteriaBreakdown: LeadQualificationCriterion[];
  isUserOverride: false;
}

/** Written report sections stored on the lead summary. */
export interface LeadStructuredReport {
  snapshot: string;
  whyItFits: string;
  gap: string;
  nextStep: string;
  /** Company lines. An absent field is `Missing.` */
  company: string;
  /** Contact lines. An absent field is `Missing.` */
  contact: string;
  /** Source lines. An absent field is `Missing.` */
  source: string;
  /** Qualification lines. An absent field is `Missing.` */
  qualification: string;
}

/** Structured summary for one lead. */
export interface WorkflowLeadSummary {
  leadId: string;
  summaryText: string;
  structuredReport: LeadStructuredReport;
}

/**
 * Personalised outreach email produced by the draft stage.
 * Status is always `draft` until a person edits, approves, rejects, or sends it.
 */
export interface WorkflowLeadOutreachDraft {
  leadId: string;
  subject: string;
  body: string;
  status: "draft";
}

/** One lead that a stage could not finish. */
export interface WorkflowLeadStageFailure {
  leadId: string;
  message: string;
}

/** One lead that the draft stage could not personalise. */
export type WorkflowLeadOutreachFailure = WorkflowLeadStageFailure;

/** Token use and dollar cost for one model call in a stage. */
export interface AgentStageUsage {
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCost: number;
}

export interface AgentStageResult {
  stage: Exclude<WorkflowStage, "done">;
  status: "completed" | "failed" | "skipped";
  message: string;
  /** Omitted means this stage did not search any companies. An empty array means identify found no companies. */
  candidates?: IdentifiedLeadCandidate[];
  /** Dollar cost reported by the external provider for this stage, when it returns one. */
  estimatedCost?: number;
  /** Omitted means this stage did not qualify leads. An empty array means qualify had no leads. */
  qualifications?: WorkflowLeadQualification[];
  /** Leads that produced no score. Omitted when every lead was scored. */
  qualificationFailures?: WorkflowLeadStageFailure[];
  /** Omitted means this stage did not summarize leads. An empty array means summarize had no leads. */
  summaries?: WorkflowLeadSummary[];
  /** Leads that produced no summary. Omitted when every lead was summarized. */
  summaryFailures?: WorkflowLeadStageFailure[];
  /** Omitted means this stage did not draft outreach. An empty array means draft had no leads. */
  outreachDrafts?: WorkflowLeadOutreachDraft[];
  /** Leads that produced no draft. Omitted when every lead was drafted. */
  outreachFailures?: WorkflowLeadOutreachFailure[];
  /** Present when this stage called a model. */
  usage?: AgentStageUsage;
  data?: Record<string, unknown>;
}

export interface LeadWorkflowResult {
  status: WorkflowRunStatus;
  stages: AgentStageResult[];
}

export interface WorkflowStep {
  workflowStepId: string;
  stepType: WorkflowStepType;
  status: WorkflowStepStatus;
  attemptCount: number;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  /** Summed provider cost for this step, in dollars, when usage was recorded. */
  estimatedCost?: number;
}

export interface WorkflowRunLead {
  leadId: string;
  companyName: string;
  /** `manual` was entered by a user. `identified` was found by the identify agent. */
  sourceType: "manual" | "identified";
  currentStage: WorkflowStage;
  status: WorkflowLeadStatus;
  attemptCount: number;
  errorMessage: string | null;
}

export interface RetryWorkflowRunRequest {
  leadId?: string;
  /** Only `identify` is accepted. Qualifying stages retry by lead. */
  stepType?: "identify";
}

export interface RetryWorkflowRunResponse {
  message: string;
  workflowRunId: string;
}

export interface WorkflowRunSummary {
  workflowRunId: string;
  icpId: string;
  status: WorkflowRunStatus;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface WorkflowRunDetail extends WorkflowRunSummary {
  steps: WorkflowStep[];
  leads: WorkflowRunLead[];
}

export interface StartWorkflowRunRequest {
  icpId: string;
  leadIds?: string[];
  /** When true, the run keeps the selected leads and skips identify. */
  useSelectedLeadsOnly?: boolean;
  /** How many companies identify should search for. Omitted means 10. */
  leadCount?: number;
}

export interface StartWorkflowRunResponse {
  message: string;
  workflowRunId: string;
}

export interface ListWorkflowRunsResponse {
  runs: WorkflowRunSummary[];
}
