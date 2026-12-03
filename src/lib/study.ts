export const STUDY_PDF_LIMIT = 25 * 1024 * 1024;

export function validStudyFile(file: { name: string; type: string; size: number }) {
  return file.name.toLowerCase().endsWith(".pdf") && (file.type === "application/pdf" || file.type === "") && file.size > 0 && file.size <= STUDY_PDF_LIMIT;
}
