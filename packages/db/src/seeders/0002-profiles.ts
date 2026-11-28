import type { Database } from "../client.js";
import { idealCustomerProfiles } from "../schema/profiles.js";
import {
  exampleProfileIds,
  exampleProfileNames,
  requireExampleOwnerId,
} from "./examples.js";

const sampleProfiles = [
  {
    icpId: exampleProfileIds.software,
    name: exampleProfileNames.software,
    industries: {
      include: ["Software", "SaaS"],
      exclude: ["Advertising agencies", "Marketing agencies"],
    },
    companySizeMin: 51,
    companySizeMax: 200,
    locations: {
      countries: ["Singapore"],
      regions: [],
      cities: [],
    },
    budget: {
      currency: "SGD",
      minAmount: 20000,
      maxAmount: 120000,
      notes: "Annual software spend for operations tooling.",
    },
    businessNeedKeywords: {
      keywords: ["lead qualification", "outreach automation", "CRM"],
      description:
        "Teams that need to find and qualify B2B leads and send personalised outreach.",
    },
    outreachTone: "Professional and concise",
    messageConstraints: "Keep emails under 180 words. No hard sell in the first message.",
    isActive: true,
  },
  {
    icpId: exampleProfileIds.logistics,
    name: exampleProfileNames.logistics,
    industries: {
      include: ["Logistics", "Freight", "Supply chain"],
      exclude: [],
    },
    companySizeMin: 201,
    companySizeMax: 1000,
    locations: {
      countries: ["Singapore", "Malaysia"],
      regions: [],
      cities: [],
    },
    budget: {},
    businessNeedKeywords: {
      keywords: ["fleet visibility", "warehouse ops", "route planning"],
      description:
        "Regional operators that want better visibility across freight and warehouse work.",
    },
    outreachTone: "Direct and practical",
    messageConstraints: "Reference a concrete operations pain in the opening line.",
    isActive: true,
  },
  {
    icpId: exampleProfileIds.hardware,
    name: exampleProfileNames.hardware,
    industries: {
      include: ["Consumer electronics", "Retail"],
      exclude: ["Wholesale only"],
    },
    companySizeMin: 11,
    companySizeMax: 50,
    locations: {
      countries: ["Singapore"],
      regions: [],
      cities: ["Singapore"],
    },
    budget: {
      currency: "SGD",
      minAmount: 5000,
      maxAmount: 40000,
      notes: "Store-level tooling budget.",
    },
    businessNeedKeywords: {
      keywords: ["inventory", "point of sale", "retail analytics"],
      description: "Independent retailers looking to modernise store operations.",
    },
    outreachTone: "Friendly and plain",
    messageConstraints: "Avoid enterprise jargon.",
    isActive: false,
  },
] as const;

export async function seed(database: Database): Promise<void> {
  const userId = await requireExampleOwnerId(database);
  const now = new Date();

  for (const profile of sampleProfiles) {
    await database
      .insert(idealCustomerProfiles)
      .values({
        icpId: profile.icpId,
        userId,
        name: profile.name,
        industries: profile.industries,
        companySizeMin: profile.companySizeMin,
        companySizeMax: profile.companySizeMax,
        locations: profile.locations,
        budget: profile.budget,
        businessNeedKeywords: profile.businessNeedKeywords,
        outreachTone: profile.outreachTone,
        messageConstraints: profile.messageConstraints,
        otherCriteria: {},
        qualificationWeights: {},
        isActive: profile.isActive,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: idealCustomerProfiles.icpId,
        set: {
          userId,
          name: profile.name,
          industries: profile.industries,
          companySizeMin: profile.companySizeMin,
          companySizeMax: profile.companySizeMax,
          locations: profile.locations,
          budget: profile.budget,
          businessNeedKeywords: profile.businessNeedKeywords,
          outreachTone: profile.outreachTone,
          messageConstraints: profile.messageConstraints,
          otherCriteria: {},
          qualificationWeights: {},
          isActive: profile.isActive,
          updatedAt: now,
        },
      });
  }
}
