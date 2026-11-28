/** Features that can carry a 1–5 contribution in qualification. */
export const qualificationWeightFeatures = [
  "industry",
  "companySize",
  "location",
  "budget",
  "businessNeeds",
] as const;

export type QualificationWeightFeature =
  (typeof qualificationWeightFeatures)[number];

/** Relative contribution per filled feature. Only filled features appear. */
export type QualificationWeights = Partial<
  Record<QualificationWeightFeature, number>
>;

export const defaultQualificationWeight = 3;
export const minQualificationWeight = 1;
export const maxQualificationWeight = 5;

export const qualificationWeightInvalidMessage =
  "Qualification weight must be a whole number from 1 to 5.";

export function qualificationWeightRequiresMessage(
  feature: QualificationWeightFeature,
): string {
  switch (feature) {
    case "industry":
      return "Industry weight requires included industries.";
    case "companySize":
      return "Company size weight requires a company size range.";
    case "location":
      return "Location weight requires a location.";
    case "budget":
      return "Budget weight requires a budget amount or notes.";
    case "businessNeeds":
      return "Business needs weight requires keywords or a description.";
  }
}

/** Criteria used to decide which features are filled. */
export type QualificationWeightCriteria = {
  industries?: readonly string[] | null;
  locations?: readonly string[] | null;
  country?: string | null;
  region?: string | null;
  city?: string | null;
  companySizeMin?: number | null;
  companySizeMax?: number | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  budgetNotes?: string | null;
  businessNeedKeywords?: readonly string[] | null;
  businessNeedDescription?: string | null;
};

function hasTextList(values: readonly string[] | null | undefined): boolean {
  if (values === null || values === undefined) {
    return false;
  }

  return values.some((value) => value.trim().length > 0);
}

function hasText(value: string | null | undefined): boolean {
  return (value?.trim() ?? "").length > 0;
}

/** Features that have targeting values and therefore take a weight. */
export function filledQualificationFeatures(
  criteria: QualificationWeightCriteria,
): QualificationWeightFeature[] {
  const filled: QualificationWeightFeature[] = [];

  if (hasTextList(criteria.industries)) {
    filled.push("industry");
  }

  if (
    criteria.companySizeMin !== null &&
    criteria.companySizeMin !== undefined
  ) {
    filled.push("companySize");
  } else if (
    criteria.companySizeMax !== null &&
    criteria.companySizeMax !== undefined
  ) {
    filled.push("companySize");
  }

  if (
    hasText(criteria.country) ||
    hasText(criteria.region) ||
    hasText(criteria.city) ||
    hasTextList(criteria.locations)
  ) {
    filled.push("location");
  }

  if (
    (criteria.budgetMin !== null && criteria.budgetMin !== undefined) ||
    (criteria.budgetMax !== null && criteria.budgetMax !== undefined) ||
    hasText(criteria.budgetNotes)
  ) {
    filled.push("budget");
  }

  if (
    hasTextList(criteria.businessNeedKeywords) ||
    hasText(criteria.businessNeedDescription)
  ) {
    filled.push("businessNeeds");
  }

  return filled;
}

function isWeightValue(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= minQualificationWeight &&
    value <= maxQualificationWeight
  );
}

/**
 * Builds the stored weight map for filled features.
 * An omitted weight on a filled feature becomes 3.
 * Returns an error message when a weight is invalid or set on an empty feature.
 */
export function normalizeQualificationWeights(
  criteria: QualificationWeightCriteria,
  raw: unknown,
): { weights: QualificationWeights } | { message: string } {
  const filled = new Set(filledQualificationFeatures(criteria));
  const record =
    raw !== null && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  for (const feature of qualificationWeightFeatures) {
    if (!(feature in record)) {
      continue;
    }

    const value = record[feature];
    if (value === undefined || value === null) {
      continue;
    }

    if (!isWeightValue(value)) {
      return { message: qualificationWeightInvalidMessage };
    }

    if (!filled.has(feature)) {
      return { message: qualificationWeightRequiresMessage(feature) };
    }
  }

  const weights: QualificationWeights = {};
  for (const feature of filled) {
    const value = record[feature];
    weights[feature] = isWeightValue(value)
      ? value
      : defaultQualificationWeight;
  }

  return { weights };
}

/**
 * Resolves weights for a profile, defaulting missing filled features to 3.
 * Ignores weights on features that are no longer filled.
 */
export function resolveQualificationWeights(
  criteria: QualificationWeightCriteria,
  stored: unknown,
): QualificationWeights {
  const filled = filledQualificationFeatures(criteria);
  const record =
    stored !== null && typeof stored === "object" && !Array.isArray(stored)
      ? (stored as Record<string, unknown>)
      : {};

  const weights: QualificationWeights = {};
  for (const feature of filled) {
    const value = record[feature];
    weights[feature] = isWeightValue(value)
      ? value
      : defaultQualificationWeight;
  }

  return weights;
}

/**
 * Integer percent shares that add to 100 using the largest-remainder method.
 * Empty weights return an empty map.
 */
export function qualificationWeightShares(
  weights: QualificationWeights,
): Partial<Record<QualificationWeightFeature, number>> {
  const entries = qualificationWeightFeatures
    .map((feature) => {
      const weight = weights[feature];
      return weight === undefined
        ? null
        : ({ feature, weight } as const);
    })
    .filter(
      (entry): entry is { feature: QualificationWeightFeature; weight: number } =>
        entry !== null,
    );

  if (entries.length === 0) {
    return {};
  }

  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (total <= 0) {
    return {};
  }

  const parts = entries.map((entry) => {
    const exact = (entry.weight / total) * 100;
    const floor = Math.floor(exact);
    return {
      feature: entry.feature,
      floor,
      remainder: exact - floor,
    };
  });

  let remaining = 100 - parts.reduce((sum, part) => sum + part.floor, 0);
  const ordered = [...parts].sort((left, right) => {
    if (right.remainder !== left.remainder) {
      return right.remainder - left.remainder;
    }

    return (
      qualificationWeightFeatures.indexOf(left.feature) -
      qualificationWeightFeatures.indexOf(right.feature)
    );
  });

  for (const part of ordered) {
    if (remaining <= 0) {
      break;
    }

    part.floor += 1;
    remaining -= 1;
  }

  const shares: Partial<Record<QualificationWeightFeature, number>> = {};
  for (const part of parts) {
    shares[part.feature] = part.floor;
  }

  return shares;
}

/** One judged feature and its 0–100 score for the weighted average. */
export type JudgedFeatureScore = {
  feature: QualificationWeightFeature;
  score: number;
  weight: number;
};

/**
 * Rounded weighted average of judged feature scores.
 * Returns null when no features were judged.
 */
export function weightedSuitabilityScore(
  judged: readonly JudgedFeatureScore[],
): number | null {
  if (judged.length === 0) {
    return null;
  }

  let weightedSum = 0;
  let weightSum = 0;
  for (const entry of judged) {
    weightedSum += entry.score * entry.weight;
    weightSum += entry.weight;
  }

  if (weightSum <= 0) {
    return null;
  }

  return Math.round(weightedSum / weightSum);
}
