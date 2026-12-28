"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAnalysis,
  deleteAnalysis,
  fetchAnalysis,
  requestPresignedUpload,
  uploadToPresignedPost,
} from "@/services/api";
import type { AnalysisRecordResponse, AnalysisStage } from "@/types/analysis";

export type WorkflowPhase = "idle" | "uploading" | "analyzing" | "done" | "error";

const INITIAL_UPLOAD_STAGES = (aiConsent: boolean): AnalysisStage[] => [
  { key: "uploading", label: "Uploading image", status: "in_progress" },
  { key: "validating", label: "Validating file", status: "pending" },
  { key: "extracting_metadata", label: "Extracting metadata", status: "pending" },
  { key: "checking_c2pa", label: "Checking Content Credentials", status: "pending" },
  { key: "calculating_sha256", label: "Calculating SHA-256", status: "pending" },
  {
    key: "running_ai_detection",
    label: aiConsent ? "Running AI analysis" : "AI analysis (not authorized)",
    status: aiConsent ? "pending" : "skipped",
  },
  { key: "preparing_trust_report", label: "Preparing Trust Report", status: "pending" },
];

export function useAnalysis() {
  const [phase, setPhase] = useState<WorkflowPhase>("idle");
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [selectedFilename, setSelectedFilename] = useState<string | null>(null);
  const [record, setRecord] = useState<AnalysisRecordResponse | null>(null);
  const [stages, setStages] = useState<AnalysisStage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const credentialsRef = useRef<{ analysisId: string; accessToken: string } | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopPolling();
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [stopPolling, localPreviewUrl]);

  const startAnalysis = useCallback(
    async (file: File, aiConsent: boolean) => {
      stopPolling();
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);

      const preview = URL.createObjectURL(file);
      setLocalPreviewUrl(preview);
      setSelectedFilename(file.name);
      setError(null);
      setRecord(null);
      setUploadPercent(0);
      setStages(INITIAL_UPLOAD_STAGES(aiConsent));
      setPhase("uploading");

      try {
        const presign = await requestPresignedUpload(file);
        await uploadToPresignedPost(presign, file, (pct) => setUploadPercent(pct));

        const created = await createAnalysis(
          presign.upload_id,
          presign.upload_token,
          aiConsent
        );
        credentialsRef.current = {
          analysisId: created.analysis_id,
          accessToken: created.access_token,
        };
        setPhase("analyzing");

        const poll = async () => {
          const creds = credentialsRef.current;
          if (!creds) return;
          try {
            const latest = await fetchAnalysis(creds.analysisId, creds.accessToken);
            setRecord(latest);
            if (latest.stages.length > 0) {
              setStages(latest.stages);
            }
            if (
              latest.status === "COMPLETED" ||
              latest.status === "PARTIALLY_COMPLETED"
            ) {
              setPhase("done");
              stopPolling();
            } else if (latest.status === "FAILED") {
              setError(latest.error || "Analysis failed.");
              setPhase("error");
              stopPolling();
            } else {
              pollTimerRef.current = setTimeout(poll, 450);
            }
          } catch (pollErr) {
            setError(
              pollErr instanceof Error
                ? pollErr.message
                : "Failed to poll analysis status."
            );
            setPhase("error");
            stopPolling();
          }
        };

        await poll();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload or analysis failed.");
        setPhase("error");
      }
    },
    [localPreviewUrl, stopPolling]
  );

  const clearAndDelete = useCallback(async () => {
    stopPolling();
    const creds = credentialsRef.current;
    if (creds) {
      try {
        await deleteAnalysis(creds.analysisId, creds.accessToken);
      } catch {
        // best effort cleanup
      }
      credentialsRef.current = null;
    }
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setSelectedFilename(null);
    setRecord(null);
    setStages([]);
    setUploadPercent(0);
    setError(null);
    setPhase("idle");
  }, [localPreviewUrl, stopPolling]);

  return {
    phase,
    uploadPercent,
    localPreviewUrl,
    selectedFilename,
    record,
    stages,
    error,
    startAnalysis,
    clearAndDelete,
  };
}
