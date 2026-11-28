import type { WorkflowRunDetail } from "@ithaca/shared";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useEffect, type ReactElement } from "react";
import { useParams } from "react-router";
import { useAuthStore } from "../../stores/authStore";
import { useIcpStore } from "../../stores/icpStore";
import { WorkflowLeadTable } from "./components/WorkflowLeadTable";
import { WorkflowStatusText } from "./components/WorkflowStatusText";
import { WorkflowStepTable } from "./components/WorkflowStepTable";
import { formatUsd } from "../../utils/money";
import { formatWorkflowTime, noMatchingCompaniesMessage } from "./workflowLabels";
import { useWorkflowStore } from "../../stores/workflowStore";

function searchReturnedNoCompanies(run: WorkflowRunDetail): boolean {
  const identify = run.steps.find((step) => step.stepType === "identify");
  return identify?.status === "completed" && run.leads.length === 0;
}

export function WorkflowRunPage(): ReactElement {
  const { workflowRunId } = useParams();
  const name = useAuthStore((state) => state.name);
  const profiles = useIcpStore((state) => state.profiles);
  const loadProfiles = useIcpStore((state) => state.loadProfiles);
  const run = useWorkflowStore((state) => state.run);
  const runStatus = useWorkflowStore((state) => state.runStatus);
  const runMessage = useWorkflowStore((state) => state.runMessage);
  const retryStatus = useWorkflowStore((state) => state.retryStatus);
  const retryMessage = useWorkflowStore((state) => state.retryMessage);
  const loadRun = useWorkflowStore((state) => state.loadRun);
  const retryRun = useWorkflowStore((state) => state.retryRun);

  const visibleRun =
    run && workflowRunId && run.workflowRunId === workflowRunId ? run : null;

  useEffect(() => {
    if (!workflowRunId) {
      return;
    }

    void loadRun(workflowRunId);
    void loadProfiles();
  }, [workflowRunId, loadRun, loadProfiles]);

  useEffect(() => {
    if (!workflowRunId || !visibleRun) {
      return;
    }

    if (visibleRun.status !== "pending" && visibleRun.status !== "running") {
      return;
    }

    const timer = window.setInterval(() => {
      void loadRun(workflowRunId);
    }, 2000);

    return () => {
      window.clearInterval(timer);
    };
  }, [workflowRunId, visibleRun, loadRun]);

  const profileName = visibleRun
    ? (profiles.find((profile) => profile.icpId === visibleRun.icpId)?.name ??
      visibleRun.icpId)
    : "";

  const meta = [name, visibleRun ? formatWorkflowTime(visibleRun.startedAt) : ""]
    .filter((part) => part && part.length > 0)
    .join(" · ");

  const retryDisabled = retryStatus === "loading";

  const estimatedCostTotal = visibleRun
    ? visibleRun.steps.reduce((sum, step) => {
        if (step.estimatedCost === undefined) {
          return sum;
        }
        return sum + step.estimatedCost;
      }, 0)
    : 0;
  const hasEstimatedCost =
    visibleRun !== null &&
    visibleRun.steps.some((step) => step.estimatedCost !== undefined);

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Typography variant="h1">Workflow run</Typography>
        {visibleRun ? (
          <>
            <Typography variant="body1">{profileName}</Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: "baseline" }}>
              {meta ? (
                <Typography variant="body2" component="span" color="text.secondary">
                  {meta} ·
                </Typography>
              ) : null}
              <WorkflowStatusText status={visibleRun.status} />
            </Stack>
            {hasEstimatedCost ? (
              <Typography variant="body2" color="text.secondary">
                Estimated cost {formatUsd(estimatedCostTotal)}
              </Typography>
            ) : null}
          </>
        ) : null}
      </Stack>
      {runStatus === "error" && runMessage ? (
        <Alert severity="error">{runMessage}</Alert>
      ) : null}
      {retryStatus === "error" && retryMessage ? (
        <Alert severity="error">{retryMessage}</Alert>
      ) : null}
      {visibleRun ? (
        <>
          <WorkflowStepTable
            steps={visibleRun.steps}
            leads={visibleRun.leads}
            runStatus={visibleRun.status}
            retryDisabled={retryDisabled}
            onRetryIdentify={() => {
              void retryRun(visibleRun.workflowRunId, {
                stepType: "identify",
              });
            }}
          />
          {visibleRun.status === "failed" && visibleRun.errorMessage ? (
            <Alert severity="error">{visibleRun.errorMessage}</Alert>
          ) : null}
          <Stack spacing={2}>
            <Typography variant="h6">Leads in this run</Typography>
            <WorkflowLeadTable
              workflowRunId={visibleRun.workflowRunId}
              leads={visibleRun.leads}
              runStatus={visibleRun.status}
              retryDisabled={retryDisabled}
              onRetryLead={(leadId) => {
                void retryRun(visibleRun.workflowRunId, { leadId });
              }}
              emptyMessage={
                searchReturnedNoCompanies(visibleRun)
                  ? noMatchingCompaniesMessage
                  : undefined
              }
            />
          </Stack>
        </>
      ) : null}
    </Stack>
  );
}
