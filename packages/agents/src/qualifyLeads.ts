import { generateJson } from "@ithaca/ai-model";
import type { JsonModelRequest, JsonModelResponse } from "@ithaca/ai-model";
import {
  defaultQualificationWeight,
  qualificationLabelsForScore,
  qualificationWeightShares,
  resolveQualificationWeights,
  weightedSuitabilityScore,
  type JudgedFeatureScore,
  type QualificationWeightFeature,
  type QualificationWeights,
} from "@ithaca/shared";
import type {
  AgentStageResult,
  IdealCustomerProfileInput,
  LeadQualificationCriterion,
  WorkflowLeadContact,
  WorkflowLeadContext,
  WorkflowLeadQualification,
  WorkflowLeadStageFailure,
} from "@ithaca/shared";

const suitabilityScoreMessage = "A suitability score is produced for the lead.";
const noLeadsMessage = "Lead qualification completed with no leads.";
const rankedBySuitabilityMessage =
  "Leads ranked by suitability, highest score first.";
const qualificationSystem = [
  "You qualify one B2B sales lead against an ideal customer profile.",
  "Return a JSON object for that lead only.",
  "score is an integer from 0 to 100. 100 is a complete fit and 0 is no fit.",
  "explanation states how each check was measured.",
  "evidence lists the company facts that support the checks.",
  "criteria lists each profile check from the prompt. name is the check name given there. result is the short outcome. score is an integer from 0 to 100 for that check.",
  "leadId must be the lead id from the prompt.",
].join(" ");
const extraCriterionRule = [
  "Budget, business need keywords, and the business-need description, when listed in the prompt, are extra checks.",
  "Judge them only from facts already in the prompt, mainly the company description.",
  "If the lead does not mention that budget or need, omit that optional check.",
  "Raise or lower a check score only when a stated fact supports or contradicts the check.",
].join(" ");
const excludedIndustriesRule = [
  "Excluded industries score is 0 when the company industry matches an excluded industry, otherwise 100.",
].join(" ");

const industryCheck = "Industry";
const excludedIndustriesCheck = "Excluded industries";
const locationCheck = "Location";
const companySizeCheck = "Company size";
const businessNeedKeywordsCheck = "Business need keywords";
const budgetCheck = "Budget";
const businessNeedDescriptionCheck = "Business-need description";
const notJudgedResult = "Not judged";
const excludedDisqualified =
  "Excluded industries disqualified the lead.";
const noCriteriaContributed =
  "No ideal-customer criteria contributed to the score.";

const featureLabels: Record<QualificationWeightFeature, string> = {
  industry: "Industry",
  companySize: "Company size",
  location: "Location",
  budget: "Budget",
  businessNeeds: "Business needs",
};

const checkFeature: Record<string, QualificationWeightFeature | null> = {
  [industryCheck]: "industry",
  [companySizeCheck]: "companySize",
  [locationCheck]: "location",
  [budgetCheck]: "budget",
  [businessNeedKeywordsCheck]: "businessNeeds",
  [businessNeedDescriptionCheck]: "businessNeeds",
  [excludedIndustriesCheck]: null,
};

const qualificationResponseSchema = {
  type: "OBJECT",
  properties: {
    leadId: { type: "STRING" },
    score: { type: "INTEGER", minimum: 0, maximum: 100 },
    explanation: { type: "STRING" },
    evidence: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    criteria: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          result: { type: "STRING" },
          score: { type: "INTEGER", minimum: 0, maximum: 100 },
        },
        required: ["name", "result", "score"],
      },
    },
  },
  required: ["leadId", "score", "explanation", "evidence", "criteria"],
};

export interface RankedLeadScore {
  leadId: string;
  score: number;
  priorityRank: number;
}

export interface RankLeadsResult {
  message: string;
  ranked: RankedLeadScore[];
}

type ScoredQualification = Omit<WorkflowLeadQualification, "priorityRank">;

type QualifyGenerate = (
  request: JsonModelRequest,
) => Promise<JsonModelResponse>;

type ProfileChecks = {
  required: string[];
  optional: string[];
};

function textOrNone(value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  return trimmed.length === 0 ? "none" : trimmed;
}

function joined(values: readonly string[] | undefined): string {
  if (values === undefined) {
    return "none";
  }

  const items = values
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  return items.length === 0 ? "none" : items.join(", ");
}

function companySize(icp: IdealCustomerProfileInput): string {
  const minimum = icp.companySizeMin;
  const maximum = icp.companySizeMax;
  if (minimum === undefined && maximum === undefined) {
    return "none";
  }

  if (minimum !== undefined && maximum !== undefined) {
    return `${minimum}-${maximum}`;
  }

  if (minimum !== undefined) {
    return `${minimum} or more`;
  }

  if (maximum === undefined) {
    return "none";
  }

  return `up to ${maximum}`;
}

function budgetAmount(icp: IdealCustomerProfileInput): string | undefined {
  const minimum = icp.budgetMin;
  const maximum = icp.budgetMax;
  const currency = icp.budgetCurrency?.trim() ?? "";

  let range = "";
  if (minimum !== undefined && maximum !== undefined) {
    range = `${minimum}-${maximum}`;
  } else if (minimum !== undefined) {
    range = `${minimum} or more`;
  } else if (maximum !== undefined) {
    range = `up to ${maximum}`;
  }

  if (currency.length > 0 && range.length > 0) {
    return `${currency} ${range}`;
  }

  if (range.length > 0) {
    return range;
  }

  if (currency.length > 0) {
    return currency;
  }

  return undefined;
}

function trimmedOrUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed.length === 0 ? undefined : trimmed;
}

function hasText(values: readonly string[] | undefined): boolean {
  if (values === undefined) {
    return false;
  }

  return values.some((value) => value.trim().length > 0);
}

function hasCompanySize(icp: IdealCustomerProfileInput): boolean {
  return icp.companySizeMin !== undefined || icp.companySizeMax !== undefined;
}

function hasBudgetCheck(icp: IdealCustomerProfileInput): boolean {
  return (
    icp.budgetMin !== undefined ||
    icp.budgetMax !== undefined ||
    trimmedOrUndefined(icp.budgetNotes) !== undefined
  );
}

function profileChecks(icp: IdealCustomerProfileInput): ProfileChecks {
  const required: string[] = [];
  if (hasText(icp.industries)) {
    required.push(industryCheck);
  }
  if (hasText(icp.industriesExclude)) {
    required.push(excludedIndustriesCheck);
  }
  if (hasText(icp.locations)) {
    required.push(locationCheck);
  }
  if (hasCompanySize(icp)) {
    required.push(companySizeCheck);
  }

  const optional: string[] = [];
  if (hasText(icp.businessNeedKeywords)) {
    optional.push(businessNeedKeywordsCheck);
  }
  if (hasBudgetCheck(icp)) {
    optional.push(budgetCheck);
  }
  if (trimmedOrUndefined(icp.businessNeedDescription) !== undefined) {
    optional.push(businessNeedDescriptionCheck);
  }

  return { required, optional };
}

function checkLines(icp: IdealCustomerProfileInput): string[] {
  const checks = profileChecks(icp);
  const lines = [
    checks.required.length === 0
      ? "Required checks: none."
      : `Required checks: ${checks.required.join(", ")}.`,
  ];

  if (checks.required.length > 0) {
    lines.push(
      "Each required check must appear once in criteria. name is that check. result is the short outcome. score is 0 to 100 for that check.",
    );
  }

  if (hasText(icp.industriesExclude)) {
    lines.push(excludedIndustriesRule);
  }

  if (checks.optional.length > 0) {
    lines.push(
      `Optional checks: ${checks.optional.join(", ")}. Include an optional check only when a stated fact supports or contradicts it. Omit it when the lead does not mention that check.`,
    );
  }

  lines.push("Do not add a check that is not listed here.");
  return lines;
}

function hasExtraCriterion(icp: IdealCustomerProfileInput): boolean {
  return (
    hasText(icp.businessNeedKeywords) ||
    budgetAmount(icp) !== undefined ||
    trimmedOrUndefined(icp.budgetNotes) !== undefined ||
    trimmedOrUndefined(icp.businessNeedDescription) !== undefined
  );
}

function qualificationSystemFor(icp: IdealCustomerProfileInput): string {
  const parts = [qualificationSystem];
  if (hasExtraCriterion(icp)) {
    parts.push(extraCriterionRule);
  }
  if (hasText(icp.industriesExclude)) {
    parts.push(excludedIndustriesRule);
  }
  return parts.join(" ");
}

function profileWeights(icp: IdealCustomerProfileInput): QualificationWeights {
  return resolveQualificationWeights(
    {
      industries: icp.industries,
      locations: icp.locations,
      companySizeMin: icp.companySizeMin ?? null,
      companySizeMax: icp.companySizeMax ?? null,
      budgetMin: icp.budgetMin ?? null,
      budgetMax: icp.budgetMax ?? null,
      budgetNotes: icp.budgetNotes,
      businessNeedKeywords: icp.businessNeedKeywords,
      businessNeedDescription: icp.businessNeedDescription,
    },
    icp.qualificationWeights ?? {},
  );
}

function hasWeightedFeatures(weights: QualificationWeights): boolean {
  return Object.keys(weights).length > 0;
}

function contactText(contact: WorkflowLeadContact | undefined): string {
  if (contact === undefined) {
    return "none";
  }

  const title = contact.jobTitle?.trim() ?? "";
  if (title.length === 0) {
    return contact.fullName;
  }

  return `${contact.fullName}, ${title}`;
}

function qualificationPrompt(
  icp: IdealCustomerProfileInput,
  lead: WorkflowLeadContext,
): string {
  const lines = [
    `Lead id: ${lead.leadId}`,
    `Company: ${lead.companyName}`,
    `Website: ${textOrNone(lead.website)}`,
    `Industry: ${textOrNone(lead.industry)}`,
    `Location: ${textOrNone(lead.location)}`,
    `Company size band: ${textOrNone(lead.companySizeBand)}`,
    `Description: ${textOrNone(lead.description)}`,
    `Contact: ${contactText(lead.contact)}`,
    `Ideal customer profile: ${icp.name}`,
    `Included industries: ${joined(icp.industries)}`,
    `Excluded industries: ${joined(icp.industriesExclude)}`,
    `Locations: ${joined(icp.locations)}`,
    `Company size: ${companySize(icp)}`,
    `Business need keywords: ${joined(icp.businessNeedKeywords)}`,
  ];

  const amount = budgetAmount(icp);
  if (amount !== undefined) {
    lines.push(`Budget: ${amount}`);
  }

  const notes = trimmedOrUndefined(icp.budgetNotes);
  if (notes !== undefined) {
    lines.push(`Budget notes: ${notes}`);
  }

  const description = trimmedOrUndefined(icp.businessNeedDescription);
  if (description !== undefined) {
    lines.push(`Business-need description: ${description}`);
  }

  lines.push(...checkLines(icp));
  return lines.join("\n");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readEvidence(leadId: string, value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Lead ${leadId} qualification evidence is missing.`);
  }

  return value.map((item) => {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new Error(`Lead ${leadId} qualification evidence is invalid.`);
    }

    return item.trim();
  });
}

function readCriteria(
  leadId: string,
  value: unknown,
): LeadQualificationCriterion[] {
  if (!Array.isArray(value)) {
    throw new Error(`Lead ${leadId} qualification criteria are missing.`);
  }

  return value.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.name !== "string" ||
      typeof item.result !== "string"
    ) {
      throw new Error(`Lead ${leadId} qualification criteria are invalid.`);
    }

    const name = item.name.trim();
    const result = item.result.trim();
    if (name.length === 0 || result.length === 0) {
      throw new Error(`Lead ${leadId} qualification criteria are invalid.`);
    }

    if (
      typeof item.score !== "number" ||
      !Number.isInteger(item.score) ||
      item.score < 0 ||
      item.score > 100
    ) {
      throw new Error(`Lead ${leadId} qualification criteria are invalid.`);
    }

    if (
      name === excludedIndustriesCheck &&
      item.score !== 0 &&
      item.score !== 100
    ) {
      throw new Error(`Lead ${leadId} qualification criteria are invalid.`);
    }

    return { name, result, score: item.score };
  });
}

function criteriaContributedMessage(leadId: string): string {
  return `Lead ${leadId} qualification does not state which ideal-customer criteria contributed.`;
}

function acceptedCriteria(
  leadId: string,
  icp: IdealCustomerProfileInput,
  criteria: readonly LeadQualificationCriterion[],
): LeadQualificationCriterion[] {
  const checks = profileChecks(icp);
  const allowed = new Set([...checks.required, ...checks.optional]);
  const byName = new Map<string, LeadQualificationCriterion>();

  for (const criterion of criteria) {
    if (!allowed.has(criterion.name) || byName.has(criterion.name)) {
      throw new Error(criteriaContributedMessage(leadId));
    }

    byName.set(criterion.name, criterion);
  }

  for (const name of checks.required) {
    if (!byName.has(name)) {
      throw new Error(criteriaContributedMessage(leadId));
    }
  }

  const ordered: LeadQualificationCriterion[] = [];
  for (const name of [...checks.required, ...checks.optional]) {
    const criterion = byName.get(name);
    if (criterion !== undefined) {
      ordered.push(criterion);
      continue;
    }

    if (checks.optional.includes(name)) {
      ordered.push({ name, result: notJudgedResult });
    }
  }

  return ordered;
}

function isJudgedCriterion(criterion: LeadQualificationCriterion): boolean {
  return (
    criterion.result !== notJudgedResult &&
    typeof criterion.score === "number"
  );
}

function judgedFeatureScores(
  criteria: readonly LeadQualificationCriterion[],
  weights: QualificationWeights,
): JudgedFeatureScore[] {
  const scoresByFeature = new Map<
    QualificationWeightFeature,
    number[]
  >();

  for (const criterion of criteria) {
    const feature = checkFeature[criterion.name];
    if (feature === undefined || feature === null) {
      continue;
    }

    if (!isJudgedCriterion(criterion) || criterion.score === undefined) {
      continue;
    }

    const existing = scoresByFeature.get(feature) ?? [];
    existing.push(criterion.score);
    scoresByFeature.set(feature, existing);
  }

  const judged: JudgedFeatureScore[] = [];
  for (const [feature, scores] of scoresByFeature) {
    const weight = weights[feature];
    if (weight === undefined) {
      continue;
    }

    const score =
      scores.length === 1
        ? (scores[0] as number)
        : Math.round(
            scores.reduce((sum, value) => sum + value, 0) / scores.length,
          );
    judged.push({ feature, score, weight });
  }

  return judged;
}

function withShareAndWeight(
  criteria: readonly LeadQualificationCriterion[],
  judged: readonly JudgedFeatureScore[],
): LeadQualificationCriterion[] {
  const judgedWeights: QualificationWeights = {};
  for (const entry of judged) {
    judgedWeights[entry.feature] = entry.weight;
  }
  const shares = qualificationWeightShares(judgedWeights);

  return criteria.map((criterion) => {
    const feature = checkFeature[criterion.name];
    if (feature === undefined || feature === null) {
      return { name: criterion.name, result: criterion.result, score: criterion.score };
    }

    if (!isJudgedCriterion(criterion)) {
      return { name: criterion.name, result: notJudgedResult };
    }

    const weight = judgedWeights[feature] ?? defaultQualificationWeight;
    const sharePercent = shares[feature];
    const next: LeadQualificationCriterion = {
      name: criterion.name,
      result: criterion.result,
      score: criterion.score,
      weight,
    };
    if (sharePercent !== undefined) {
      next.sharePercent = sharePercent;
    }
    return next;
  });
}

function explanationWithCriteria(
  modelExplanation: string,
  criteria: readonly LeadQualificationCriterion[],
  judged: readonly JudgedFeatureScore[],
  disqualified: boolean,
): string {
  const contributed = criteria.filter(
    (criterion) =>
      checkFeature[criterion.name] !== null &&
      checkFeature[criterion.name] !== undefined &&
      isJudgedCriterion(criterion),
  );

  if (contributed.length === 0 && judged.length === 0) {
    const base = `${modelExplanation} ${noCriteriaContributed}`;
    return disqualified ? `${base} ${excludedDisqualified}` : base;
  }

  const contributedText = contributed
    .map((criterion) => `${criterion.name} (${criterion.result})`)
    .join(", ");
  const weightText = judged
    .map((entry) => `${featureLabels[entry.feature]} ${entry.weight}`)
    .join(", ");
  const parts = [
    modelExplanation,
    `Criteria that contributed: ${contributedText}.`,
  ];
  if (weightText.length > 0) {
    parts.push(`Weights used: ${weightText}.`);
  }
  if (disqualified) {
    parts.push(excludedDisqualified);
  }
  return parts.join(" ");
}

function parseQualification(
  leadId: string,
  text: string,
  icp: IdealCustomerProfileInput,
): ScoredQualification {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Lead ${leadId} qualification was not valid JSON.`);
  }

  if (!isRecord(parsed)) {
    throw new Error(`Lead ${leadId} qualification was not valid JSON.`);
  }

  if (parsed.leadId !== leadId) {
    throw new Error(`Lead ${leadId} qualification did not match the lead.`);
  }

  if (
    typeof parsed.score !== "number" ||
    !Number.isInteger(parsed.score) ||
    parsed.score < 0 ||
    parsed.score > 100
  ) {
    throw new Error(`Lead ${leadId} qualification score is invalid.`);
  }

  if (
    typeof parsed.explanation !== "string" ||
    parsed.explanation.trim().length === 0
  ) {
    throw new Error(`Lead ${leadId} qualification explanation is missing.`);
  }

  const accepted = acceptedCriteria(
    leadId,
    icp,
    readCriteria(leadId, parsed.criteria),
  );
  const weights = profileWeights(icp);
  const excluded = accepted.find(
    (criterion) => criterion.name === excludedIndustriesCheck,
  );
  const disqualified = excluded?.score === 0;

  let score = parsed.score;
  let judged: JudgedFeatureScore[] = [];

  if (hasWeightedFeatures(weights)) {
    judged = judgedFeatureScores(accepted, weights);
    if (!disqualified && judged.length === 0) {
      throw new Error(criteriaContributedMessage(leadId));
    }

    const weighted = weightedSuitabilityScore(judged);
    score = disqualified ? 0 : (weighted ?? 0);
  } else if (disqualified) {
    score = 0;
  }

  const criteria = withShareAndWeight(accepted, judged);
  const labels = qualificationLabelsForScore(score);
  return {
    leadId,
    score,
    priorityLabel: labels.priorityLabel,
    fitLabel: labels.fitLabel,
    explanation: explanationWithCriteria(
      parsed.explanation.trim(),
      criteria,
      judged,
      disqualified === true,
    ),
    evidence: readEvidence(leadId, parsed.evidence),
    criteriaBreakdown: criteria,
    isUserOverride: false,
  };
}

/**
 * Orders scores from highest to lowest.
 * Equal scores keep the order the lead ids were given.
 */
export function rankLeads(
  scores: readonly { leadId: string; score: number }[],
): RankLeadsResult {
  const ordered = scores
    .map((entry, index) => ({ entry, index }))
    .sort((left, right) => {
      if (left.entry.score !== right.entry.score) {
        return right.entry.score - left.entry.score;
      }

      return left.index - right.index;
    });

  return {
    message: rankedBySuitabilityMessage,
    ranked: ordered.map((item, index) => ({
      leadId: item.entry.leadId,
      score: item.entry.score,
      priorityRank: index + 1,
    })),
  };
}

export async function qualifyLeads(
  icp: IdealCustomerProfileInput,
  leads: readonly WorkflowLeadContext[],
  generate: QualifyGenerate = generateJson,
): Promise<AgentStageResult> {
  if (leads.length === 0) {
    return {
      stage: "qualify",
      status: "completed",
      message: noLeadsMessage,
      qualifications: [],
    };
  }

  const scored: ScoredQualification[] = [];
  const qualificationFailures: WorkflowLeadStageFailure[] = [];
  let modelName = "";
  let promptTokens = 0;
  let completionTokens = 0;
  let cost = 0;
  let calledModel = false;
  const system = qualificationSystemFor(icp);

  for (const lead of leads) {
    try {
      const response = await generate({
        system,
        prompt: qualificationPrompt(icp, lead),
        responseSchema: qualificationResponseSchema,
      });
      calledModel = true;
      modelName = response.modelName;
      promptTokens += response.promptTokens;
      completionTokens += response.completionTokens;
      cost += response.estimatedCost;
      scored.push(parseQualification(lead.leadId, response.text, icp));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : `Lead ${lead.leadId} qualification failed.`;
      qualificationFailures.push({
        leadId: lead.leadId,
        message,
      });
    }
  }

  if (scored.length === 0) {
    const message =
      qualificationFailures[0]?.message ??
      "Lead qualification failed for every lead.";
    return {
      stage: "qualify",
      status: "failed",
      message,
      qualifications: [],
      qualificationFailures,
    };
  }

  const ranking = rankLeads(
    scored.map((item) => ({ leadId: item.leadId, score: item.score })),
  );
  const pending = [...scored];
  const qualifications: WorkflowLeadQualification[] = [];

  for (const ranked of ranking.ranked) {
    const index = pending.findIndex(
      (item) => item.leadId === ranked.leadId && item.score === ranked.score,
    );
    const match = index >= 0 ? pending[index] : undefined;
    if (match === undefined) {
      throw new Error(`Lead ${ranked.leadId} was ranked without a score.`);
    }

    pending.splice(index, 1);
    qualifications.push({
      ...match,
      priorityRank: ranked.priorityRank,
    });
  }

  const result: AgentStageResult = {
    stage: "qualify",
    status: "completed",
    message: suitabilityScoreMessage,
    qualifications,
  };

  if (qualificationFailures.length > 0) {
    result.qualificationFailures = qualificationFailures;
  }

  if (calledModel) {
    result.usage = {
      modelName,
      promptTokens,
      completionTokens,
      estimatedCost: Math.round(cost * 100_000_000) / 100_000_000,
    };
  }

  return result;
}
