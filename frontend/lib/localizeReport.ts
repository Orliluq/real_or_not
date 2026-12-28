import type { Locale } from "@/lib/i18n";
import type {
  AIDetectionResult,
  C2PAResult,
  FinalAssessmentCategory,
  MetadataResult,
  TrustReport,
} from "@/types/analysis";

const C2PA_EXPLANATIONS_ES: Record<C2PAResult["status"], string> = {
  "VERIFIED CREDENTIALS":
    "Se detectaron credenciales C2PA válidas con firma criptográfica íntegra y cadena de confianza verificada.",
  "UNTRUSTED SIGNER":
    "Se detectó un manifiesto C2PA con firma criptográfica íntegra, pero el certificado del firmante no pertenece a una lista de confianza configurada.",
  "CREDENTIALS FOUND — VALIDATION INCOMPLETE":
    "Se detectó un manifiesto C2PA, pero la validación criptográfica o de la cadena de confianza quedó incompleta.",
  "INVALID CREDENTIALS":
    "Se encontró un manifiesto C2PA, pero la verificación falló (firma inválida o archivo alterado después de ser firmado).",
  "NO CREDENTIALS FOUND":
    "No se encontraron Content Credentials (C2PA) incrustadas en este archivo. Su ausencia no demuestra que la imagen sea falsa o generada por IA.",
  "UNSUPPORTED / ERROR":
    "No fue posible completar la verificación C2PA para este archivo debido a un formato no compatible o error de lectura.",
};

const C2PA_SPEC_NOTE_ES =
  "C2PA verifica la procedencia criptográfica e integridad de las credenciales adjuntas, nunca la veracidad del hecho representado en la imagen.";

const METADATA_EXPLANATIONS_ES: Record<string, string> = {
  present:
    "El archivo contiene metadatos técnicos (EXIF/XMP/IPTC). Los metadatos ayudan a contextualizar el archivo, pero pueden editarse o eliminarse fácilmente.",
  minimal:
    "El archivo conserva solo metadatos técnicos mínimos; no se encontraron campos extensos de cámara o historial de edición.",
  likely_stripped:
    "Los metadatos parecen haber sido eliminados o re-codificados (habitual tras subir o reenviar imágenes en redes sociales o mensajería), aunque aún puedan conservarse campos parciales.",
  unavailable:
    "No se pudieron extraer metadatos legibles de este archivo.",
};

const INTEGRITY_EXPLANATION_ES =
  "SHA-256 identifica de forma exacta los bytes originales del archivo subido. Permite comprobar si dos archivos son idénticos, pero no demuestra quién creó la imagen ni si su contenido es verdadero.";

const ASSESSMENT_SUMMARIES_ES: Record<FinalAssessmentCategory, string> = {
  "Evidence available":
    "Se recopilaron evidencias técnicas verificables en múltiples capas. Revisa cada módulo de forma independiente junto con sus limitaciones antes de sacar conclusiones.",
  "Limited evidence":
    "Las evidencias técnicas disponibles en el archivo son limitadas (por ejemplo, sin credenciales C2PA o con metadatos mínimos). La falta de evidencias no prueba falsedad.",
  "Incomplete verification":
    "Parte de la verificación quedó incompleta o con un firmante fuera de la lista de confianza. Revisa los hallazgos detallados en cada módulo.",
  "Conflicting signals":
    "Se observaron señales técnicas en conflicto o credenciales inválidas. Inspecciona los errores de validación y cada señal por separado.",
  "Analysis unavailable":
    "No se pudo completar el análisis forense debido a un error de procesamiento o validación.",
};

const DOES_NOT_PROVE_MAP_ES: Array<[RegExp, string]> = [
  [
    /absence of c2pa/i,
    "La ausencia de credenciales C2PA no demuestra que la imagen sea falsa, manipulada ni generada por IA.",
  ],
  [
    /valid c2pa|c2pa credentials verify/i,
    "Una credencial C2PA válida verifica procedencia e integridad del archivo, no que el evento representado haya ocurrido realmente.",
  ],
  [
    /metadata.*stripped|metadata.*edited|missing metadata/i,
    "La ausencia o edición de metadatos EXIF/XMP no prueba manipulación maliciosa: la mayoría de redes sociales los eliminan automáticamente.",
  ],
  [
    /sha-256|hash/i,
    "El hash SHA-256 certifica la identidad binaria del archivo analizado, no su origen ni su veracidad.",
  ],
  [
    /ai.*detector|experimental.*classifier|model.*score|synthetic/i,
    "El clasificador experimental de IA puede producir falsos positivos y falsos negativos; su puntaje crudo nunca equivale a una probabilidad universal de autenticidad.",
  ],
  [
    /no single|single detector|absolute truth/i,
    "Ningún detector individual ni este reporte constituyen prueba definitiva de verdad o falsedad absoluta.",
  ],
];

const AI_LIMITATIONS_MAP_ES: Array<[RegExp, string]> = [
  [
    /not a universal probability|not authenticity probabilities|softmax/i,
    "El modelo devuelve un puntaje relativo sobre su distribución de entrenamiento, no una probabilidad universal de que la imagen sea real o generada por IA.",
  ],
  [
    /compression|cropping|screenshots|false positives|false negatives/i,
    "La compresión, recortes, capturas de pantalla, edición intensa o generadores nuevos pueden producir falsos positivos y falsos negativos.",
  ],
  [
    /overfitting|corroborate|out-of-distribution/i,
    "Se ha reportado sobreajuste ocasional en fotografías fuera de distribución; corrobora siempre con señales de procedencia (C2PA) y metadatos.",
  ],
  [
    /experimental|sole evidence|standalone/i,
    "La detección de IA es una señal experimental y nunca debe usarse como única evidencia de autenticidad o falsificación.",
  ],
  [
    /consent|external|hugging face/i,
    "La inferencia externa solo se ejecuta con consentimiento explícito del usuario.",
  ],
];

export function localizeC2PAExplanation(c2pa: C2PAResult, locale: Locale): string {
  if (locale === "en") return c2pa.explanation;
  return C2PA_EXPLANATIONS_ES[c2pa.status] || c2pa.explanation;
}

export function localizeC2PASpecNote(c2pa: C2PAResult, locale: Locale): string {
  if (locale === "en") return c2pa.spec_note;
  return C2PA_SPEC_NOTE_ES;
}

export function localizeMetadataExplanation(
  metadata: MetadataResult,
  locale: Locale
): string {
  if (locale === "en") return metadata.metadata_status_explanation;
  return (
    METADATA_EXPLANATIONS_ES[metadata.metadata_status] ||
    metadata.metadata_status_explanation
  );
}

export function localizeIntegrityExplanation(
  explanation: string,
  locale: Locale
): string {
  if (locale === "en") return explanation;
  return INTEGRITY_EXPLANATION_ES;
}

export function localizeAISignalDescription(
  ai: AIDetectionResult,
  locale: Locale
): string {
  if (locale === "en") return ai.signal_description;
  switch (ai.status) {
    case "AI_DETECTION_SKIPPED_BY_USER":
      return "Detección externa con IA omitida porque no se marcó el consentimiento explícito.";
    case "AI_DETECTION_NOT_CONFIGURED":
      return "El proveedor externo de detección de IA no está configurado en este entorno.";
    case "AI_DETECTION_UNAVAILABLE":
      return "El proveedor externo de inferencia no estuvo disponible temporalmente; el resto de módulos forenses se completaron con normalidad.";
    case "COMPLETED": {
      if (typeof ai.raw_model_score === "number" && ai.raw_model_score < 0.6) {
        return "Señal experimental no concluyente (puntaje crudo < 0.60); no apunta con claridad hacia contenido sintético ni no sintético.";
      }
      if (/inconclusive/i.test(ai.signal_description)) {
        return "Señal experimental no concluyente; revisa las salidas crudas del clasificador y sus limitaciones.";
      }
      const cls = (ai.predicted_class || "").toLowerCase();
      if (cls === "hum" || cls === "human" || cls === "real") {
        return "Señal experimental del modelo consistente con imagen no sintética (sujeta a las limitaciones del clasificador).";
      }
      if (cls === "ai" || cls === "fake" || cls === "artificial" || cls === "deepfake") {
        return "Señal experimental del modelo consistente con contenido sintético o generado por IA (sujeta a las limitaciones del clasificador).";
      }
      return "Inferencia experimental completada; revisa las salidas crudas del clasificador y sus limitaciones.";
    }
    default:
      return ai.signal_description;
  }
}

export function localizeAILimitation(text: string, locale: Locale): string {
  if (locale === "en") return text;
  for (const [pattern, translated] of AI_LIMITATIONS_MAP_ES) {
    if (pattern.test(text)) return translated;
  }
  return text;
}

export function localizeAssessmentSummary(
  report: TrustReport,
  locale: Locale
): string {
  if (locale === "en") return report.final_assessment_summary;
  return (
    ASSESSMENT_SUMMARIES_ES[report.final_assessment_category] ||
    report.final_assessment_summary
  );
}

export function localizeDoesNotProve(line: string, locale: Locale): string {
  if (locale === "en") return line;
  for (const [pattern, translated] of DOES_NOT_PROVE_MAP_ES) {
    if (pattern.test(line)) return translated;
  }
  return line;
}

export function localizeEvidenceHighlight(line: string, locale: Locale): string {
  if (locale === "en") return line;
  const shaMatch = line.match(/SHA-256.*?([0-9a-f]{12,64})/i);
  if (shaMatch) {
    return `Integridad SHA-256 calculada sobre el binario original (${shaMatch[1].slice(0, 12)}…).`;
  }
  if (/no c2pa|no content credentials/i.test(line)) {
    return "Sin credenciales C2PA incrustadas en el archivo.";
  }
  if (/untrusted signer/i.test(line)) {
    return "Manifiesto C2PA presente con firma válida, pero firmante fuera de la lista de confianza.";
  }
  if (/verified credentials/i.test(line)) {
    return "Credenciales C2PA verificadas criptográficamente con cadena de confianza válida.";
  }
  if (/invalid credentials/i.test(line)) {
    return "Credenciales C2PA inválidas o alteradas después de la firma.";
  }
  if (/metadata.*present/i.test(line)) {
    return "Metadatos técnicos EXIF/XMP presentes en el archivo.";
  }
  if (/metadata.*minimal|likely_stripped|no exif|minimal metadata/i.test(line)) {
    return "Metadatos técnicos mínimos o eliminados en el archivo.";
  }
  if (/ai detection.*skipped|without consent|not authorized/i.test(line)) {
    return "Detección experimental con IA omitida (sin consentimiento explícito).";
  }
  if (/ai detection.*unavailable/i.test(line)) {
    return "Detección experimental con IA no disponible temporalmente.";
  }
  if (/ai.*signal|classifier|predicted/i.test(line)) {
    return line
      .replace(/Experimental AI classifier predicted/i, "El clasificador experimental de IA predijo")
      .replace(/raw score/i, "puntaje crudo");
  }
  return line;
}

export function localizeStageStatus(
  status: string,
  detail: string | null | undefined,
  locale: Locale
): string {
  if (locale === "en") return detail || status;
  const statusMap: Record<string, string> = {
    pending: "pendiente",
    in_progress: "en curso",
    completed: "completado",
    skipped: "omitido",
    failed: "fallido",
  };
  if (!detail) return statusMap[status] || status;
  const detailMap: Record<string, string> = {
    "Not authorized": "Sin consentimiento",
    present: "presente",
    minimal: "mínimo",
    likely_stripped: "posiblemente eliminado",
    unavailable: "no disponible",
    "NO CREDENTIALS FOUND": "SIN CREDENCIALES",
    "VERIFIED CREDENTIALS": "VERIFICADAS",
    "UNTRUSTED SIGNER": "FIRMANTE NO CONFIABLE",
    "INVALID CREDENTIALS": "INVÁLIDAS",
  };
  return detailMap[detail] || detail;
}

export function formatModelVersion(version: string | null | undefined): string {
  if (!version) return "—";
  if (/^[0-9a-f]{40}$/i.test(version.trim())) {
    return version.trim().slice(0, 10);
  }
  return version;
}
