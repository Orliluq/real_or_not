export type AnalysisStatus =
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "PARTIALLY_COMPLETED"
  | "FAILED";

export type StageStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "skipped"
  | "failed";

export interface AnalysisStage {
  key: string;
  label: string;
  status: StageStatus;
  detail?: string | null;
}

export type C2PAStatus =
  | "VERIFIED CREDENTIALS"
  | "CREDENTIALS FOUND — VALIDATION INCOMPLETE"
  | "UNTRUSTED SIGNER"
  | "INVALID CREDENTIALS"
  | "NO CREDENTIALS FOUND"
  | "UNSUPPORTED / ERROR";

export type AIDetectionStatus =
  | "COMPLETED"
  | "AI_DETECTION_SKIPPED_BY_USER"
  | "AI_DETECTION_NOT_CONFIGURED"
  | "AI_DETECTION_UNAVAILABLE";

export type FinalAssessmentCategory =
  | "Evidence available"
  | "Limited evidence"
  | "Incomplete verification"
  | "Conflicting signals"
  | "Analysis unavailable";

export interface PresignUploadResponse {
  upload_id: string;
  presigned_post: {
    url: string;
    fields: Record<string, string>;
  };
  upload_token: string;
  expires_at: string;
  max_file_size_bytes: number;
}

export interface CreateAnalysisResponse {
  analysis_id: string;
  access_token: string;
  status: AnalysisStatus;
  created_at: string;
}

export interface IntegrityResult {
  algorithm: string;
  sha256_hex: string;
  file_size_bytes: number;
  explanation: string;
}

export interface PrivacyIndicators {
  gps_metadata_present: boolean;
  gps_coordinates_redacted: boolean;
  device_serial_present: boolean;
  device_serial_redacted: boolean;
  note: string;
}

export interface MetadataResult {
  file_format: string;
  mime_type: string;
  file_size_bytes: number;
  width: number;
  height: number;
  color_mode: string;
  camera_make: string | null;
  camera_model: string | null;
  software: string | null;
  timestamps: Record<string, string>;
  exif: Record<string, unknown>;
  iptc: Record<string, unknown>;
  xmp: Record<string, unknown>;
  metadata_status: string;
  metadata_status_explanation: string;
  privacy_indicators: PrivacyIndicators;
  available_evidence: string[];
  missing_information: string[];
  warnings: string[];
}

export interface C2PASigningInfo {
  issuer: string | null;
  common_name: string | null;
  algorithm: string | null;
  time: string | null;
}

export interface C2PAAction {
  action: string;
  when: string | null;
  software_agent: string | null;
  digital_source_type: string | null;
  parameters: Record<string, unknown> | null;
}

export interface C2PAIngredient {
  title: string | null;
  format: string | null;
  relationship: string | null;
  instance_id: string | null;
}

export interface C2PAResult {
  status: C2PAStatus;
  manifest_present: boolean;
  active_manifest: string | null;
  claim_generator: string | null;
  claim_version: number | null;
  title: string | null;
  signing_info: C2PASigningInfo | null;
  signature_valid: boolean | null;
  trust_chain_valid: boolean | null;
  creation_actions: C2PAAction[];
  editing_actions: C2PAAction[];
  ingredients: C2PAIngredient[];
  ai_assertions: Record<string, unknown>[];
  provenance_references: string[];
  validation_errors: { code: string; explanation: string }[];
  validation_warnings: { code: string; explanation: string }[];
  tool_version: string | null;
  spec_note: string;
  explanation: string;
  raw_manifest_summary: Record<string, unknown> | null;
}

export interface AIRawLabelScore {
  label: string;
  score: number;
}

export interface AIDetectionResult {
  status: AIDetectionStatus;
  user_consented: boolean;
  model_id: string | null;
  model_version: string | null;
  inference_provider: string | null;
  predicted_class: string | null;
  raw_model_score: number | null;
  all_scores: AIRawLabelScore[];
  signal_description: string;
  limitations: string[];
  error_reason: string | null;
}

export interface FileOverview {
  file_format: string;
  mime_type: string;
  width: number;
  height: number;
  file_size_bytes: number;
  color_mode: string;
  analysis_timestamp: string;
  sha256_hex: string;
}

export interface TrustReport {
  report_version: string;
  generated_at: string;
  file_overview: FileOverview;
  provenance_report: C2PAResult;
  metadata_report: MetadataResult;
  integrity_report: IntegrityResult;
  ai_analysis: AIDetectionResult;
  final_assessment_category: FinalAssessmentCategory;
  final_assessment_summary: string;
  evidence_highlights: string[];
  what_this_result_does_not_prove: string[];
  tool_versions: Record<string, string>;
}

export interface AnalysisRecordResponse {
  analysis_id: string;
  status: AnalysisStatus;
  created_at: string;
  updated_at: string;
  ai_consent: boolean;
  source_file_deleted: boolean;
  stages: AnalysisStage[];
  completed_modules: string[];
  report: TrustReport | null;
  error: string | null;
}
