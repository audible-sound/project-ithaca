import type { LeadQualificationDetail } from "@ithaca/shared";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { ReactElement } from "react";
import { formatDateTime } from "../../../utils/date";
import { capitalize } from "../../../utils/string";

type QualificationResultProps = {
  qualification: LeadQualificationDetail;
};

function trimQualificationExplanation(explanation: string): string {
  return explanation
    .replace(/\s*Criteria that contributed:[^.]*\./g, "")
    .replace(/\s*Weights used:[^.]*\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fitLabelColor(
  fitLabel: string | null,
): "success.main" | "warning.main" | "error.main" | "text.primary" {
  if (fitLabel === "Strong fit") {
    return "success.main";
  }
  if (fitLabel === "Partial fit") {
    return "warning.main";
  }
  if (fitLabel === "Weak fit") {
    return "error.main";
  }
  return "text.primary";
}

function resultColor(
  result: string,
): "success.main" | "warning.main" | "error.main" | "text.secondary" | "text.primary" {
  const normalized = result.trim().toLowerCase();
  if (normalized === "match") {
    return "success.main";
  }
  if (normalized === "partial") {
    return "warning.main";
  }
  if (normalized === "not judged") {
    return "text.secondary";
  }
  if (
    normalized.includes("miss") ||
    normalized.includes("exclu") ||
    normalized.includes("fail") ||
    normalized === "no match" ||
    normalized === "mismatch"
  ) {
    return "error.main";
  }
  return "text.primary";
}

function criterionScoreDisplay(result: string, score: number | undefined): string {
  if (result.trim().toLowerCase() === "not judged" || score === undefined) {
    return "—";
  }
  return String(score);
}

function overrideCaption(qualification: LeadQualificationDetail): string | null {
  if (!qualification.isUserOverride) {
    return null;
  }

  const parts = [`Agent score ${qualification.agentScore ?? "—"}`];
  const overriddenAt = formatDateTime(qualification.overriddenAt);
  if (overriddenAt !== null) {
    parts.push(overriddenAt);
  }
  if (qualification.overrideReason) {
    parts.push(qualification.overrideReason);
  }
  return parts.join(" · ");
}

export function QualificationResult({
  qualification,
}: QualificationResultProps): ReactElement {
  const showWeight = qualification.criteria.some(
    (criterion) => criterion.sharePercent !== undefined,
  );
  const explanation =
    qualification.explanation !== null
      ? trimQualificationExplanation(qualification.explanation)
      : "";
  const overrideText = overrideCaption(qualification);

  return (
    <Stack spacing={1.5}>
      <Stack spacing={0.5}>
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ alignItems: "baseline", flexWrap: "wrap" }}
        >
          <Typography variant="h3">{qualification.score ?? "—"}</Typography>
          {qualification.fitLabel ? (
            <Typography
              variant="body2"
              component="span"
              sx={{ color: fitLabelColor(qualification.fitLabel) }}
            >
              {qualification.fitLabel}
            </Typography>
          ) : null}
          <Typography variant="body2" color="text.secondary" component="span">
            Priority{" "}
            {qualification.priority ? capitalize(qualification.priority) : "—"}
          </Typography>
        </Stack>
        {overrideText !== null ? (
          <Typography variant="caption" color="text.secondary">
            {overrideText}
          </Typography>
        ) : null}
      </Stack>

      {explanation.length > 0 ? (
        <Typography
          variant="body2"
          sx={{ color: "text.primary", lineHeight: 1.6 }}
        >
          {explanation}
        </Typography>
      ) : null}

      {qualification.criteria.length > 0 ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Check</TableCell>
              <TableCell>Result</TableCell>
              <TableCell>Score</TableCell>
              {showWeight ? <TableCell>Weight</TableCell> : null}
            </TableRow>
          </TableHead>
          <TableBody>
            {qualification.criteria.map((criterion) => (
              <TableRow key={criterion.name}>
                <TableCell>{criterion.name}</TableCell>
                <TableCell>
                  <Typography
                    variant="body2"
                    component="span"
                    sx={{ color: resultColor(criterion.result) }}
                  >
                    {capitalize(criterion.result)}
                  </Typography>
                </TableCell>
                <TableCell>
                  {criterionScoreDisplay(criterion.result, criterion.score)}
                </TableCell>
                {showWeight ? (
                  <TableCell>
                    {criterion.sharePercent !== undefined
                      ? `${criterion.sharePercent}%`
                      : "—"}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}

      {qualification.evidence.length > 0 ? (
        <Stack
          spacing={0.5}
          sx={{ borderLeft: 2, borderColor: "primary.main", pl: 1.5 }}
        >
          <Typography variant="caption">Evidence</Typography>
          {qualification.evidence.map((item, evidenceIndex) => (
            <Typography
              key={`${item}-${evidenceIndex}`}
              variant="body2"
              sx={{ color: "text.primary" }}
            >
              {item}
            </Typography>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}
