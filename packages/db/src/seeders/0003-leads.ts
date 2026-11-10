import type { Database } from "../client.js";
import {
  companies,
  contacts,
  leads,
  sourceReferences,
} from "../schema/leads.js";
import {
  exampleCompanyIds,
  exampleContactIds,
  exampleLeadIds,
  exampleSourceReferenceIds,
  requireExampleOwnerId,
} from "./examples.js";

const sampleCompanies = [
  {
    companyId: exampleCompanyIds.harbourLedger,
    name: "Harbour Ledger",
    website: "https://harbourledger.example",
    industry: "Accounting software",
    sizeBand: "11-50" as const,
    location: "Singapore",
    description:
      "Harbour Ledger builds bookkeeping tools for small professional services firms.",
    email: "hello@harbourledger.example",
    phone: "+65 6123 4501",
    linkedinUrl: "https://www.linkedin.com/company/harbour-ledger-example",
  },
  {
    companyId: exampleCompanyIds.northwindAnalytics,
    name: "Northwind Analytics",
    website: "https://northwindanalytics.example",
    industry: "Software",
    sizeBand: "51-200" as const,
    location: "Singapore",
    description:
      "Northwind Analytics sells product analytics and CRM reporting to mid-market B2B teams.",
    email: "sales@northwindanalytics.example",
    phone: "+65 6123 4502",
    linkedinUrl: "https://www.linkedin.com/company/northwind-analytics-example",
  },
  {
    companyId: exampleCompanyIds.keppelFreight,
    name: "Keppel Freight",
    website: "https://keppelfreight.example",
    industry: "Logistics",
    sizeBand: "201-1000" as const,
    location: "Johor Bahru, Malaysia",
    description:
      "Keppel Freight runs regional road freight and warehouse operations across Singapore and Malaysia.",
    email: "ops@keppelfreight.example",
    phone: "+60 7 123 4503",
    linkedinUrl: "https://www.linkedin.com/company/keppel-freight-example",
  },
] as const;

const sampleContacts = [
  {
    contactId: exampleContactIds.harbourLedger,
    companyId: exampleCompanyIds.harbourLedger,
    fullName: "Mei Chen",
    jobTitle: "Founder",
    email: "mei.chen@harbourledger.example",
    phone: "+65 9123 4501",
    linkedinUrl: "https://www.linkedin.com/in/mei-chen-example",
  },
  {
    contactId: exampleContactIds.northwindAnalytics,
    companyId: exampleCompanyIds.northwindAnalytics,
    fullName: "Jordan Lee",
    jobTitle: "Head of Growth",
    email: "jordan.lee@northwindanalytics.example",
    phone: "+65 9123 4502",
    linkedinUrl: "https://www.linkedin.com/in/jordan-lee-example",
  },
  {
    contactId: exampleContactIds.keppelFreight,
    companyId: exampleCompanyIds.keppelFreight,
    fullName: "Amir Rahman",
    jobTitle: "Operations Director",
    email: "amir.rahman@keppelfreight.example",
    phone: "+60 12 345 4503",
    linkedinUrl: "https://www.linkedin.com/in/amir-rahman-example",
  },
] as const;

const sampleLeads = [
  {
    leadId: exampleLeadIds.harbourLedger,
    companyId: exampleCompanyIds.harbourLedger,
    primaryContactId: exampleContactIds.harbourLedger,
    sourceType: "manual" as const,
    lifecycleStatus: "new" as const,
  },
  {
    leadId: exampleLeadIds.northwindAnalytics,
    companyId: exampleCompanyIds.northwindAnalytics,
    primaryContactId: exampleContactIds.northwindAnalytics,
    sourceType: "identified" as const,
    lifecycleStatus: "outreach_drafted" as const,
  },
  {
    leadId: exampleLeadIds.keppelFreight,
    companyId: exampleCompanyIds.keppelFreight,
    primaryContactId: exampleContactIds.keppelFreight,
    sourceType: "identified" as const,
    lifecycleStatus: "qualified" as const,
  },
] as const;

const sampleSourceReferences = [
  {
    sourceReferenceId: exampleSourceReferenceIds.northwindAnalytics,
    companyId: exampleCompanyIds.northwindAnalytics,
    contactId: exampleContactIds.northwindAnalytics,
    leadId: exampleLeadIds.northwindAnalytics,
    sourceProvider: "exa" as const,
    sourceUrl: "https://northwindanalytics.example/about",
    sourceTitle: "About Northwind Analytics",
    rawSnippet: {
      text: "Northwind Analytics helps mid-market B2B teams measure product usage and pipeline health.",
    },
  },
  {
    sourceReferenceId: exampleSourceReferenceIds.keppelFreight,
    companyId: exampleCompanyIds.keppelFreight,
    contactId: exampleContactIds.keppelFreight,
    leadId: exampleLeadIds.keppelFreight,
    sourceProvider: "exa" as const,
    sourceUrl: "https://keppelfreight.example/services",
    sourceTitle: "Keppel Freight services",
    rawSnippet: {
      text: "Cross-border freight and warehouse services for Singapore and Malaysia shippers.",
    },
  },
] as const;

export async function seed(database: Database): Promise<void> {
  const userId = await requireExampleOwnerId(database);
  const now = new Date();

  for (const company of sampleCompanies) {
    await database
      .insert(companies)
      .values({
        ...company,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: companies.companyId,
        set: {
          name: company.name,
          website: company.website,
          industry: company.industry,
          sizeBand: company.sizeBand,
          location: company.location,
          description: company.description,
          email: company.email,
          phone: company.phone,
          linkedinUrl: company.linkedinUrl,
          updatedAt: now,
        },
      });
  }

  for (const contact of sampleContacts) {
    await database
      .insert(contacts)
      .values({
        ...contact,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: contacts.contactId,
        set: {
          companyId: contact.companyId,
          fullName: contact.fullName,
          jobTitle: contact.jobTitle,
          email: contact.email,
          phone: contact.phone,
          linkedinUrl: contact.linkedinUrl,
          updatedAt: now,
        },
      });
  }

  for (const lead of sampleLeads) {
    await database
      .insert(leads)
      .values({
        leadId: lead.leadId,
        companyId: lead.companyId,
        primaryContactId: lead.primaryContactId,
        createdByUserId: userId,
        sourceType: lead.sourceType,
        lifecycleStatus: lead.lifecycleStatus,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      })
      .onConflictDoUpdate({
        target: leads.leadId,
        set: {
          companyId: lead.companyId,
          primaryContactId: lead.primaryContactId,
          createdByUserId: userId,
          sourceType: lead.sourceType,
          lifecycleStatus: lead.lifecycleStatus,
          updatedAt: now,
          deletedAt: null,
        },
      });
  }

  for (const source of sampleSourceReferences) {
    await database
      .insert(sourceReferences)
      .values({
        ...source,
        retrievedAt: now,
      })
      .onConflictDoUpdate({
        target: sourceReferences.sourceReferenceId,
        set: {
          companyId: source.companyId,
          contactId: source.contactId,
          leadId: source.leadId,
          sourceProvider: source.sourceProvider,
          sourceUrl: source.sourceUrl,
          sourceTitle: source.sourceTitle,
          retrievedAt: now,
          rawSnippet: source.rawSnippet,
        },
      });
  }
}
