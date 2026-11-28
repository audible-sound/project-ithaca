import {
  defaultQualificationWeight,
  filledQualificationFeatures,
  type CreateIdealCustomerProfileRequest,
  type CreateIdealCustomerProfileResponse,
  type DeleteIdealCustomerProfileResponse,
  type IdealCustomerProfile,
  type ListIdealCustomerProfilesResponse,
  type QualificationWeights,
  type UpdateIdealCustomerProfileActiveResponse,
  type UpdateIdealCustomerProfileRequest,
  type UpdateIdealCustomerProfileResponse,
} from "@ithaca/shared";
import { create } from "zustand";
import { apiUrl, authToken, readJson } from "./api";
import type { RequestStatus } from "./api";

export type IcpFormValues = {
  name: string;
  industriesInclude: string;
  industriesExclude: string;
  country: string;
  region: string;
  city: string;
  companySizeMin: string;
  companySizeMax: string;
  budgetCurrency: string;
  budgetMin: string;
  budgetMax: string;
  budgetNotes: string;
  businessNeedKeywords: string;
  businessNeedDescription: string;
  weightIndustry: number;
  weightCompanySize: number;
  weightLocation: number;
  weightBudget: number;
  weightBusinessNeeds: number;
  outreachTone: string;
  messageConstraints: string;
};

type IcpStore = {
  message: string | null;
  status: RequestStatus;
  profiles: IdealCustomerProfile[];
  listStatus: RequestStatus;
  listMessage: string | null;
  profile: IdealCustomerProfile | null;
  detailStatus: RequestStatus;
  detailMessage: string | null;
  updatingIcpId: string | null;
  activeMessage: string | null;
  deleteMessage: string | null;
  createProfile: (values: IcpFormValues) => Promise<boolean>;
  updateProfile: (icpId: string, values: IcpFormValues) => Promise<boolean>;
  loadProfiles: () => Promise<void>;
  loadProfile: (icpId: string) => Promise<void>;
  setProfileActive: (icpId: string, isActive: boolean) => Promise<void>;
  deleteProfile: (icpId: string) => Promise<boolean>;
};

const maxCompanySize = 2_147_483_647;
const currencyCode = /^[A-Za-z]{3}$/;

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function industriesOverlap(include: string[], exclude: string[]): boolean {
  const excluded = new Set(exclude.map((item) => item.toLowerCase()));
  return include.some((item) => excluded.has(item.toLowerCase()));
}

function budgetCurrencyMessage(
  currency: string,
  budgetMin: number | undefined,
  budgetMax: number | undefined,
  budgetNotes: string,
): string | null {
  const budgetSpecified =
    budgetMin !== undefined ||
    budgetMax !== undefined ||
    budgetNotes.length > 0;

  if (!budgetSpecified && currency.length === 0) {
    return null;
  }

  if (!currencyCode.test(currency)) {
    return "Budget currency must be a three-letter code.";
  }

  return null;
}

function readWholeNumber(value: string): number | undefined | "invalid" {
  const trimmed = value.trim().replace(/,/g, "");
  if (!trimmed) {
    return undefined;
  }

  if (!/^\d+$/.test(trimmed)) {
    return "invalid";
  }

  return Number(trimmed);
}

function withNumber(
  body: UpdateIdealCustomerProfileRequest,
  key: "companySizeMin" | "companySizeMax" | "budgetMin" | "budgetMax",
  value: number | undefined,
): void {
  if (value !== undefined) {
    body[key] = value;
  }
}

function profileRequest(
  values: IcpFormValues,
): { message: string } | { body: UpdateIdealCustomerProfileRequest } {
  const name = values.name.trim();
  if (!name) {
    return { message: "Name is required." };
  }

  const companySizeMin = readWholeNumber(values.companySizeMin);
  const companySizeMax = readWholeNumber(values.companySizeMax);
  if (companySizeMin === "invalid" || companySizeMax === "invalid") {
    return { message: "Company size must be a whole number." };
  }

  if (
    (companySizeMin !== undefined && companySizeMin > maxCompanySize) ||
    (companySizeMax !== undefined && companySizeMax > maxCompanySize)
  ) {
    return { message: "Company size cannot exceed 2,147,483,647." };
  }

  if (
    companySizeMin !== undefined &&
    companySizeMax !== undefined &&
    companySizeMin > companySizeMax
  ) {
    return { message: "Company size minimum cannot exceed the maximum." };
  }

  const budgetMin = readWholeNumber(values.budgetMin);
  const budgetMax = readWholeNumber(values.budgetMax);
  if (budgetMin === "invalid" || budgetMax === "invalid") {
    return { message: "Budget must be a whole number." };
  }

  if (
    budgetMin !== undefined &&
    budgetMax !== undefined &&
    budgetMin > budgetMax
  ) {
    return { message: "Budget minimum cannot exceed the maximum." };
  }

  const industries = splitList(values.industriesInclude);
  const industriesExclude = splitList(values.industriesExclude);
  if (industriesOverlap(industries, industriesExclude)) {
    return { message: "An industry cannot be both included and excluded." };
  }

  const country = values.country.trim();
  const region = values.region.trim();
  const city = values.city.trim();
  const budgetCurrency = values.budgetCurrency.trim();
  const budgetNotes = values.budgetNotes.trim();
  const currencyMessage = budgetCurrencyMessage(
    budgetCurrency,
    budgetMin,
    budgetMax,
    budgetNotes,
  );
  if (currencyMessage) {
    return { message: currencyMessage };
  }

  if ((region || city) && !country) {
    return { message: "Country is required when a region or city is set." };
  }

  const businessNeedKeywords = splitList(values.businessNeedKeywords);
  const businessNeedDescription = values.businessNeedDescription.trim();
  const qualificationWeights = formQualificationWeights(values, {
    industries,
    country,
    region,
    city,
    companySizeMin,
    companySizeMax,
    budgetMin,
    budgetMax,
    budgetNotes,
    businessNeedKeywords,
    businessNeedDescription,
  });

  const body: UpdateIdealCustomerProfileRequest = {
    name,
    industries,
    industriesExclude,
    country,
    region,
    city,
    budgetCurrency: budgetCurrency.toUpperCase(),
    budgetNotes,
    businessNeedKeywords,
    businessNeedDescription,
    qualificationWeights,
    outreachTone: values.outreachTone.trim(),
    messageConstraints: values.messageConstraints.trim(),
  };
  withNumber(body, "companySizeMin", companySizeMin);
  withNumber(body, "companySizeMax", companySizeMax);
  withNumber(body, "budgetMin", budgetMin);
  withNumber(body, "budgetMax", budgetMax);
  return { body };
}

function formQualificationWeights(
  values: IcpFormValues,
  criteria: {
    industries: string[];
    country: string;
    region: string;
    city: string;
    companySizeMin: number | undefined;
    companySizeMax: number | undefined;
    budgetMin: number | undefined;
    budgetMax: number | undefined;
    budgetNotes: string;
    businessNeedKeywords: string[];
    businessNeedDescription: string;
  },
): QualificationWeights {
  const filled = new Set(
    filledQualificationFeatures({
      industries: criteria.industries,
      country: criteria.country,
      region: criteria.region,
      city: criteria.city,
      companySizeMin: criteria.companySizeMin ?? null,
      companySizeMax: criteria.companySizeMax ?? null,
      budgetMin: criteria.budgetMin ?? null,
      budgetMax: criteria.budgetMax ?? null,
      budgetNotes: criteria.budgetNotes,
      businessNeedKeywords: criteria.businessNeedKeywords,
      businessNeedDescription: criteria.businessNeedDescription,
    }),
  );

  const weights: QualificationWeights = {};
  if (filled.has("industry")) {
    weights.industry = values.weightIndustry;
  }
  if (filled.has("companySize")) {
    weights.companySize = values.weightCompanySize;
  }
  if (filled.has("location")) {
    weights.location = values.weightLocation;
  }
  if (filled.has("budget")) {
    weights.budget = values.weightBudget;
  }
  if (filled.has("businessNeeds")) {
    weights.businessNeeds = values.weightBusinessNeeds;
  }
  return weights;
}

/** Live weights for share captions while editing the form. */
export function liveFormWeights(values: IcpFormValues): QualificationWeights {
  const industries = splitList(values.industriesInclude);
  const companySizeMin = readWholeNumber(values.companySizeMin);
  const companySizeMax = readWholeNumber(values.companySizeMax);
  const budgetMin = readWholeNumber(values.budgetMin);
  const budgetMax = readWholeNumber(values.budgetMax);
  const budgetNotes = values.budgetNotes.trim();
  const businessNeedKeywords = splitList(values.businessNeedKeywords);
  const businessNeedDescription = values.businessNeedDescription.trim();

  return formQualificationWeights(values, {
    industries,
    country: values.country.trim(),
    region: values.region.trim(),
    city: values.city.trim(),
    companySizeMin:
      companySizeMin === "invalid" ? undefined : companySizeMin,
    companySizeMax:
      companySizeMax === "invalid" ? undefined : companySizeMax,
    budgetMin: budgetMin === "invalid" ? undefined : budgetMin,
    budgetMax: budgetMax === "invalid" ? undefined : budgetMax,
    budgetNotes,
    businessNeedKeywords,
    businessNeedDescription,
  });
}

export function weightFromProfile(
  profile: IdealCustomerProfile,
  feature: keyof QualificationWeights,
): number {
  return profile.qualificationWeights[feature] ?? defaultQualificationWeight;
}

export const useIcpStore = create<IcpStore>()((set, get) => ({
  message: null,
  status: "idle",
  profiles: [],
  listStatus: "idle",
  listMessage: null,
  profile: null,
  detailStatus: "idle",
  detailMessage: null,
  updatingIcpId: null,
  activeMessage: null,
  deleteMessage: null,
  loadProfile: async (icpId) => {
    const token = authToken();
    if (!token) {
      set({
        profile: null,
        detailStatus: "error",
        detailMessage: "Authentication required.",
      });
      return;
    }

    const sameProfile = get().profile?.icpId === icpId;
    if (!sameProfile) {
      set({ profile: null, detailStatus: "loading", detailMessage: null });
    }

    try {
      const res = await fetch(`${apiUrl}/profiles/${icpId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJson<IdealCustomerProfile & { message?: string }>(
        res,
      );
      if (!res.ok || !("icpId" in data) || !data.icpId) {
        set({
          profile: sameProfile ? get().profile : null,
          detailMessage: data.message ?? "Failed to reach API",
          detailStatus: "error",
        });
        return;
      }

      set({ profile: data, detailStatus: "ready", detailMessage: null });
    } catch (err) {
      set({
        profile: sameProfile ? get().profile : null,
        detailMessage:
          err instanceof Error ? err.message : "Failed to reach API",
        detailStatus: "error",
      });
    }
  },
  loadProfiles: async () => {
    const token = authToken();
    if (!token) {
      set({ listStatus: "error", listMessage: "Authentication required." });
      return;
    }

    set({ listStatus: "loading", listMessage: null });

    try {
      const res = await fetch(`${apiUrl}/profiles`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJson<
        Partial<ListIdealCustomerProfilesResponse> & { message?: string }
      >(res);
      if (!res.ok || !("profiles" in data)) {
        set({
          listMessage: data.message ?? "Failed to reach API",
          listStatus: "error",
        });
        return;
      }

      set({
        profiles: data.profiles ?? [],
        listStatus: "ready",
        listMessage: null,
      });
    } catch (err) {
      set({
        listMessage: err instanceof Error ? err.message : "Failed to reach API",
        listStatus: "error",
      });
    }
  },
  createProfile: async (values) => {
    const request = profileRequest(values);
    if ("message" in request) {
      set({ status: "error", message: request.message });
      return false;
    }

    const token = authToken();
    if (!token) {
      set({ status: "error", message: "Authentication required." });
      return false;
    }

    const body: CreateIdealCustomerProfileRequest = {
      ...request.body,
      isActive: true,
    };

    set({ status: "loading", message: null });

    try {
      const res = await fetch(`${apiUrl}/profiles`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = await readJson<Partial<CreateIdealCustomerProfileResponse>>(
        res,
      );
      if (!res.ok || !("profile" in data) || !data.profile) {
        set({
          message: data.message ?? "Failed to reach API",
          status: "error",
        });
        return false;
      }
      set({
        message: null,
        status: "idle",
      });
      return true;
    } catch (err) {
      set({
        message: err instanceof Error ? err.message : "Failed to reach API",
        status: "error",
      });
      return false;
    }
  },
  updateProfile: async (icpId, values) => {
    const request = profileRequest(values);
    if ("message" in request) {
      set({ status: "error", message: request.message });
      return false;
    }

    const token = authToken();
    if (!token) {
      set({ status: "error", message: "Authentication required." });
      return false;
    }

    set({ status: "loading", message: null });

    try {
      const res = await fetch(`${apiUrl}/profiles/${icpId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(request.body),
      });
      const data = await readJson<
        Partial<UpdateIdealCustomerProfileResponse> & { message?: string }
      >(res);
      if (!res.ok || !("profile" in data) || !data.profile) {
        set({
          message: data.message ?? "Failed to reach API",
          status: "error",
        });
        return false;
      }

      const saved = data.profile;
      set({
        message: null,
        status: "idle",
        profile: saved,
        profiles: get().profiles.map((profile) =>
          profile.icpId === icpId ? saved : profile,
        ),
      });
      return true;
    } catch (err) {
      set({
        message: err instanceof Error ? err.message : "Failed to reach API",
        status: "error",
      });
      return false;
    }
  },
  setProfileActive: async (icpId, isActive) => {
    const token = authToken();
    if (!token) {
      set({ activeMessage: "Authentication required." });
      return;
    }

    const current = get();
    const previous = current.profiles.find((profile) => profile.icpId === icpId);
    if (!previous || previous.isActive === isActive) {
      return;
    }

    const previousActive = previous.isActive;

    function applyActive(nextActive: boolean): {
      profiles: IdealCustomerProfile[];
      profile: IdealCustomerProfile | null;
    } {
      const detail = get().profile;
      return {
        profiles: get().profiles.map((profile) =>
          profile.icpId === icpId ? { ...profile, isActive: nextActive } : profile,
        ),
        profile:
          detail?.icpId === icpId ? { ...detail, isActive: nextActive } : detail,
      };
    }

    set({
      ...applyActive(isActive),
      updatingIcpId: icpId,
      activeMessage: null,
    });

    try {
      const res = await fetch(`${apiUrl}/profiles/${icpId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ isActive }),
      });
      const data = await readJson<
        Partial<UpdateIdealCustomerProfileActiveResponse> & { message?: string }
      >(res);
      if (!res.ok || !("profile" in data) || !data.profile) {
        set({
          ...applyActive(previousActive),
          activeMessage: data.message ?? "Failed to reach API",
          updatingIcpId: null,
        });
        return;
      }

      const saved = data.profile;
      const detail = get().profile;
      set({
        profiles: get().profiles.map((profile) =>
          profile.icpId === icpId ? saved : profile,
        ),
        profile: detail?.icpId === icpId ? saved : detail,
        updatingIcpId: null,
        activeMessage: null,
      });
    } catch (err) {
      set({
        ...applyActive(previousActive),
        activeMessage:
          err instanceof Error ? err.message : "Failed to reach API",
        updatingIcpId: null,
      });
    }
  },
  deleteProfile: async (icpId) => {
    const token = authToken();
    if (!token) {
      set({ deleteMessage: "Authentication required." });
      return false;
    }

    set({ deleteMessage: null });

    try {
      const res = await fetch(`${apiUrl}/profiles/${icpId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJson<Partial<DeleteIdealCustomerProfileResponse>>(
        res,
      );
      if (res.ok) {
        const detail = get().profile;
        set({
          profiles: get().profiles.filter((profile) => profile.icpId !== icpId),
          profile: detail?.icpId === icpId ? null : detail,
          deleteMessage: null,
        });
        return true;
      }

      set({ deleteMessage: data.message ?? "Failed to reach API" });
      return false;
    } catch (err) {
      set({
        deleteMessage:
          err instanceof Error ? err.message : "Failed to reach API",
      });
      return false;
    }
  },
}));
