import type { LeadSummaryDetail } from "@ithaca/shared";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactElement } from "react";

type LeadReportProps = {
  summary: LeadSummaryDetail;
};

const narrativeMeasure = { maxWidth: "70ch" } as const;

const linkSx = {
  color: "primary.main",
  textDecoration: "none",
  "&:hover": { textDecoration: "underline" },
} as const;

function hasStructuredReport(summary: LeadSummaryDetail): boolean {
  return Boolean(
    summary.snapshot ||
      summary.whyItFits ||
      summary.gap ||
      summary.nextStep ||
      summary.company ||
      summary.contact ||
      summary.source ||
      summary.qualification,
  );
}

function trimAgentExplanation(explanation: string): string {
  return explanation
    .replace(/\s*Criteria that contributed:[^.]*\./g, "")
    .replace(/\s*Weights used:[^.]*\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function showFact(value: string): string {
  return value.replaceAll("Missing.", "—");
}

type FactLine = {
  label: string;
  value: string;
};

function parseFactLines(block: string | null): FactLine[] {
  if (block === null || block.trim().length === 0) {
    return [];
  }

  const lines: FactLine[] = [];
  for (const line of block.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed === "...") {
      continue;
    }
    const separator = trimmed.indexOf(": ");
    if (separator === -1) {
      continue;
    }
    lines.push({
      label: trimmed.slice(0, separator),
      value: showFact(trimmed.slice(separator + 2)),
    });
  }
  return lines;
}

function splitQualification(qualification: string | null): {
  facts: FactLine[];
  agentExplanation: string | null;
  evidence: string | null;
} {
  if (qualification === null || qualification.trim().length === 0) {
    return { facts: [], agentExplanation: null, evidence: null };
  }

  const facts: FactLine[] = [];
  let agentExplanation: string | null = null;
  let evidence: string | null = null;

  for (const line of qualification.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      continue;
    }
    if (trimmed.startsWith("Agent explanation:")) {
      const raw = trimmed.slice("Agent explanation:".length).trim();
      agentExplanation = raw.length === 0 || raw === "Missing." ? null : raw;
      continue;
    }
    if (trimmed.startsWith("Evidence:")) {
      const raw = trimmed.slice("Evidence:".length).trim();
      evidence = raw.length === 0 || raw === "Missing." ? null : raw;
      continue;
    }
    const separator = trimmed.indexOf(": ");
    if (separator === -1) {
      facts.push({ label: trimmed, value: "—" });
      continue;
    }
    facts.push({
      label: trimmed.slice(0, separator),
      value: showFact(trimmed.slice(separator + 2)),
    });
  }

  return { facts, agentExplanation, evidence };
}

type ReportSectionProps = {
  label: string;
  borderColor: "primary.main" | "secondary.main";
  children: ReactElement | string;
};

function ReportSection({
  label,
  borderColor,
  children,
}: ReportSectionProps): ReactElement {
  return (
    <Stack
      spacing={0.5}
      sx={{ borderLeft: 2, borderColor, pl: 1.5, ...narrativeMeasure }}
    >
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ fontWeight: 800 }}
      >
        {label}
      </Typography>
      {typeof children === "string" ? (
        <Typography
          variant="body2"
          sx={{ color: "text.primary", lineHeight: 1.6, whiteSpace: "pre-line" }}
        >
          {children}
        </Typography>
      ) : (
        children
      )}
    </Stack>
  );
}

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: string;
}): ReactElement {
  return (
    <Typography
      variant="body2"
      component="a"
      href={href}
      target="_blank"
      rel="noreferrer"
      sx={linkSx}
    >
      {children}
    </Typography>
  );
}

function MailLink({ email }: { email: string }): ReactElement {
  return (
    <Typography
      variant="body2"
      component="a"
      href={`mailto:${email}`}
      sx={linkSx}
    >
      {email}
    </Typography>
  );
}

function isHttpUrl(value: string): boolean {
  return value.startsWith("http://") || value.startsWith("https://");
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function FactValue({ value }: { value: string }): ReactElement | string {
  if (value === "—" || value.length === 0) {
    return "—";
  }
  if (value.includes("; ")) {
    const parts = value.split("; ");
    if (parts.some((part) => isHttpUrl(part) || looksLikeEmail(part))) {
      return (
        <Stack spacing={0.5}>
          {parts.map((part, index) => (
            <Typography key={`${part}-${index}`} variant="body2" component="div">
              <FactValue value={part} />
            </Typography>
          ))}
        </Stack>
      );
    }
  }
  if (isHttpUrl(value)) {
    return <ExternalLink href={value}>{value}</ExternalLink>;
  }
  if (looksLikeEmail(value)) {
    return <MailLink email={value} />;
  }
  return value;
}

type FactRowProps = {
  label: string;
  value: string;
};

function FactRow({ label, value }: FactRowProps): ReactElement {
  return (
    <Stack direction="row" spacing={2}>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ minWidth: 120, flexShrink: 0 }}
      >
        {label}:
      </Typography>
      <Typography
        variant="body2"
        component="div"
        sx={{ flex: 1, color: "text.primary" }}
      >
        <FactValue value={value} />
      </Typography>
    </Stack>
  );
}

type FactGroupProps = {
  title: string;
  rows: FactLine[];
};

function FactGroup({ title, rows }: FactGroupProps): ReactElement | null {
  if (rows.length === 0) {
    return null;
  }

  return (
    <Stack spacing={1}>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ fontWeight: 800 }}
      >
        {title}
      </Typography>
      <Stack spacing={1}>
        {rows.map((row) => (
          <FactRow key={`${title}-${row.label}`} label={row.label} value={row.value} />
        ))}
      </Stack>
    </Stack>
  );
}

export function LeadReport({ summary }: LeadReportProps): ReactElement {
  if (!hasStructuredReport(summary)) {
    return (
      <ReportSection label="Interpretation" borderColor="secondary.main">
        {summary.summaryText}
      </ReportSection>
    );
  }

  const qualification = splitQualification(summary.qualification);
  const companyRows = parseFactLines(summary.company);
  const contactRows = parseFactLines(summary.contact);
  const sourceRows = parseFactLines(summary.source);
  const agentExplanation =
    qualification.agentExplanation !== null
      ? trimAgentExplanation(qualification.agentExplanation)
      : null;

  return (
    <Stack spacing={1.5}>
      <ReportSection label="Recommended next step" borderColor="primary.main">
        {summary.nextStep ?? "—"}
      </ReportSection>
      <ReportSection label="About the company" borderColor="secondary.main">
        {summary.snapshot ?? "—"}
      </ReportSection>
      <ReportSection label="Why it fits" borderColor="secondary.main">
        {summary.whyItFits ?? "—"}
      </ReportSection>
      <ReportSection label="Gap" borderColor="secondary.main">
        {summary.gap ?? "—"}
      </ReportSection>
      {agentExplanation !== null && agentExplanation.length > 0 ? (
        <ReportSection label="Agent explanation" borderColor="secondary.main">
          {agentExplanation}
        </ReportSection>
      ) : null}
      {qualification.evidence !== null ? (
        <ReportSection label="Evidence" borderColor="secondary.main">
          {qualification.evidence}
        </ReportSection>
      ) : null}
      <Stack
        spacing={1.5}
        sx={{ borderLeft: 2, borderColor: "primary.main", pl: 1.5 }}
      >
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontWeight: 800 }}
        >
          Retrieved fact
        </Typography>
        <FactGroup title="Company" rows={companyRows} />
        <FactGroup title="Contact" rows={contactRows} />
        <FactGroup title="Source" rows={sourceRows} />
        <FactGroup title="Qualification" rows={qualification.facts} />
      </Stack>
    </Stack>
  );
}
