import html2pdf from "html2pdf.js";
import { PDF_CSS, buildReportBody } from "./CaseReportTemplate";

export const getCasePdfFilename = (caseItem) =>
  `case-${caseItem?.caseNumber || caseItem?._id || "report"}.pdf`;

export const getPdfOptions = (caseItem) => ({
  margin: 10,
  filename: getCasePdfFilename(caseItem),
  image: { type: "jpeg", quality: 0.98 },
  html2canvas: { scale: 2, useCORS: true },
  jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
  pagebreak: {
    mode: ["css", "legacy"],
    avoid: ["tr", "li", ".section h2", ".note"],
  },
});

const buildContainer = (caseItem) => {
  const container = document.createElement("div");
  container.innerHTML = `<style>${PDF_CSS}</style>${buildReportBody(caseItem)}`;
  return container;
};

// Used by the Export PDF button
export const downloadCasePdf = (caseItem) =>
  html2pdf().set(getPdfOptions(caseItem)).from(buildContainer(caseItem)).save();

// Used by the email flow: returns a Blob instead of downloading
export const buildCasePdfBlob = (caseItem) =>
  html2pdf()
    .set(getPdfOptions(caseItem))
    .from(buildContainer(caseItem))
    .outputPdf("blob");