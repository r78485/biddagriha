/**
 * PDF & Print Export Utilities for Student Withdrawal Documents:
 * - Official Transfer Certificate (A4 Portrait)
 * - Official Institutional Letter (A4 Portrait)
 * - Acknowledgement of Receipt (A4 Portrait)
 * - Multi-page Dynamic Distribution Register (A4 / Letter / Legal Landscape)
 * - Authorized Excel Register Export (via `exportSecureSpreadsheet`)
 *
 * Reuses `html-to-image` + `jsPDF` + `savePdfWithFilePicker` so HarfBuzz Bengali conjuncts
 * render identically to on-screen typography.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import { toJpeg } from 'html-to-image';
import { Institution } from '../../../../types';
import {
  RegisterPaperSize,
  TransferCertificateRecord,
  TransferCopyType,
  TransferDeliveryRecord,
} from '../../../../types/withdrawal';
import { savePdfWithFilePicker } from '../../../../utils/pdfGenerator';
import { exportSecureSpreadsheet } from '../../../../utils/secureSpreadsheet';
import { TransferCertificateDocument } from '../documents/TransferCertificateDocument';
import { OfficialLetterDocument } from '../documents/OfficialLetterDocument';
import { AcknowledgementDocument } from '../documents/AcknowledgementDocument';
import { DistributionRegisterDocument } from '../documents/DistributionRegisterDocument';
import {
  paginateDistributionRegister,
  REGISTER_PAPER_METRICS,
} from './registerPagination';

async function waitForFontsAndImages(container: HTMLElement): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2500);
      });
    })
  );
  await new Promise((r) => setTimeout(r, 120));
}

async function renderSinglePortraitPdf(
  element: React.ReactElement,
  filename: string
): Promise<boolean> {
  const staging = document.createElement('div');
  staging.style.position = 'fixed';
  staging.style.left = '-10000px';
  staging.style.top = '0';
  staging.style.width = '794px';
  staging.style.background = '#ffffff';
  staging.style.zIndex = '-9999';
  document.body.appendChild(staging);

  const root = createRoot(staging);
  try {
    root.render(element);
    await waitForFontsAndImages(staging);
    const target = (staging.firstElementChild as HTMLElement) || staging;
    const dataUrl = await toJpeg(target, {
      quality: 0.96,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
    return await savePdfWithFilePicker(pdf, filename);
  } finally {
    root.unmount();
    if (staging.parentNode) staging.parentNode.removeChild(staging);
  }
}

export async function downloadTransferCertificatePdf(
  certificate: TransferCertificateRecord,
  options?: {
    copyTypeOverride?: TransferCopyType;
    includeDigitalSignatureOverride?: boolean;
  }
): Promise<boolean> {
  const copySuffix = options?.copyTypeOverride || certificate.copyType || 'original';
  const safeTc = certificate.tcNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  return renderSinglePortraitPdf(
    <TransferCertificateDocument
      certificate={certificate}
      copyTypeOverride={options?.copyTypeOverride}
      includeDigitalSignatureOverride={options?.includeDigitalSignatureOverride}
    />,
    `Transfer_Certificate_${safeTc}_${copySuffix}.pdf`
  );
}

export async function downloadOfficialLetterPdf(
  institution: Institution | null | undefined,
  certificate: TransferCertificateRecord
): Promise<boolean> {
  const safeTc = certificate.tcNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  return renderSinglePortraitPdf(
    <OfficialLetterDocument institution={institution} certificate={certificate} />,
    `TC_Official_Letter_${safeTc}.pdf`
  );
}

export async function downloadAcknowledgementPdf(
  certificate: TransferCertificateRecord,
  delivery?: TransferDeliveryRecord | null,
  draftRecipient?: { name?: string; relation?: string; mobile?: string }
): Promise<boolean> {
  const safeTc = certificate.tcNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  return renderSinglePortraitPdf(
    <AcknowledgementDocument
      certificate={certificate}
      delivery={delivery}
      draftRecipientName={draftRecipient?.name}
      draftRecipientRelation={draftRecipient?.relation}
      draftRecipientMobile={draftRecipient?.mobile}
    />,
    `TC_Acknowledgement_${safeTc}.pdf`
  );
}

/**
 * Exports multi-page TC Distribution Register PDF using dynamic pagination.
 */
export async function downloadDistributionRegisterPdf(
  institution: Institution | null | undefined,
  records: TransferDeliveryRecord[],
  paperSize: RegisterPaperSize = 'a4'
): Promise<boolean> {
  const metrics = REGISTER_PAPER_METRICS[paperSize];
  const pages = paginateDistributionRegister(records, { paperSize });

  const staging = document.createElement('div');
  staging.style.position = 'fixed';
  staging.style.left = '-12000px';
  staging.style.top = '0';
  staging.style.width = `${metrics.pageWidthPx}px`;
  staging.style.background = '#ffffff';
  staging.style.zIndex = '-9999';
  document.body.appendChild(staging);

  const root = createRoot(staging);
  try {
    root.render(
      <DistributionRegisterDocument
        institution={institution}
        pages={pages}
        paperSize={paperSize}
      />
    );
    await waitForFontsAndImages(staging);

    const sheetNodes = Array.from(
      staging.querySelectorAll('.tc-register-page-sheet')
    ) as HTMLElement[];

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [metrics.pageWidthMm, metrics.pageHeightMm],
    });

    for (let i = 0; i < sheetNodes.length; i++) {
      if (i > 0) {
        pdf.addPage([metrics.pageWidthMm, metrics.pageHeightMm], 'landscape');
      }
      const imgData = await toJpeg(sheetNodes[i], {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
      });
      pdf.addImage(imgData, 'JPEG', 0, 0, metrics.pageWidthMm, metrics.pageHeightMm, undefined, 'FAST');
    }

    const dateTag = new Date().toISOString().split('T')[0];
    return await savePdfWithFilePicker(pdf, `TC_Distribution_Register_${dateTag}.pdf`);
  } finally {
    root.unmount();
    if (staging.parentNode) staging.parentNode.removeChild(staging);
  }
}

/**
 * Exports filtered Distribution Register entries to Excel via Biddalok's secure spreadsheet engine
 * (formula-injection protected, preserves leading zeros on mobile & registration numbers).
 */
export async function exportDistributionRegisterExcel(
  records: TransferDeliveryRecord[]
): Promise<void> {
  const confirmed = records.filter((r) => r.confirmationStatus === 'confirmed');
  const headers = [
    'ক্রম',
    'শিক্ষার্থীর নাম',
    'পিতার নাম',
    'মাতার নাম',
    'শ্রেণি ও শাখা/বিভাগ',
    'রোল',
    'জন্ম তারিখ',
    'গ্রাম',
    'ডাকঘর',
    'উপজেলা ও জেলা',
    'আবেদন নম্বর',
    'টিসি আবেদনের তারিখ',
    'বোর্ড রেজিস্ট্রেশন নম্বর',
    'টিসি নম্বর',
    'গ্রহণের তারিখ',
    'গ্রহীতার নাম',
    'গ্রহীতার সম্পর্ক',
    'মোবাইল নম্বর',
    'প্রাপ্তি নং',
  ];

  const rows = confirmed.map((rec, idx) => {
    const s = rec.registerSnapshot;
    return [
      idx + 1,
      s.studentNameBn,
      s.fatherNameBn,
      s.motherNameBn,
      s.classSectionGroupBn,
      s.rollBn,
      s.dobBn,
      s.villageBn,
      s.postOfficeBn,
      s.upazilaDistrictBn,
      s.applicationNo,
      s.applicationDateBn,
      s.boardRegistrationNo,
      s.tcNumber,
      s.deliveryDateBn,
      rec.recipientName,
      rec.recipientRelation,
      s.contactMobile,
      rec.acknowledgementNo,
    ];
  });

  const dateTag = new Date().toISOString().split('T')[0];
  exportSecureSpreadsheet(
    [headers, ...rows],
    'TC Distribution Register',
    `TC_Distribution_Register_${dateTag}.xlsx`
  );
}

/**
 * Opens an isolated print window with clean @page rules for crisp direct printing.
 */
export function triggerIsolatedPrint(
  htmlElement: HTMLElement,
  title: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
  paperSize: RegisterPaperSize = 'a4'
): void {
  const printWin = window.open('', '_blank', 'width=1100,height=820');
  if (!printWin) {
    window.print();
    return;
  }

  const sizeKeyword = paperSize === 'letter' ? 'letter' : paperSize === 'legal' ? 'legal' : 'A4';
  const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((el) => el.outerHTML)
    .join('\n');

  printWin.document.write(`<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  ${styleTags}
  <style>
    @page { size: ${sizeKeyword} ${orientation}; margin: 0; }
    html, body { margin: 0; padding: 0; background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .no-print { display: none !important; }
  </style>
</head>
<body>${htmlElement.outerHTML}</body>
</html>`);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    printWin.print();
  }, 450);
}
