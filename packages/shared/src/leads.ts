/**
 * A lead is one company moving through identify, qualify, summarize, draft, and follow-up.
 */

/** Ideal customer profile linked to a lead through a workflow run. */
export interface LeadListIcp {
  icpId: string;
  name: string;
}

/** Short lead used when choosing companies for a workflow run (`GET /leads`). */
export interface LeadSummary {
  leadId: string;
  companyName: string;
  /** `manual` was entered by a user. `identified` was found by the identify agent. */
  sourceType: "manual" | "identified";
  /**
   * Profiles from workflow runs that included this lead.
   * Empty when the lead has never been in a run. Each profile appears once.
   */
  icps: LeadListIcp[];
}

/** Body of `GET /leads`. */
export interface ListLeadsResponse {
  leads: LeadSummary[];
}

/**
 * Stage shown on the leads table.
 * Workflow progress (`identify` through `done`) plus lifecycle states
 */
export const leadListStages = [
  "not_started",
  "identify",
  "qualify",
  "summarize",
  "draft",
  "done",
  "follow_up",
  "closed",
] as const;
export type LeadListStage = (typeof leadListStages)[number];

/** Qualification priority. Null until the qualify stage has scored the lead. */
export const leadPriorities = ["high", "medium", "low"] as const;
export type LeadPriority = (typeof leadPriorities)[number];

/** Follow-up column on the leads table. Null means a dash. */
export const leadFollowUpIndicators = ["due", "snoozed", "replied"] as const;
export type LeadFollowUpIndicator =
  (typeof leadFollowUpIndicators)[number] | null;

/** Follow-up status stored on the send or Done delivery. */
export const leadFollowUpStatuses = ["open", "snoozed", "replied"] as const;
export type LeadFollowUpStatus = (typeof leadFollowUpStatuses)[number];

/** One row on the Leads page (`GET /leads/all`). */
export interface LeadListItem {
  leadId: string;
  companyName: string;
  /** User who created the lead. Null when the lead has no owner. */
  ownerId: string | null;
  ownerName: string | null;
  /** Primary contact. Null until a contact is known. */
  contactName: string | null;
  sourceType: "manual" | "identified";
  /** Qualification score. Null until the lead is qualified. An override replaces the agent score. */
  score: number | null;
  priority: LeadPriority | null;
  /** True when a person replaced the agent suitability score. */
  qualificationOverridden: boolean;
  stage: LeadListStage;
  /** True when the Follow-up column shows Due. */
  followUpDue: boolean;
  /**
   * Follow-up column: due, snoozed, or replied.
   * Null when the column shows a dash.
   */
  followUpIndicator: LeadFollowUpIndicator;
  /**
   * Profiles from workflow runs that included this lead.
   * Empty when the lead has never been in a run. Each profile appears once.
   */
  icps: LeadListIcp[];
}

/** Body of `GET /leads/all`. */
export interface ListLeadListResponse {
  leads: LeadListItem[];
}

/**
 * Steps drawn on the lead detail pipeline, in order.
 * Same agent steps as the list stages, with follow-up as the last step
 * and without `not_started`, `done`, and `closed`.
 */
export const leadPipelineStages = [
  "identify",
  "qualify",
  "summarize",
  "draft",
  "follow_up",
] as const;
export type LeadPipelineStageName = (typeof leadPipelineStages)[number];

/** Progress of one pipeline step on the lead detail page. */
export const leadPipelineStageStatuses = [
  "not_started",
  "waiting",
  "running",
  "completed",
  "failed",
  "current",
] as const;
export type LeadPipelineStageStatus =
  (typeof leadPipelineStageStatuses)[number];

/** One step in `LeadDetail.pipeline`. The array is always all five stages. */
export interface LeadPipelineStage {
  stage: LeadPipelineStageName;
  status: LeadPipelineStageStatus;
}

/** Primary person at the company. Absent on `LeadDetail` until a name is known. */
export interface LeadContactDetail {
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
}

/** A page or record the lead was taken from. Timestamps are ISO strings. */
export interface LeadSource {
  /** Provider name, such as `manual` or `exa`. */
  sourceProvider: string;
  sourceTitle: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
}

/** One ideal-customer check from qualification, such as industry or company size. */
export interface LeadQualificationCriterion {
  name: string;
  result: string;
  /** Per-check score from 0 to 100 when the agent judged this check. */
  score?: number;
  /** Relative 1–5 weight of the feature this check belongs to. */
  weight?: number;
  /** Share of the suitability score from the judged features, as an integer percent. */
  sharePercent?: number;
}

/**
 * Output of the qualify stage.
 * Null on `LeadDetail` until qualification exists.
 */
export interface LeadQualificationDetail {
  /** Score used for ranking. The override score when a person has replaced the agent score. */
  score: number | null;
  /** Agent score. Same as `score` until a person overrides it. */
  agentScore: number | null;
  priority: LeadPriority | null;
  fitLabel: string | null;
  /** Agent explanation. A score override does not replace it. */
  explanation: string | null;
  criteria: LeadQualificationCriterion[];
  evidence: string[];
  /** True when a person replaced the agent suitability score. */
  isUserOverride: boolean;
  /** Why a person replaced the agent score. Null when they did not write one. */
  overrideReason: string | null;
  /** ISO time of the override. Null until a person overrides the score. */
  overriddenAt: string | null;
}

/**
 * Written brief from the summarize stage.
 * This is the company write-up, not the short `LeadSummary` used in lists.
 * Null on `LeadDetail` until a summary exists.
 */
export interface LeadSummaryDetail {
  summaryText: string;
  snapshot: string | null;
  whyItFits: string | null;
  gap: string | null;
  nextStep: string | null;
  /** Company lines. Null until a report stores them. */
  company: string | null;
  /** Contact lines. Null until a report stores them. */
  contact: string | null;
  /** Source lines. Null until a report stores them. */
  source: string | null;
  /** Qualification lines. Null until a report stores them. */
  qualification: string | null;
  /** True when a person edited the agent's summary. */
  isUserOverride: boolean;
}

/**
 * Latest drafted outreach email.
 * Null on `LeadDetail` until the draft stage has produced one.
 */
export interface LeadOutreachDetail {
  subject: string | null;
  /** Email body. Null until the draft stores one. */
  body: string | null;
  /** Subject produced by the draft stage. Null until stored. */
  generatedSubject: string | null;
  /** Body produced by the draft stage. Null until stored. */
  generatedBody: string | null;
  status: string;
  /** True when a person edited the generated draft. */
  isUserEdited: boolean;
  /** ISO time when the draft was approved. Null until approved. */
  approvedAt: string | null;
  /** ISO time when the draft was rejected. Null until rejected. */
  rejectedAt: string | null;
  /** ISO time of the latest draft update. */
  updatedAt: string | null;
  /** Run that produced this draft. */
  workflowRunId: string;
  /**
   * Latest delivery status for this draft.
   * Null until a send is queued. `failed` keeps the lead on Draft.
   */
  deliveryStatus: string | null;
}

/**
 * Delivery and reply timing after outreach is sent.
 * Null on `LeadDetail` until the email has been sent or a follow-up is scheduled.
 * Timestamps are ISO strings.
 */
export interface LeadFollowUpDetail {
  sentAt: string | null;
  dueAt: string | null;
  repliedAt: string | null;
  followedUpAt: string | null;
  followUpCount: number;
  followUpStatus: LeadFollowUpStatus | null;
  closeReason: string | null;
  deliveryStatus: string | null;
}

/** Full lead for the detail page (`GET /leads/:leadId`). Nested sections are null until that stage has run. */
export interface LeadDetail {
  leadId: string;
  companyName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  companySizeBand: string | null;
  description: string | null;
  /** Company mailbox. A person's address stays on `contact` when one is known. */
  companyEmail: string | null;
  companyPhone: string | null;
  companyLinkedinUrl: string | null;
  ownerId: string | null;
  ownerName: string | null;
  sourceType: "manual" | "identified";
  /** Same stage value as the leads table. */
  stage: LeadListStage;
  followUpDue: boolean;
  followUpIndicator: LeadFollowUpIndicator;
  /** ISO timestamps. */
  createdAt: string | null;
  updatedAt: string | null;
  contact: LeadContactDetail | null;
  sources: LeadSource[];
  qualification: LeadQualificationDetail | null;
  summary: LeadSummaryDetail | null;
  outreach: LeadOutreachDetail | null;
  followUp: LeadFollowUpDetail | null;
  pipeline: LeadPipelineStage[];
}

/**
 * Company and contact facts a person can type in.
 * Empty optional fields are null. Source, stage, and owner are not part of this input.
 */
export interface ManualLeadInput {
  companyName: string;
  website: string | null;
  industry: string | null;
  location: string | null;
  /** One of `1-10`, `11-50`, `51-200`, `201-1000`, `1000+`, or null. */
  companySizeBand: string | null;
  description: string | null;
  companyEmail: string | null;
  companyPhone: string | null;
  companyLinkedinUrl: string | null;
  contactName: string | null;
  contactJobTitle: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contactLinkedinUrl: string | null;
}

/** Body of `POST /leads`. */
export type CreateLeadRequest = ManualLeadInput;

/** Body of a successful `POST /leads`. */
export interface CreateLeadResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of `PUT /leads/:leadId`. */
export type UpdateLeadRequest = ManualLeadInput;

/** Body of a successful `PUT /leads/:leadId`. */
export interface UpdateLeadResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `DELETE /leads/:leadId`. */
export interface DeleteLeadResponse {
  message: string;
}

/** Body of `PUT /leads/:leadId/qualification`. */
export interface OverrideLeadQualificationRequest {
  score: number;
  /** Why the score is being replaced. Omit or leave blank to store none. */
  reason?: string;
}

/** Body of a successful `PUT /leads/:leadId/qualification`. */
export interface OverrideLeadQualificationResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of `PUT /leads/:leadId/summary`. `snapshot` is the About the company section. */
export interface EditLeadSummaryRequest {
  summaryText: string;
  snapshot: string;
  whyItFits: string;
  gap: string;
  nextStep: string;
}

/** Body of a successful `PUT /leads/:leadId/summary`. */
export interface EditLeadSummaryResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of `PUT /leads/:leadId/outreach`. */
export interface EditLeadOutreachRequest {
  subject: string;
  body: string;
}

/** Body of a successful `PUT /leads/:leadId/outreach`. */
export interface EditLeadOutreachResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of `POST /leads/:leadId/outreach/revise`. */
export interface ReviseLeadOutreachRequest {
  instruction: string;
  subject: string;
  body: string;
}

/** Body of a successful `POST /leads/:leadId/outreach/revise`. */
export interface ReviseLeadOutreachResponse {
  subject: string;
  body: string;
}

/** Body of a successful `POST /leads/:leadId/outreach/approve`. */
export interface ApproveLeadOutreachResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `POST /leads/:leadId/outreach/reject`. */
export interface RejectLeadOutreachResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `POST /leads/:leadId/outreach/send`. */
export interface SendLeadOutreachResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `POST /leads/:leadId/outreach/done`. */
export interface DoneLeadOutreachResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `POST /leads/:leadId/follow-up/snooze`. */
export interface SnoozeLeadFollowUpResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `POST /leads/:leadId/follow-up/log`. */
export interface LogLeadFollowUpResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of a successful `POST /leads/:leadId/follow-up/replied`. */
export interface RecordLeadFollowUpReplyResponse {
  message: string;
  lead: LeadDetail;
}

/** Body of `POST /leads/:leadId/follow-up/close`. An empty reason is allowed. */
export interface CloseLeadFollowUpRequest {
  reason?: string;
}

/** Body of a successful `POST /leads/:leadId/follow-up/close`. */
export interface CloseLeadFollowUpResponse {
  message: string;
  lead: LeadDetail;
}
