import React from 'react';
import { createRoot } from 'react-dom/client';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { toPng } from 'html-to-image';
import { Institution, StaffMember, Student } from '../../../types';
import { useAppStore } from '../../../store/useAppStore';
import { resolveAuthorityLogoUrl } from '../../../constants/authorityLogos';
import { HspStipendApplication } from '../hsp/hspTypes';
import { toBengaliDigitsPreserveLeadingZeros } from '../hsp/hspValidation';
import {
  HSP_REGISTER_PAGE_METRICS,
  HSP_REGISTER_ROWS_PER_PAGE,
  paginateRegisterGroups,
  resolveRegisterCommitteeGroups,
} from '../hsp/hspRegisterPagination';
import { HspStipendFormDocument } from '../components/HspStipendFormDocument';
import {
  HspRegisterPageSheet,
  formatBengaliDateDisplay,
} from '../components/HspStipendRegisterDocument';
import { HspParentNidCertificateDocument } from '../components/HspParentNidCertificateDocument';
import { HspStipendService } from '../../../services/hspStipendService';
import { savePdfSafely } from './revenueScholarshipPdfExporter';

async function waitForFontsAndImages(element: HTMLElement): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const images = Array.from(element.querySelectorAll('img'));
  if (images.length === 0) return;

  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        setTimeout(resolve, 2500);
      });
    })
  );
}

async function waitForNextFrame(delayMs = 40): Promise<void> {
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(resolve, delayMs));
    } else {
      setTimeout(resolve, delayMs);
    }
  });
}

async function captureElementToPng(el: HTMLElement, widthPx: number, heightPx: number): Promise<string> {
  try {
    return await toPng(el, {
      pixelRatio: 2.0,
      backgroundColor: '#ffffff',
      cacheBust: true,
      width: widthPx,
      height: heightPx,
    });
  } catch {
    const canvas = await html2canvas(el, {
      scale: 2.0,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: widthPx,
      height: heightPx,
    });
    return canvas.toDataURL('image/png', 1.0);
  }
}

/**
 * Generates and downloads a true 5-page A4 Portrait PDF of the official PMEAT HSP application form.
 * Uses permission-checked official report data service so complete verified NID/account values are
 * sourced directly from canonical database records and export events are audited.
 */
export async function downloadHspStipendFivePagePdf(
  application: HspStipendApplication,
  student?: Student,
  institution?: Institution
): Promise<boolean> {
  const { records } = await HspStipendService.prepareOfficialPdfExportData({
    applications: [application],
    exportKind: 'five_page_form_pdf',
    requireUnmasked: true,
  });
  const verifiedApp = records[0] || application;

  const container = document.createElement('div');
  container.id = 'hsp-stipend-5page-pdf-sandbox';
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '-10000px';
  container.style.width = '794px';
  container.style.zIndex = '-99999';
  container.style.pointerEvents = 'none';
  container.style.backgroundColor = '#ffffff';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    await new Promise<void>((resolve) => {
      root.render(
        <HspStipendFormDocument
          application={verifiedApp}
          student={student}
          institution={institution}
        />
      );
      setTimeout(resolve, 450);
    });

    await waitForFontsAndImages(container);

    const pageElements = Array.from(
      container.querySelectorAll<HTMLElement>('[data-hsp-page]')
    );
    if (pageElements.length === 0) {
      throw new Error('আবেদন ফরমের পৃষ্ঠা রেন্ডার করা যায়নি।');
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const a4W = 210;
    const a4H = 297;

    for (let i = 0; i < pageElements.length; i++) {
      const pageEl = pageElements[i];
      const measuredH = Math.max(1123, pageEl.scrollHeight);
      const pngData = await captureElementToPng(pageEl, 794, measuredH);

      if (i > 0) {
        pdf.addPage('a4', 'portrait');
      }

      // Preserve aspect ratio cleanly inside A4 so nothing crops even on long addresses/names
      const scale = Math.min(a4W / 794, a4H / measuredH);
      const drawW = 794 * scale;
      const drawH = measuredH * scale;
      const offsetX = (a4W - drawW) / 2;
      pdf.addImage(pngData, 'PNG', offsetX, 0, drawW, drawH, undefined, 'FAST');
    }

    const sInfo = verifiedApp.finalizedSnapshot?.studentInfo || verifiedApp.studentInfo;
    const cleanName = (sInfo.nameEn || sInfo.nameBn || 'student').replace(/[^\w\u0980-\u09FF]+/g, '_');
    const filename = `HSP_Application_5Page_${cleanName}_${verifiedApp.admissionSession || 'official'}.pdf`;

    return await savePdfSafely(pdf, filename);
  } finally {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}

export interface DownloadHspRegisterPdfOptions {
  requireUnmasked?: boolean;
  onProgress?: (currentPage: number, totalPages: number) => void;
}

/**
 * Downloads the Institutional HSP Stipend Master Register (Multi-Page A4 Landscape).
 * - Strictly places up to 5 records per A4 Landscape page inside each committee group.
 * - Resolves left Institution Logo from Institution Settings and right PMEAT Authority Logo
 *   from System Admin -> কর্তৃপক্ষের লোগো (`authorityLogos['pm_trust']`).
 * - Completely decoupled from on-screen masking: for authorized users (`scholarships:view_sensitive`),
 *   official PDF exports ALWAYS include complete verified NID, Birth Registration, and Account Numbers
 *   from canonical database records and record a security audit event.
 * - Renders and captures one page at a time at exact 1:1 A4 Landscape scale (297mm × 210mm).
 */
export async function downloadHspStipendRegisterPdf(
  applications: HspStipendApplication[],
  institution: Institution,
  options?: DownloadHspRegisterPdfOptions
): Promise<boolean> {
  if (!applications || applications.length === 0) {
    throw new Error('পিডিএফ তৈরির জন্য কোনো উপবৃত্তির আবেদন পাওয়া যায়নি।');
  }

  const { records, allowUnmasked } = await HspStipendService.prepareOfficialPdfExportData({
    applications,
    exportKind: 'register_pdf',
    requireUnmasked: options?.requireUnmasked ?? true,
  });

  const storeState = useAppStore.getState();
  const { groups } = resolveRegisterCommitteeGroups(records, {
    institution,
    staff: storeState.staff,
    classTeacherAssignments: storeState.classTeacherAssignments,
    managingCommittee: storeState.managingCommittee,
    managingCommitteesList: storeState.managingCommitteesList,
    subCommittees: storeState.subCommittees,
    academicClasses: storeState.academicClasses,
    academicSections: storeState.academicSections,
    masterBankPayments: storeState.masterBankPayments,
    showUnmaskedNumbers: allowUnmasked,
  });

  if (groups.length === 0) {
    throw new Error('রেজিস্টারের জন্য প্রযোজ্য রেকর্ড পাওয়া যায়নি।');
  }

  const pages = paginateRegisterGroups(groups, {
    rowsPerPage: HSP_REGISTER_ROWS_PER_PAGE,
    showUnmaskedNumbers: allowUnmasked,
    masterBankPayments: storeState.masterBankPayments,
    students: storeState.students,
  });

  if (pages.length === 0) {
    throw new Error('রেজিস্টারের পৃষ্ঠা তৈরি করা যায়নি।');
  }

  const m = HSP_REGISTER_PAGE_METRICS;
  const pmeatAuthorityLogoUrl = resolveAuthorityLogoUrl(
    'pm_trust',
    storeState.authorityLogos,
    storeState.scholarshipSettings
  );
  const sessionSummaryLabel =
    Array.from(new Set(records.map((a) => (a.admissionSession || '').trim()).filter(Boolean)))
      .map((s) => toBengaliDigitsPreserveLeadingZeros(s))
      .join(', ') || 'সকল সেশন';
  const printDateBn = formatBengaliDateDisplay();

  const container = document.createElement('div');
  container.id = 'hsp-stipend-register-pdf-sandbox';
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '-10000px';
  container.style.width = `${m.pageWidthPx}px`;
  container.style.zIndex = '-99999';
  container.style.pointerEvents = 'none';
  container.style.backgroundColor = '#ffffff';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const a4W = 297;
    const a4H = 210;

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      options?.onProgress?.(page.pageNumber, page.totalPages);

      root.render(
        <HspRegisterPageSheet
          page={page}
          institution={institution}
          totalApplicationsCount={records.length}
          sessionSummaryLabel={sessionSummaryLabel}
          authorityLogoUrl={pmeatAuthorityLogoUrl}
          printDateBn={printDateBn}
          isLastPage={i === pages.length - 1}
        />
      );

      await waitForNextFrame(60);
      await waitForFontsAndImages(container);

      const pageEl = container.querySelector<HTMLElement>('[data-hsp-register-page]');
      if (!pageEl) {
        throw new Error(`পৃষ্ঠা ${page.pageNumber} রেন্ডার করা যায়নি।`);
      }

      const pngData = await captureElementToPng(pageEl, m.pageWidthPx, m.pageHeightPx);

      if (i > 0) {
        pdf.addPage('a4', 'landscape');
      }

      // Exact 1:1 A4 Landscape mapping — ZERO shrink-to-fit compression!
      pdf.addImage(pngData, 'PNG', 0, 0, a4W, a4H, undefined, 'FAST');
    }

    const session = records[0]?.admissionSession || 'official';
    return await savePdfSafely(pdf, `HSP_Stipend_Register_${session}.pdf`);
  } finally {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}

export interface GenerateParentNidCertificatePdfParams {
  application: HspStipendApplication;
  institution: Institution;
  staff?: StaffMember[];
  memoNo?: string;
  issueDateIso?: string;
}

export interface GeneratedParentNidCertificatePdfResult {
  pdf: jsPDF;
  blob: Blob;
  file: File;
  filename: string;
}

/**
 * Generates an official A4 Portrait Institutional Pad Certificate PDF (`210mm × 297mm`)
 * for PMEAT HSP Special Entry (Parent NID Unavailability).
 * Returns a real `File` & `Blob` so callers can either download it for HSP-MIS upload
 * or attach it directly as `parent_nid_unavailable_cert` evidence in one click.
 */
export async function generateHspParentNidCertificatePdf(
  params: GenerateParentNidCertificatePdfParams
): Promise<GeneratedParentNidCertificatePdfResult> {
  const { application, institution, memoNo, issueDateIso } = params;
  const staff = params.staff ?? useAppStore.getState().staff;

  const container = document.createElement('div');
  container.id = 'hsp-nid-certificate-pdf-sandbox';
  container.style.position = 'fixed';
  container.style.top = '0';
  container.style.left = '-10000px';
  container.style.width = '794px';
  container.style.zIndex = '-99999';
  container.style.pointerEvents = 'none';
  container.style.backgroundColor = '#ffffff';
  document.body.appendChild(container);

  const root = createRoot(container);

  try {
    root.render(
      <HspParentNidCertificateDocument
        application={application}
        institution={institution}
        staff={staff}
        memoNo={memoNo}
        issueDateIso={issueDateIso}
      />
    );

    await waitForNextFrame(80);
    await waitForFontsAndImages(container);

    const pageEl = container.querySelector<HTMLElement>('[data-hsp-nid-certificate-page]');
    if (!pageEl) {
      throw new Error('প্রত্যয়নপত্র রেন্ডার করা যায়নি।');
    }

    const measuredH = Math.max(1123, pageEl.scrollHeight);
    const pngData = await captureElementToPng(pageEl, 794, measuredH);

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const a4W = 210;
    const a4H = 297;
    const scale = Math.min(a4W / 794, a4H / measuredH);
    const drawW = 794 * scale;
    const drawH = measuredH * scale;
    const offsetX = (a4W - drawW) / 2;

    pdf.addImage(pngData, 'PNG', offsetX, 0, drawW, drawH, undefined, 'FAST');

    const sInfo = application.finalizedSnapshot?.studentInfo || application.studentInfo;
    const cleanName = (sInfo.nameEn || sInfo.nameBn || 'student').replace(/[^\w\u0980-\u09FF]+/g, '_');
    const cleanRoll = (sInfo.currentRoll || '').replace(/[^\w]+/g, '');
    const filename = `HSP_NID_Certificate_${cleanName}${cleanRoll ? `_${cleanRoll}` : ''}.pdf`;

    const blob = pdf.output('blob');
    const file = new File([blob], filename, { type: 'application/pdf' });

    return { pdf, blob, file, filename };
  } finally {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}

/**
 * Generates and downloads the uploadable Institutional Pad Certificate PDF for HSP-MIS.
 */
export async function downloadHspParentNidCertificatePdf(
  params: GenerateParentNidCertificatePdfParams
): Promise<boolean> {
  const { pdf, filename } = await generateHspParentNidCertificatePdf(params);
  return await savePdfSafely(pdf, filename);
}


