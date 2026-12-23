import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NotoSansBengaliBase64 } from './pdfFonts';
import { toBengaliNumber } from './numberUtils';
import {
  AcademicClass,
  AcademicSection,
  AcademicSession,
  CcaActivityCategory,
  CcaClub,
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaEventItemConfig,
  CcaEventType,
  CcaItemMaster,
  CcaScoringMethod,
  HydratedCcaJerseyAssignment,
  Institution,
  StaffMember,
  Student,
} from '../types';
import {
  HydratedCcaClubMember,
  HydratedCcaParticipant,
  HydratedDailyAssemblyLog,
} from '../services/ccaService';
import {
  CcaDocument,
  renderCcaDocumentToPdf,
} from './ccaDocumentEngine';

export interface CcaPdfGenerationOptions {
  skipDownload?: boolean;
  specOnly?: boolean;
}

export interface CcaPdfGenerationResult {
  filename: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  doc: jsPDF;
  ccaDocument?: CcaDocument;
}

export type CcaPdfResultThenable = CcaPdfGenerationResult & Promise<CcaPdfGenerationResult>;

const EVENT_TYPE_LABELS_BN: Record<CcaEventType, string> = {
  ANNUAL_SPORTS: 'বার্ষিক ক্রীড়া প্রতিযোগিতা',
  CULTURAL_COMPETITION: 'সাংস্কৃতিক প্রতিযোগিতা',
  EDUCATION_WEEK: 'জাতীয় শিক্ষা সপ্তাহ',
  TALENT_HUNT: 'সৃজনশীল মেধা অন্বেষণ',
  NATIONAL_DAY: 'জাতীয় দিবস উদযাপন',
  CLUB_ACTIVITY: 'ক্লাব ও স্কাউট কার্যক্রম',
  OTHER: 'অন্যান্য সহ-পাঠক্রমিক কার্যক্রম',
};

const CATEGORY_LABELS_BN: Record<CcaActivityCategory, string> = {
  SPORTS: 'ক্রীড়া (Sports)',
  CO_CURRICULAR: 'সহ-পাঠক্রমিক (Co-Curricular)',
  CULTURAL: 'সাংস্কৃতিক (Cultural)',
  CREATIVE_TALENT: 'সৃজনশীল মেধা',
  NATIONAL_DAY: 'জাতীয় দিবস',
};

const SCORING_METHOD_LABELS_BN: Record<CcaScoringMethod, string> = {
  JUDGE_AVERAGE: 'বিচারকদের গড় নম্বর',
  JUDGE_SUM: 'বিচারকদের মোট নম্বর',
  POINTS: 'প্রাপ্ত পয়েন্ট / নম্বর',
  TIME_ASC: 'সময় ভিত্তিক (সর্বনিম্ন সময় অগ্রগণ্য)',
  DISTANCE_DESC: 'দূরত্ব/উচ্চতা ভিত্তিক (সর্বোচ্চ অগ্রগণ্য)',
  DIRECT_RANK: 'সরাসরি স্থান নির্ধারণ (১ম/২য়/৩য়)',
  PARTICIPATION_ONLY: 'অংশগ্রহণমূলক (র‍্যাঙ্কিং বিহীন)',
};

const LIFECYCLE_LABELS_BN: Record<string, string> = {
  PLANNED: 'পরিকল্পিত',
  REGISTRATION_OPEN: 'নিবন্ধন চলমান',
  ONGOING: 'চলমান',
  SCORING: 'মূল্যায়ন/নম্বর এন্ট্রি',
  VERIFIED: 'যাচাইকৃত',
  APPROVED: 'অনুমোদিত',
  PUBLISHED: 'চূড়ান্ত প্রকাশিত',
  COMPLETED: 'সম্পন্ন',
  CANCELLED: 'বাতিল',
};

const CLUB_DESIGNATION_BN: Record<string, string> = {
  president: 'সভাপতি',
  vice_president: 'সহ-সভাপতি',
  general_secretary: 'সাধারণ সম্পাদক',
  patrol_leader: 'দলনেতা / পেট্রোল লিডার',
  executive_member: 'কার্যনির্বাহী সদস্য',
  member: 'সাধারণ সদস্য',
};

/**
 * Normalizes and shapes Bengali Unicode text for reliable PDF rendering:
 * - Applies NFC canonical composition
 * - Composes decomposed two-part vowel signs (\u09C7\u09BE -> \u09CB, \u09C7\u09D7 -> \u09CC)
 * - Preserves valid zero-width joiners (\u200C, \u200D) for র‍্য / র-ফলা / খণ্ড-ত
 * - Strips control characters that corrupt PDF streams
 */
export function shapeBengaliText(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  let str = String(input);
  if (!str) return '';

  str = str.normalize('NFC');
  // Recompose Bengali nukta letters decomposed by Unicode NFC canonical exclusions (য়, ড়, ঢ়)
  str = str
    .replace(/\u09AF\u09BC/g, '\u09DF')
    .replace(/\u09A1\u09BC/g, '\u09DC')
    .replace(/\u09A2\u09BC/g, '\u09DD');
  // Compose split two-part Bengali vowel signs if present in NFD/mixed input
  str = str.replace(/\u09C7\u09BE/g, '\u09CB');
  str = str.replace(/\u09C7\u09D7/g, '\u09CC');
  // Normalize whitespace while preserving newlines (strip ASCII control characters except \t, \n, \r)
  str = Array.from(str)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return !(code <= 0x08 || code === 0x0b || code === 0x0c || (code >= 0x0e && code <= 0x1f) || code === 0x7f);
    })
    .join('');
  return str;
}

/**
 * Segments Bengali text into intact grapheme clusters (conjuncts + vowel signs + modifiers)
 * so line wrapping or truncation never splits a যুক্তবর্ণ or কার-চিহ্ন.
 */
export function segmentBengaliGraphemes(text: string): string[] {
  const normalized = shapeBengaliText(text);
  if (!normalized) return [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(normalized), (s) => s.segment);
  }
  return Array.from(normalized);
}

/**
 * Sanitizes a filename for safe cross-platform direct download.
 */
export function sanitizePdfFilename(rawName: string): string {
  const withoutControls = Array.from(rawName.trim())
    .map((ch) => (ch.charCodeAt(0) <= 0x1f ? '_' : ch))
    .join('');
  const cleaned = withoutControls
    .replace(/[<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  const base = cleaned || 'Biddalok_CCA_Document';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/**
 * Registers the locally bundled Bengali OpenType font under both
 * 'NotoSerifBengali' and 'NotoSansBengali' for all font styles
 * ('normal', 'bold', 'italic', 'bolditalic') so jsPDF and autoTable
 * never fall back to Helvetica on bold headers or mixed text.
 */
export function registerBengaliFontInPdf(doc: jsPDF): void {
  if (!NotoSansBengaliBase64 || NotoSansBengaliBase64.length < 100) {
    throw new Error('বাংলা ফন্ট অ্যাসেট লোড করা যায়নি। অফলাইন পিডিএফ ফন্ট ফাইল অনুপস্থিত।');
  }

  doc.addFileToVFS('NotoBengaliLocal.ttf', NotoSansBengaliBase64);

  const styles: Array<'normal' | 'bold' | 'italic' | 'bolditalic'> = [
    'normal',
    'bold',
    'italic',
    'bolditalic',
  ];

  for (const style of styles) {
    doc.addFont('NotoBengaliLocal.ttf', 'NotoSerifBengali', style);
    doc.addFont('NotoBengaliLocal.ttf', 'NotoSansBengali', style);
  }

  doc.setFont('NotoSerifBengali', 'normal');
}

function triggerDirectBlobDownload(pdfBytes: Uint8Array, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.style.display = 'none';
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => {
      if (anchor.parentNode) {
        anchor.parentNode.removeChild(anchor);
      }
      URL.revokeObjectURL(url);
    }, 1500);
  } catch {
    // fallback
  }
}

/**
 * Finalizes and downloads the generated PDF.
 * If ccaDoc is provided and running in the browser, uses the shared
 * HTML DOM rendering engine (same as Testimonial, ID Card, HSP Stipend)
 * to guarantee 100% native OpenType / HarfBuzz Bengali shaping with Noto Serif Bengali.
 * Returns a thenable result so unit tests run synchronously and UI callers can await it.
 */
export function finalizeAndDownloadPdf(
  doc: jsPDF,
  rawFilename: string,
  options?: CcaPdfGenerationOptions,
  ccaDoc?: CcaDocument
): CcaPdfResultThenable {
  const filename = sanitizePdfFilename(rawFilename);
  const arrayBuffer = doc.output('arraybuffer');
  const pdfBytes = new Uint8Array(arrayBuffer);
  const pageCount = doc.getNumberOfPages();

  const syncResult: CcaPdfGenerationResult = {
    filename,
    pdfBytes,
    pageCount,
    doc,
    ccaDocument: ccaDoc,
  };

  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  let asyncPromise: Promise<CcaPdfGenerationResult>;
  if (isBrowser && ccaDoc && !options?.specOnly) {
    asyncPromise = renderCcaDocumentToPdf(ccaDoc, filename, options)
      .then((res) => {
        return {
          filename: res.filename,
          pdfBytes: res.pdfBytes,
          pageCount: res.pageCount,
          doc,
          ccaDocument: ccaDoc,
        };
      })
      .catch((err) => {
        console.warn('[CCAM PDF] DOM rendering fallback to jsPDF:', err);
        if (!options?.skipDownload) {
          triggerDirectBlobDownload(pdfBytes, filename);
        }
        return syncResult;
      });
  } else {
    if (!options?.skipDownload && isBrowser) {
      triggerDirectBlobDownload(pdfBytes, filename);
    }
    asyncPromise = Promise.resolve(syncResult);
  }

  const result: any = asyncPromise;
  result.filename = syncResult.filename;
  result.pdfBytes = syncResult.pdfBytes;
  result.pageCount = syncResult.pageCount;
  result.doc = syncResult.doc;
  result.ccaDocument = syncResult.ccaDocument;

  return result as CcaPdfResultThenable;
}

/**
 * Relationally resolves the Headmaster / Principal from staff[] or institution settings.
 * Never fabricates signatures if none is configured.
 */
export function resolveHeadmasterInfo(
  institution?: Partial<Institution> | null,
  staff: StaffMember[] = []
): {
  nameBn: string;
  designationBn: string;
  signatureDataUrl?: string;
} {
  const headTeacher = staff.find(
    (s) =>
      s.designationId === 'des_head_teacher' ||
      s.designation === 'Head Teacher' ||
      s.designationBn === 'প্রধান শিক্ষক' ||
      s.designation?.toLowerCase().includes('principal') ||
      s.designation?.toLowerCase().includes('headmaster')
  );

  const nameBn =
    headTeacher?.nameBn ||
    headTeacher?.name ||
    institution?.headmasterNameBn ||
    '';

  const designationBn = headTeacher?.designationBn || 'প্রধান শিক্ষক';
  const signatureDataUrl =
    headTeacher?.signaturePhoto || institution?.headmasterSignature || undefined;

  return {
    nameBn: shapeBengaliText(nameBn),
    designationBn: shapeBengaliText(designationBn),
    signatureDataUrl,
  };
}

/**
 * Draws the official institutional header with preserved logo aspect ratio,
 * prominent Bengali name, English name, EIIN, MPO, address, contact, dual divider,
 * and document metadata banner.
 */
function drawInstitutionalHeader(
  doc: jsPDF,
  institution: Partial<Institution> | null | undefined,
  reportTitleBn: string,
  subtitleBn: string,
  metaRightBn?: string,
  extraMetaBn?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  const instNameBn = shapeBengaliText(
    institution?.nameBn || institution?.name || 'বিদ্যালয়ের নাম নির্ধারিত নয়'
  );
  const instNameEn =
    institution?.name && institution.name !== institution.nameBn
      ? institution.name.trim()
      : '';
  const instAddress = shapeBengaliText(
    institution?.addressBn || institution?.address || ''
  );
  const eiin = institution?.eiin ? toBengaliNumber(institution.eiin) : '';
  const mpo = institution?.mpoCode ? toBengaliNumber(institution.mpoCode) : '';
  const codeParts: string[] = [];
  if (eiin) codeParts.push(`EIIN: ${eiin}`);
  if (mpo) codeParts.push(`MPO: ${mpo}`);
  if (institution?.mobile) codeParts.push(`মোবাইল: ${toBengaliNumber(institution.mobile)}`);
  if (institution?.email) codeParts.push(`ইমেইল: ${institution.email}`);

  let currentY = 13;

  // Preserved aspect-ratio Logo (within bounded 18mm x 18mm box)
  if (institution?.logo && institution.logo.startsWith('data:image/')) {
    try {
      const format = institution.logo.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(institution.logo, format, 14, 10, 18, 18);
    } catch {
      // Ignore invalid image data URLs gracefully
    }
  }

  // Bengali Name (prominent, bold, font size 15.5)
  doc.setFont('NotoSerifBengali', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(instNameBn, centerX, currentY, { align: 'center' });
  currentY += 5.5;

  // English Name (if configured, clean secondary text)
  if (instNameEn) {
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85); // slate-700
    doc.text(instNameEn, centerX, currentY, { align: 'center' });
    currentY += 4.5;
  }

  // Address
  if (instAddress) {
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105); // slate-600
    doc.text(instAddress, centerX, currentY, { align: 'center' });
    currentY += 4.5;
  }

  // EIIN | MPO | Phone | Email
  if (codeParts.length > 0) {
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(shapeBengaliText(codeParts.join('   |   ')), centerX, currentY, {
      align: 'center',
    });
    currentY += 4.5;
  }

  // Dual divider line (primary teal 0.6mm + secondary lighter line 0.2mm)
  currentY += 1;
  doc.setDrawColor(15, 118, 110); // emerald-700
  doc.setLineWidth(0.6);
  doc.line(14, currentY, pageWidth - 14, currentY);

  currentY += 0.8;
  doc.setDrawColor(20, 184, 166); // teal-500
  doc.setLineWidth(0.2);
  doc.line(14, currentY, pageWidth - 14, currentY);
  currentY += 4.5;

  // Document Title Banner Box
  doc.setFillColor(240, 253, 250); // teal-50
  doc.setDrawColor(204, 251, 241); // teal-100
  doc.roundedRect(14, currentY, pageWidth - 28, 8, 1.5, 1.5, 'FD');

  doc.setFont('NotoSerifBengali', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 118, 110);
  doc.text(shapeBengaliText(reportTitleBn), centerX, currentY + 5.5, { align: 'center' });
  currentY += 11.5;

  // Metadata row (Subtitle left, Meta right)
  if (subtitleBn || metaRightBn) {
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    if (subtitleBn) {
      doc.text(shapeBengaliText(subtitleBn), 14, currentY);
    }
    if (metaRightBn) {
      doc.text(shapeBengaliText(metaRightBn), pageWidth - 14, currentY, {
        align: 'right',
      });
    }
    currentY += 4.5;
  }

  if (extraMetaBn) {
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(shapeBengaliText(extraMetaBn), 14, currentY);
    currentY += 4.5;
  }

  return currentY + 1.5;
}

/**
 * Draws compact continuation header on pages 2+
 */
function drawContinuationHeader(
  doc: jsPDF,
  institution: Partial<Institution> | null | undefined,
  reportTitleBn: string,
  pageNumber: number
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const instName = shapeBengaliText(
    institution?.nameBn || institution?.name || 'বিদ্যালোক এডুকেশন সফটওয়্যার'
  );

  doc.setFont('NotoSerifBengali', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(instName, 14, 10);

  doc.setFont('NotoSerifBengali', 'normal');
  doc.text(shapeBengaliText(reportTitleBn), pageWidth / 2, 10, { align: 'center' });

  doc.setFontSize(8);
  doc.text(shapeBengaliText(`(চলমান - পৃষ্ঠা ${toBengaliNumber(pageNumber)})`), pageWidth - 14, 10, {
    align: 'right',
  });

  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.3);
  doc.line(14, 12.5, pageWidth - 14, 12.5);
}

/**
 * Draws signature blocks and page numbers at the bottom of the report.
 */
function drawSignaturesAndPageFooters(
  doc: jsPDF,
  leftSignatory: { nameBn?: string; designationBn: string },
  rightSignatory: {
    nameBn?: string;
    designationBn: string;
    signatureDataUrl?: string;
  },
  middleSignatory?: { nameBn?: string; designationBn: string }
): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Draw signature block on the final page
  doc.setPage(totalPages);
  const lastTableY = (doc as any).lastAutoTable?.finalY || pageHeight - 50;
  let sigY = lastTableY + 22;

  if (sigY > pageHeight - 24) {
    doc.addPage();
    sigY = 40;
  }

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.setFont('NotoSerifBengali', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);

  // Left Signatory
  const leftX = 35;
  doc.line(leftX - 20, sigY, leftX + 25, sigY);
  if (leftSignatory.nameBn) {
    doc.text(shapeBengaliText(leftSignatory.nameBn), leftX + 2.5, sigY + 4.5, {
      align: 'center',
    });
    doc.text(shapeBengaliText(leftSignatory.designationBn), leftX + 2.5, sigY + 9, {
      align: 'center',
    });
  } else {
    doc.text(shapeBengaliText(leftSignatory.designationBn), leftX + 2.5, sigY + 5, {
      align: 'center',
    });
  }

  // Optional Middle Signatory
  if (middleSignatory) {
    const midX = pageWidth / 2;
    doc.line(midX - 22, sigY, midX + 22, sigY);
    if (middleSignatory.nameBn) {
      doc.text(shapeBengaliText(middleSignatory.nameBn), midX, sigY + 4.5, {
        align: 'center',
      });
      doc.text(shapeBengaliText(middleSignatory.designationBn), midX, sigY + 9, {
        align: 'center',
      });
    } else {
      doc.text(shapeBengaliText(middleSignatory.designationBn), midX, sigY + 5, {
        align: 'center',
      });
    }
  }

  // Right Signatory (Headmaster)
  const rightX = pageWidth - 38;
  if (
    rightSignatory.signatureDataUrl &&
    rightSignatory.signatureDataUrl.startsWith('data:image/')
  ) {
    try {
      const fmt = rightSignatory.signatureDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(rightSignatory.signatureDataUrl, fmt, rightX - 15, sigY - 12, 30, 10);
    } catch {
      // Ignore corrupt signature image
    }
  }
  doc.line(rightX - 22, sigY, rightX + 22, sigY);
  if (rightSignatory.nameBn) {
    doc.text(shapeBengaliText(rightSignatory.nameBn), rightX, sigY + 4.5, {
      align: 'center',
    });
    doc.text(shapeBengaliText(rightSignatory.designationBn), rightX, sigY + 9, {
      align: 'center',
    });
  } else {
    doc.text(shapeBengaliText(rightSignatory.designationBn), rightX, sigY + 5, {
      align: 'center',
    });
  }

  // Page numbering across all pages
  const finalTotalPages = doc.getNumberOfPages();
  const printDateBn = toBengaliNumber(new Date().toISOString().slice(0, 10));
  for (let p = 1; p <= finalTotalPages; p++) {
    doc.setPage(p);
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      shapeBengaliText(`প্রস্তুতের তারিখ: ${printDateBn}`),
      14,
      pageHeight - 8
    );
    doc.text(
      shapeBengaliText(
        `পৃষ্ঠা ${toBengaliNumber(p)} / ${toBengaliNumber(finalTotalPages)}`
      ),
      pageWidth - 14,
      pageHeight - 8,
      { align: 'right' }
    );
  }
}

// ============================================================================
// 1. বার্ষিক সহ-পাঠক্রমিক কর্মপরিকল্পনা (Annual CCA Action Plan PDF)
// ============================================================================
export interface AnnualCcaPlanPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  events: CcaEventCalendar[];
  masterItems: CcaItemMaster[];
  competitionGroups: CcaCompetitionGroup[];
  eventItemsByEventId?: Record<string, CcaEventItemConfig[]>;
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateAnnualCcaPlanPdf(
  params: AnnualCcaPlanPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    events,
    masterItems,
    competitionGroups,
    eventItemsByEventId = {},
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const itemMap = new Map(masterItems.map((i) => [i.id, i]));
  const groupMap = new Map(competitionGroups.map((g) => [g.id, g]));

  const officialRootItems = masterItems.filter(
    (i) => i.sourceType === 'OFFICIAL' && !i.parentItemId
  );
  const sportsCount = officialRootItems.filter((i) => i.category === 'SPORTS').length;
  const ccCount = officialRootItems.filter((i) => i.category === 'CO_CURRICULAR').length;
  const culturalCount = officialRootItems.filter((i) => i.category === 'CULTURAL').length;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    'বার্ষিক সহ-পাঠক্রমিক ও ক্রীড়া কর্মপরিকল্পনা',
    `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  মোট নির্ধারিত ইভেন্ট: ${toBengaliNumber(events.length)}টি`,
    `মাউশি তালিকাভুক্ত কার্যক্রম: ক্রীড়া ${toBengaliNumber(sportsCount)}টি • সহশিক্ষা ${toBengaliNumber(ccCount)}টি • সাংস্কৃতিক ${toBengaliNumber(culturalCount)}টি`
  );

  const rows =
    events.length === 0
      ? [
          [
            toBengaliNumber(1),
            'এই শিক্ষাবর্ষে এখনো কোনো ইভেন্ট সূচিবদ্ধ করা হয়নি',
            '—',
            '—',
            '—',
            '—',
            '—',
            '—',
          ],
        ]
      : events.map((ev, idx) => {
          const convener = staffMap.get(ev.convenerTeacherId);
          const attachedConfigs = eventItemsByEventId[ev.id] || [];
          const attachedSummary =
            attachedConfigs.length > 0
              ? attachedConfigs
                  .map((cfg) => {
                    const item = itemMap.get(cfg.itemId);
                    const grp = groupMap.get(cfg.competitionGroupId);
                    return `${item?.nameBn || cfg.itemId}${grp ? ` (${grp.nameBn})` : ''}`;
                  })
                  .join(', ')
              : 'সকল প্রযোজ্য কার্যক্রম';

          return [
            toBengaliNumber(idx + 1),
            shapeBengaliText(ev.titleBn),
            shapeBengaliText(EVENT_TYPE_LABELS_BN[ev.eventType] || ev.eventType),
            shapeBengaliText(
              `${toBengaliNumber(ev.startDate)} হতে ${toBengaliNumber(ev.endDate)}`
            ),
            shapeBengaliText(ev.venue || 'বিদ্যালয় প্রাঙ্গণ'),
            shapeBengaliText(convener?.nameBn || convener?.name || 'নির্ধারিত নয়'),
            shapeBengaliText(attachedSummary),
            shapeBengaliText(
              LIFECYCLE_LABELS_BN[ev.lifecycleState] || ev.lifecycleState
            ),
          ];
        });

  autoTable(doc, {
    startY,
    head: [
      [
        'ক্রমিক',
        'ইভেন্ট / কর্মসূচির নাম',
        'ধরন',
        'তারিখ ও সময়কাল',
        'ভেন্যু / স্থান',
        'আহ্বায়ক শিক্ষক',
        'অন্তর্ভুক্ত কার্যক্রম ও বিভাগ',
        'অবস্থা',
      ],
    ],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 9,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      1: { cellWidth: 46 },
      2: { cellWidth: 34 },
      3: { halign: 'center', cellWidth: 34 },
      4: { cellWidth: 30 },
      5: { cellWidth: 34 },
      6: { cellWidth: 55 },
      7: { halign: 'center', cellWidth: 22 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'আহ্বায়ক, সহ-পাঠক্রমিক কমিটি' },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',
    institution,
    header: {
      titleBn: 'বার্ষিক সহ-পাঠক্রমিক ও ক্রীড়া কর্মপরিকল্পনা',
      subtitleBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  মোট নির্ধারিত ইভেন্ট: ${toBengaliNumber(events.length)}টি`,
      extraMetaBn: `মাউশি তালিকাভুক্ত কার্যক্রম: ক্রীড়া ${toBengaliNumber(sportsCount)}টি • সহশিক্ষা ${toBengaliNumber(ccCount)}টি • সাংস্কৃতিক ${toBengaliNumber(culturalCount)}টি`,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 14, align: 'center' },
          { header: 'ইভেন্ট / কর্মসূচির নাম', bold: true },
          { header: 'ধরন', widthMm: 34 },
          { header: 'তারিখ ও সময়কাল', widthMm: 34, align: 'center' },
          { header: 'ভেন্যু / স্থান', widthMm: 30 },
          { header: 'আহ্বায়ক শিক্ষক', widthMm: 34 },
          { header: 'অন্তর্ভুক্ত কার্যক্রম ও বিভাগ', widthMm: 55 },
          { header: 'অবস্থা', widthMm: 22, align: 'center' },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: { designationBn: 'আহ্বায়ক, সহ-পাঠক্রমিক কমিটি' },
      right: headmaster,
    },
  };

  const instShort = institution?.eiin || 'Institute';
  return finalizeAndDownloadPdf(
    doc,
    `CCA_Annual_Plan_${instShort}_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 2. ক্লাব ও স্কাউট সদস্য রেজিস্টার (Club & Scout Member Register PDF)
// ============================================================================
export interface ClubMemberRegisterPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  club: CcaClub;
  members: HydratedCcaClubMember[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateClubMemberRegisterPdf(
  params: ClubMemberRegisterPdfParams
): CcaPdfGenerationResult {
  const { institution, sessionName, club, members, staff, options } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const moderator = staffMap.get(club.moderatorTeacherId);
  const assistant = club.assistantTeacherId
    ? staffMap.get(club.assistantTeacherId)
    : undefined;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `ক্লাব ও স্কাউট সদস্য রেজিস্টার — ${club.nameBn}`,
    `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  মডারেটর: ${moderator?.nameBn || moderator?.name || 'নির্ধারিত নয়'}${assistant ? `  |  সহযোগী: ${assistant.nameBn || assistant.name}` : ''}`,
    `মোট সদস্য: ${toBengaliNumber(members.length)} জন`
  );

  const STATUS_BN: Record<string, string> = {
    active: 'সক্রিয়',
    inactive: 'নিষ্ক্রিয়',
    alumni: 'প্রাক্তন',
  };

  const rows =
    members.length === 0
      ? [
          [
            toBengaliNumber(1),
            '—',
            'এই শিক্ষাবর্ষে কোনো সদস্য নিবন্ধিত নেই',
            '—',
            '—',
            '—',
            '—',
            '—',
          ],
        ]
      : members.map((m, idx) => [
          toBengaliNumber(idx + 1),
          shapeBengaliText(m.memberRegNo),
          shapeBengaliText(m.studentNameBn || m.studentName),
          shapeBengaliText(m.historicalClassNameBn),
          shapeBengaliText(m.historicalSectionNameBn || '—'),
          toBengaliNumber(m.historicalRoll),
          shapeBengaliText(
            m.designationBn ||
              CLUB_DESIGNATION_BN[m.designation] ||
              m.designation
          ),
          shapeBengaliText(
            `${toBengaliNumber(m.joinDate)} (${STATUS_BN[m.status] || m.status})`
          ),
        ]);

  autoTable(doc, {
    startY,
    head: [
      [
        'ক্রমিক',
        'সদস্য নিবন্ধন নং',
        'শিক্ষার্থীর নাম',
        'শ্রেণি',
        'শাখা',
        'রোল',
        'পদবি / দায়িত্ব',
        'যোগদান ও অবস্থা',
      ],
    ],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 9,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { cellWidth: 28 },
      2: { cellWidth: 42 },
      3: { halign: 'center', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'center', cellWidth: 14 },
      6: { cellWidth: 26 },
      7: { halign: 'center', cellWidth: 22 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    {
      nameBn: moderator?.nameBn || moderator?.name,
      designationBn: 'মডারেটর শিক্ষক',
    },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    header: {
      titleBn: `ক্লাব ও স্কাউট সদস্য রেজিস্টার — ${club.nameBn}`,
      subtitleBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  ক্লাব কোড: ${club.code || ''}  |  ধরন: ${club.clubType === 'SCOUTS' || club.category === 'SCOUTS' ? 'স্কাউট ও গাইড' : 'সহ-পাঠক্রমিক ক্লাব'}`,
      metaRightBn: `মোট সদস্য: ${toBengaliNumber(members.length)} জন`,
      extraMetaBn: (club.motto || club.descriptionBn) ? `মূলমন্ত্র: "${club.motto || club.descriptionBn}"` : undefined,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'সদস্য নিবন্ধন নং', widthMm: 28 },
          { header: 'শিক্ষার্থীর নাম', bold: true },
          { header: 'শ্রেণি', widthMm: 22, align: 'center' },
          { header: 'শাখা', widthMm: 16, align: 'center' },
          { header: 'রোল', widthMm: 14, align: 'center' },
          { header: 'পদবি / দায়িত্ব', widthMm: 26 },
          { header: 'যোগদান ও অবস্থা', widthMm: 22, align: 'center' },
        ],
        rows,
        fontSizePt: 9,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: {
        nameBn: moderator?.nameBn || moderator?.name,
        designationBn: 'মডারেটর শিক্ষক',
      },
      right: headmaster,
    },
  };

  const clubCode = club.code || club.id;
  return finalizeAndDownloadPdf(
    doc,
    `CCA_Club_Register_${clubCode}_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 3. ইভেন্টভিত্তিক অংশগ্রহণকারী ও কল শিট (Event Participant & Call Sheet PDF)
// ============================================================================
export interface EventParticipantCallSheetPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateEventParticipantCallSheetPdf(
  params: EventParticipantCallSheetPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    participants,
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const evTitle = event?.titleBn || 'বার্ষিক সহ-পাঠক্রমিক প্রতিযোগিতা';
  const itmTitle = item?.nameBn || 'সাধারণ কার্যক্রম';

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `ইভেন্টভিত্তিক অংশগ্রহণকারী ও কল শিট — ${evTitle}`,
    `কার্যক্রম: ${itmTitle} (${item?.isTeamEvent ? 'দলীয়' : 'একক'})  |  বিভাগ: ${group?.nameBn || 'সকল বিভাগ'}`,
    `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  প্রতিযোগী: ${toBengaliNumber(participants.length)} জন/দল`
  );

  const ATTENDANCE_BN: Record<string, string> = {
    REGISTERED: 'নিবন্ধিত',
    PRESENT: 'উপস্থিত',
    ABSENT: 'অনুপস্থিত',
    DISQUALIFIED: 'বাতিল (DQ)',
    WITHDRAWN: 'প্রত্যাহার',
  };

  const rows =
    participants.length === 0
      ? [
          [
            toBengaliNumber(1),
            '—',
            'কোনো প্রতিযোগী নিবন্ধিত নেই',
            '—',
            '—',
            '—',
            '',
          ],
        ]
      : participants.map((p, idx) => {
          const displayName = p.team
            ? `${p.team.teamNameBn} (দলনেতা: ${p.studentNameBn}; সদস্য: ${(p.teamMemberNamesBn || []).join(', ')})`
            : p.studentNameBn;
          const classSec = `${p.historicalClassNameBn}${p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''}`;
          return [
            toBengaliNumber(idx + 1),
            shapeBengaliText(`#${toBengaliNumber(p.chestNo)}`),
            shapeBengaliText(displayName),
            shapeBengaliText(classSec),
            toBengaliNumber(p.historicalRoll),
            shapeBengaliText(ATTENDANCE_BN[p.attendance] || p.attendance),
            '', // Blank reporting/signature column for field marshal call sheet
          ];
        });

  autoTable(doc, {
    startY,
    head: [
      [
        'ক্রমিক',
        'চেস্ট নম্বর',
        'প্রতিযোগী / দলের নাম ও সদস্যবৃন্দ',
        'শ্রেণি ও শাখা',
        'রোল',
        'বর্তমান অবস্থা',
        'মাঠ/মঞ্চ রিপোর্ট স্বাক্ষর',
      ],
    ],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 9,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      2: { cellWidth: 58 },
      3: { halign: 'center', cellWidth: 26 },
      4: { halign: 'center', cellWidth: 14 },
      5: { halign: 'center', cellWidth: 22 },
      6: { cellWidth: 28 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    {
      nameBn: convener?.nameBn || convener?.name,
      designationBn: 'ইভেন্ট আহ্বায়ক / মার্শাল',
    },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    header: {
      titleBn: `ইভেন্টভিত্তিক অংশগ্রহণকারী ও কল শিট — ${evTitle}`,
      subtitleBn: `কার্যক্রম: ${itmTitle} (${item?.isTeamEvent ? 'দলীয়' : 'একক'})  |  বিভাগ: ${group?.nameBn || 'সকল বিভাগ'}`,
      metaRightBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  প্রতিযোগী: ${toBengaliNumber(participants.length)} জন/দল`,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'চেস্ট নম্বর', widthMm: 22, align: 'center', bold: true },
          { header: 'প্রতিযোগী / দলের নাম ও সদস্যবৃন্দ', bold: true },
          { header: 'শ্রেণি ও শাখা', widthMm: 26, align: 'center' },
          { header: 'রোল', widthMm: 14, align: 'center' },
          { header: 'বর্তমান অবস্থা', widthMm: 22, align: 'center' },
          { header: 'মাঠ/মঞ্চ রিপোর্ট স্বাক্ষর', widthMm: 28 },
        ],
        rows,
        fontSizePt: 9,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'ইভেন্ট আহ্বায়ক / মার্শাল',
      },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Call_Sheet_${event?.id || 'event'}_${item?.id || 'item'}_${group?.code || 'ALL'}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 4. বিচারকদের মূল্যায়ন ফরম (Judges' Evaluation Sheet PDF with Blank Columns)
// ============================================================================
export interface JudgeEvaluationSheetPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  scoringMethod: CcaScoringMethod;
  maxScore?: number;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateJudgeEvaluationSheetPdf(
  params: JudgeEvaluationSheetPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    scoringMethod,
    maxScore = 100,
    participants,
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const evTitle = event?.titleBn || 'বার্ষিক সহ-পাঠক্রমিক প্রতিযোগিতা';
  const itmTitle = item?.nameBn || 'সাধারণ কার্যক্রম';

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `বিচারকদের মূল্যায়ন ফরম — ${evTitle}`,
    `কার্যক্রম: ${itmTitle}  |  বিভাগ: ${group?.nameBn || 'সকল বিভাগ'}  |  মূল্যায়ন পদ্ধতি: ${SCORING_METHOD_LABELS_BN[scoringMethod] || scoringMethod}`,
    `পূর্ণমান: ${toBengaliNumber(maxScore)}  |  শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}`
  );

  // Dynamically populate participant info while keeping blank evaluation writing columns for judges
  const activeParticipants = participants.filter(
    (p) => p.attendance !== 'ABSENT' && p.attendance !== 'WITHDRAWN'
  );

  const rows =
    activeParticipants.length === 0
      ? [
          [
            toBengaliNumber(1),
            '—',
            'কোনো প্রতিযোগী তালিকাভুক্ত নেই',
            '—',
            '',
            '',
            '',
            '',
            '',
          ],
        ]
      : activeParticipants.map((p, idx) => {
          const participantLabel = p.team
            ? `${p.team.teamNameBn} (${p.studentNameBn})`
            : p.studentNameBn;
          const classInfo = `${p.historicalClassNameBn}, রোল: ${toBengaliNumber(p.historicalRoll)}`;

          return [
            toBengaliNumber(idx + 1),
            shapeBengaliText(`#${toBengaliNumber(p.chestNo)}`),
            shapeBengaliText(participantLabel),
            shapeBengaliText(classInfo),
            '', // Blank column 1: উপস্থাপনা / কৌশল (৪০)
            '', // Blank column 2: শুদ্ধতা / নিয়মানুবর্তিতা (৩০)
            '', // Blank column 3: সার্বিক মান / পারফরম্যান্স (৩০)
            '', // Blank column 4: মোট প্রাপ্ত নম্বর (১০০)
            '', // Blank column 5: বিচারকের মন্তব্য ও অনুস্বাক্ষর
          ];
        });

  autoTable(doc, {
    startY,
    head: [
      [
        'ক্রমিক',
        'চেস্ট নম্বর',
        'প্রতিযোগী / দলের নাম',
        'শ্রেণি ও রোল',
        'উপস্থাপনা / কৌশল\n(ফাঁকা ঘর)',
        'শুদ্ধতা / নিয়ম\n(ফাঁকা ঘর)',
        'সার্বিক মান\n(ফাঁকা ঘর)',
        'মোট প্রাপ্ত নম্বর\n(অঙ্কে)',
        'বিচারকের মন্তব্য ও অনুস্বাক্ষর',
      ],
    ],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 9,
      cellPadding: 3.2,
      minCellHeight: 10,
      textColor: [30, 41, 59],
      lineColor: [148, 163, 184],
      lineWidth: 0.25,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      halign: 'center',
      valign: 'middle',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 14 },
      1: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
      2: { cellWidth: 48 },
      3: { halign: 'center', cellWidth: 30 },
      4: { halign: 'center', cellWidth: 30 },
      5: { halign: 'center', cellWidth: 30 },
      6: { halign: 'center', cellWidth: 30 },
      7: { halign: 'center', cellWidth: 28 },
      8: { cellWidth: 37 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'বিচারক প্যানেল স্বাক্ষর' },
    headmaster,
    {
      nameBn: convener?.nameBn || convener?.name,
      designationBn: 'ইভেন্ট আহ্বায়ক',
    }
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',
    institution,
    header: {
      titleBn: `বিচারকদের মূল্যায়ন ফরম — ${evTitle}`,
      subtitleBn: `কার্যক্রম: ${itmTitle} (${item?.isTeamEvent ? 'দলীয়' : 'একক'})  |  বিভাগ: ${group?.nameBn || 'সকল বিভাগ'}`,
      metaRightBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  পূর্ণমান: ${toBengaliNumber(maxScore)}`,
      extraMetaBn: `মূল্যায়ন পদ্ধতি: ${SCORING_METHOD_LABELS_BN[scoringMethod] || scoringMethod}`,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 14, align: 'center' },
          { header: 'চেস্ট নম্বর', widthMm: 22, align: 'center', bold: true },
          { header: 'প্রতিযোগী / দলের নাম', bold: true },
          { header: 'শ্রেণি ও রোল', widthMm: 30, align: 'center' },
          { header: 'উপস্থাপনা / কৌশল', widthMm: 30, align: 'center' },
          { header: 'শুদ্ধতা / নিয়ম', widthMm: 30, align: 'center' },
          { header: 'সার্বিক মান', widthMm: 30, align: 'center' },
          { header: 'মোট প্রাপ্ত নম্বর', widthMm: 28, align: 'center' },
          { header: 'বিচারকের স্বাক্ষর', widthMm: 37 },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#1e3a8a',
      },
    ],
    signatures: {
      left: { designationBn: 'বিচারক প্যানেল স্বাক্ষর' },
      middle: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'ইভেন্ট আহ্বায়ক',
      },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Judge_Evaluation_Sheet_${event?.id || 'event'}_${item?.id || 'item'}_${group?.code || 'ALL'}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 5. চূড়ান্ত ফলাফল ও পুরস্কার বিতরণী রেজিস্টার (Final Result & Prize Register PDF)
//    Strictly shows ONLY finalized (APPROVED / PUBLISHED) results!
// ============================================================================
export interface FinalResultPrizeRegisterPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateFinalResultPrizeRegisterPdf(
  params: FinalResultPrizeRegisterPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    participants,
    staff,
    options,
  } = params;

  // Strictly filter only properly finalized results (APPROVED or PUBLISHED)
  const finalizedParticipants = participants
    .filter(
      (p) => p.resultStatus === 'APPROVED' || p.resultStatus === 'PUBLISHED'
    )
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

  if (finalizedParticipants.length === 0) {
    throw new Error(
      'চূড়ান্ত ফলাফল ও পুরস্কার রেজিস্টার ডাউনলোডের পূর্বে ফলাফল যাচাই ও চূড়ান্ত অনুমোদন (Approve & Publish) সম্পন্ন করুন।'
    );
  }

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const evTitle = event?.titleBn || 'বার্ষিক সহ-পাঠক্রমিক প্রতিযোগিতা';
  const itmTitle = item?.nameBn || 'সাধারণ কার্যক্রম';

  const PRIZE_STATUS_BN: Record<string, string> = {
    NONE: 'প্রযোজ্য নয়',
    ELIGIBLE: 'পুরস্কারের জন্য মনোনীত',
    AWARDED: 'পুরস্কার বরাদ্দকৃত',
    DISTRIBUTED: 'পুরস্কার প্রদান সম্পন্ন',
  };

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    `চূড়ান্ত ফলাফল ও পুরস্কার বিতরণী রেজিস্টার — ${evTitle}`,
    `কার্যক্রম: ${itmTitle}  |  বিভাগ: ${group?.nameBn || 'সকল বিভাগ'}  |  ফলাফল অবস্থা: চূড়ান্ত অনুমোদিত ও প্রকাশিত`,
    `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}`
  );

  const rows = finalizedParticipants.map((p, idx) => {
    const rankLabel = p.rank
      ? `${toBengaliNumber(p.rank)}ম স্থান${p.isTie ? ' (যৌথ)' : ''}`
      : 'অংশগ্রহণকারী';
    const displayName = p.team
      ? `${p.team.teamNameBn} (সদস্য: ${(p.teamMemberNamesBn || []).join(', ')})`
      : p.studentNameBn;
    const scoreDisplay =
      p.finalScore !== null && p.finalScore !== undefined
        ? toBengaliNumber(p.finalScore)
        : p.performanceMetric
        ? shapeBengaliText(p.performanceMetric)
        : '—';

    return [
      toBengaliNumber(idx + 1),
      shapeBengaliText(rankLabel),
      shapeBengaliText(`#${toBengaliNumber(p.chestNo)}`),
      shapeBengaliText(displayName),
      shapeBengaliText(
        `${p.historicalClassNameBn}${p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''}, রোল: ${toBengaliNumber(p.historicalRoll)}`
      ),
      shapeBengaliText(scoreDisplay),
      shapeBengaliText(p.certificateSerialNo || '—'),
      shapeBengaliText(PRIZE_STATUS_BN[p.prizeStatus || 'NONE'] || '—'),
      '', // Blank recipient signature column for physical prize register
    ];
  });

  autoTable(doc, {
    startY,
    head: [
      [
        'ক্রমিক',
        'অর্জিত স্থান',
        'চেস্ট নম্বর',
        'বিজয়ী / অংশগ্রহণকারী ও দল',
        'ঐতিহাসিক শ্রেণি ও রোল',
        'প্রাপ্ত নম্বর / মান',
        'সনদপত্র নং',
        'পুরস্কারের অবস্থা',
        'পুরস্কার গ্রহণকারীর স্বাক্ষর',
      ],
    ],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 9,
      cellPadding: 2.5,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [6, 95, 70],
      textColor: [255, 255, 255],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
      2: { halign: 'center', cellWidth: 20 },
      3: { cellWidth: 55 },
      4: { halign: 'center', cellWidth: 34 },
      5: { halign: 'center', cellWidth: 24 },
      6: { halign: 'center', cellWidth: 34 },
      7: { halign: 'center', cellWidth: 32 },
      8: { cellWidth: 34 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    {
      nameBn: convener?.nameBn || convener?.name,
      designationBn: 'আহ্বায়ক, ফলাফল ও পুরস্কার কমিটি',
    },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',
    institution,
    header: {
      titleBn: `চূড়ান্ত ফলাফল ও পুরস্কার বিতরণী রেজিস্টার — ${evTitle}`,
      subtitleBn: `কার্যক্রম: ${itmTitle} (${item?.isTeamEvent ? 'দলীয়' : 'একক'})  |  বিভাগ: ${group?.nameBn || 'সকল বিভাগ'}`,
      metaRightBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  তারিখ: ${toBengaliNumber(event?.endDate || event?.startDate || new Date().toISOString().slice(0, 10))}`,
      extraMetaBn: `মোট অংশগ্রহণকারী: ${toBengaliNumber(participants.length)} জন/দল  |  অনুমোদিত ফলাফল রেকর্ড`,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'অর্জিত স্থান', widthMm: 24, align: 'center', bold: true },
          { header: 'চেস্ট নম্বর', widthMm: 20, align: 'center' },
          { header: 'বিজয়ী / অংশগ্রহণকারী ও দল', bold: true },
          { header: 'ঐতিহাসিক শ্রেণি ও রোল', widthMm: 34, align: 'center' },
          { header: 'প্রাপ্ত নম্বর / মান', widthMm: 24, align: 'center' },
          { header: 'সনদপত্র নং', widthMm: 34, align: 'center' },
          { header: 'পুরস্কারের অবস্থা', widthMm: 32, align: 'center' },
          { header: 'পুরস্কার গ্রহণকারীর স্বাক্ষর', widthMm: 34 },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#065f46',
      },
    ],
    signatures: {
      left: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'আহ্বায়ক, ফলাফল ও পুরস্কার কমিটি',
      },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Final_Result_Prize_Register_${event?.id || 'event'}_${item?.id || 'item'}_${group?.code || 'ALL'}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 6. প্রাত্যহিক সমাবেশ লগ বুক (Daily Assembly Log Book PDF)
// ============================================================================
export interface DailyAssemblyLogBookPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  logs: HydratedDailyAssemblyLog[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateDailyAssemblyLogBookPdf(
  params: DailyAssemblyLogBookPdfParams
): CcaPdfGenerationResult {
  const { institution, sessionName, logs, staff, options } = params;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const verifiedCount = logs.filter((l) => l.headmasterVerified).length;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    'প্রাত্যহিক সমাবেশ লগ বুক ও প্রত্যয়ন রেজিস্টার',
    `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  মোট সমাবেশ দিবস: ${toBengaliNumber(logs.length)} দিন`,
    `প্রধান শিক্ষক প্রত্যয়নকৃত: ${toBengaliNumber(verifiedCount)} দিন`
  );

  const rows =
    logs.length === 0
      ? [
          [
            toBengaliNumber(1),
            '—',
            'কোনো প্রাত্যহিক সমাবেশ রেকর্ড সংরক্ষিত নেই',
            '—',
            '—',
            '—',
            '—',
            '—',
            '—',
          ],
        ]
      : logs.map((log, idx) => [
          toBengaliNumber(idx + 1),
          toBengaliNumber(log.date),
          shapeBengaliText(log.conductorTeacherNameBn || '—'),
          shapeBengaliText(log.ptInstructorTeacherNameBn || '—'),
          shapeBengaliText(log.scriptureReaderStudentNameBn || '—'),
          shapeBengaliText(log.oathReaderStudentNameBn || '—'),
          shapeBengaliText(`${toBengaliNumber(log.totalPresentStudents)} জন`),
          shapeBengaliText(log.specialAnnouncement || 'সাধারণ নীতিবাক্য ও নির্দেশনা'),
          shapeBengaliText(
            log.headmasterVerified ? 'প্রত্যয়নকৃত' : 'অপেক্ষমাণ'
          ),
        ]);

  autoTable(doc, {
    startY,
    head: [
      [
        'ক্রমিক',
        'তারিখ',
        'পরিচালনাকারী শিক্ষক',
        'পিটি শিক্ষক',
        'ধর্মগ্রন্থ পাঠকারী',
        'শপথ বাক্য পাঠকারী',
        'উপস্থিত শিক্ষার্থী',
        'বিশেষ ঘোষণা / নীতিবাক্য',
        'প্রধান শিক্ষক প্রত্যয়ন',
      ],
    ],
    body: rows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 8.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'center', cellWidth: 22 },
      2: { cellWidth: 32 },
      3: { cellWidth: 30 },
      4: { cellWidth: 36 },
      5: { cellWidth: 36 },
      6: { halign: 'center', cellWidth: 22 },
      7: { cellWidth: 52 },
      8: { halign: 'center', cellWidth: 27 },
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'শারীরিক শিক্ষা / সমাবেশ শিক্ষক' },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'landscape',
    institution,
    header: {
      titleBn: 'প্রাত্যহিক সমাবেশ ও পিটি রেজিস্টার (লগ বই)',
      subtitleBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  মোট নথিভুক্ত সমাবেশ: ${toBengaliNumber(logs.length)}টি`,
      metaRightBn: `যাচাইকৃত সমাবেশ: ${toBengaliNumber(verifiedCount)}টি`,
      extraMetaBn: 'দৈনিক জাতীয় সঙ্গীত, শপথ, ধর্মগ্রন্থ পাঠ ও শারীরিক কসরতের প্রাতিষ্ঠানিক রেকর্ড',
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'তারিখ', widthMm: 22, align: 'center' },
          { header: 'সমাবেশ পরিচালক', widthMm: 32 },
          { header: 'পিটি শিক্ষক', widthMm: 30 },
          { header: 'পবিত্র গ্রন্থ পাঠকারী', widthMm: 36 },
          { header: 'শপথ পাঠকারী', widthMm: 36 },
          { header: 'উপস্থিতি', widthMm: 22, align: 'center' },
          { header: 'বিশেষ নির্দেশনা / ঘোষণা', widthMm: 52 },
          { header: 'প্রধান শিক্ষক প্রত্যয়ন', widthMm: 27, align: 'center' },
        ],
        rows,
        fontSizePt: 8.5,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: { designationBn: 'শারীরিক শিক্ষা / সমাবেশ শিক্ষক' },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Daily_Assembly_LogBook_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 7A. শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল (Student Co-Curricular Profile PDF)
// ============================================================================
export interface StudentCcaProfilePdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  student: Student;
  historicalClassNameBn: string;
  historicalSectionNameBn?: string;
  historicalRoll: string;
  clubMemberships: Array<{
    clubNameBn: string;
    memberRegNo: string;
    designationBn: string;
    joinDate: string;
    status: string;
  }>;
  participations: Array<{
    eventTitleBn: string;
    eventDate: string;
    itemNameBn: string;
    category: CcaActivityCategory;
    groupNameBn: string;
    chestNo: string;
    attendance: string;
    finalScore?: number | null;
    performanceMetric?: string;
    rank?: number | null;
    resultStatus: string;
    certificateNo?: string;
  }>;
  assemblyRoles?: Array<{
    date: string;
    roleBn: string;
  }>;
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateStudentCcaProfilePdf(
  params: StudentCcaProfilePdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    student,
    historicalClassNameBn,
    historicalSectionNameBn,
    historicalRoll,
    clubMemberships,
    participations,
    assemblyRoles = [],
    staff,
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const studentName = student.nameBn || student.name;
  const startY = drawInstitutionalHeader(
    doc,
    institution,
    'শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল ও অর্জন বিবরণী',
    `শিক্ষার্থী: ${studentName}  |  শ্রেণি: ${historicalClassNameBn}${historicalSectionNameBn ? ` (${historicalSectionNameBn})` : ''}  |  রোল: ${toBengaliNumber(historicalRoll)}`,
    `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  আইডি: ${student.studentId || student.id}`
  );

  // Section 1: Club & Scout Memberships
  doc.setFont('NotoSerifBengali', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    shapeBengaliText('১. ক্লাব, স্কাউট ও গার্ল গাইডস সদস্যপদ বিবরণী'),
    14,
    startY + 3
  );

  const clubRows =
    clubMemberships.length === 0
      ? [['—', 'কোনো ক্লাব বা স্কাউট ইউনিটে নিবন্ধিত নয়', '—', '—', '—']]
      : clubMemberships.map((cm) => [
          shapeBengaliText(cm.memberRegNo),
          shapeBengaliText(cm.clubNameBn),
          shapeBengaliText(cm.designationBn),
          toBengaliNumber(cm.joinDate),
          shapeBengaliText(cm.status === 'active' ? 'সক্রিয়' : cm.status),
        ]);

  autoTable(doc, {
    startY: startY + 6,
    head: [['নিবন্ধন নং', 'ক্লাব / ইউনিটের নাম', 'পদবি / দায়িত্ব', 'যোগদানের তারিখ', 'অবস্থা']],
    body: clubRows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 9,
      cellPadding: 2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
    },
  });

  // Section 2: Competition Participations & Verified Achievements
  const afterClubsY = ((doc as any).lastAutoTable?.finalY || startY + 30) + 8;
  doc.setFont('NotoSerifBengali', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    shapeBengaliText('২. ক্রীড়া, সাংস্কৃতিক ও সহ-পাঠক্রমিক প্রতিযোগিতায় অংশগ্রহণ ও অর্জন'),
    14,
    afterClubsY
  );

  const partRows =
    participations.length === 0
      ? [['—', 'কোনো ইভেন্টে অংশগ্রহণ রেকর্ড নেই', '—', '—', '—', '—']]
      : participations.map((p) => {
          const isFinalized =
            p.resultStatus === 'VERIFIED' ||
            p.resultStatus === 'APPROVED' ||
            p.resultStatus === 'PUBLISHED';
          const rankStr =
            isFinalized && p.rank
              ? `${toBengaliNumber(p.rank)}ম স্থান`
              : p.attendance === 'PRESENT'
              ? 'সক্রিয় অংশগ্রহণ'
              : 'নিবন্ধিত';
          const scoreStr =
            p.finalScore !== null && p.finalScore !== undefined
              ? toBengaliNumber(p.finalScore)
              : p.performanceMetric || '—';

          return [
            shapeBengaliText(`#${toBengaliNumber(p.chestNo)}`),
            shapeBengaliText(`${p.eventTitleBn} (${toBengaliNumber(p.eventDate)})`),
            shapeBengaliText(
              `${p.itemNameBn} — ${CATEGORY_LABELS_BN[p.category] || p.category}`
            ),
            shapeBengaliText(p.groupNameBn),
            shapeBengaliText(scoreStr),
            shapeBengaliText(
              `${rankStr}${p.certificateNo ? ` [${p.certificateNo}]` : ''}`
            ),
          ];
        });

  autoTable(doc, {
    startY: afterClubsY + 3,
    head: [
      [
        'চেস্ট নং',
        'ইভেন্ট ও তারিখ',
        'কার্যক্রম ও ক্যাটাগরি',
        'বিভাগ',
        'প্রাপ্ত নম্বর/মান',
        'অর্জিত স্থান ও সনদ নং',
      ],
    ],
    body: partRows,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 8.5,
      cellPadding: 2,
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
    },
  });

  // Section 3: Daily Assembly Leadership Roles (if any)
  if (assemblyRoles.length > 0) {
    const afterPartY = ((doc as any).lastAutoTable?.finalY || afterClubsY + 30) + 8;
    doc.setFont('NotoSerifBengali', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 118, 110);
    doc.text(
      shapeBengaliText('৩. প্রাত্যহিক সমাবেশে নেতৃত্ব ও দায়িত্ব পালন'),
      14,
      afterPartY
    );

    autoTable(doc, {
      startY: afterPartY + 3,
      head: [['ক্রমিক', 'সমাবেশের তারিখ', 'পালিত দায়িত্ব']],
      body: assemblyRoles.map((ar, i) => [
        toBengaliNumber(i + 1),
        toBengaliNumber(ar.date),
        shapeBengaliText(ar.roleBn),
      ]),
      theme: 'grid',
      styles: {
        font: 'NotoSerifBengali',
        fontStyle: 'normal',
        fontSize: 8.5,
        cellPadding: 2,
      },
      headStyles: {
        font: 'NotoSerifBengali',
        fontStyle: 'bold',
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
      },
    });
  }

  const headmaster = resolveHeadmasterInfo(institution, staff);
  drawSignaturesAndPageFooters(
    doc,
    { designationBn: 'সহ-পাঠক্রমিক সমন্বয়কারী শিক্ষক' },
    headmaster
  );

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    header: {
      titleBn: 'শিক্ষার্থীর সহ-পাঠক্রমিক প্রোফাইল ও অর্জন বিবরণী',
      subtitleBn: `শিক্ষার্থী: ${studentName}  |  শ্রেণি: ${historicalClassNameBn}${historicalSectionNameBn ? ` (${historicalSectionNameBn})` : ''}  |  রোল: ${toBengaliNumber(historicalRoll)}`,
      metaRightBn: `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}  |  আইডি: ${student.studentId || student.id}`,
    },
    blocks: [
      { kind: 'heading', text: '১. ক্লাব, স্কাউট ও গার্ল গাইডস সদস্যপদ বিবরণী' },
      {
        kind: 'table',
        columns: [
          { header: 'নিবন্ধন নং', widthMm: 24, align: 'center' },
          { header: 'ক্লাব / ইউনিটের নাম', bold: true },
          { header: 'পদবি / দায়িত্ব', widthMm: 35 },
          { header: 'যোগদানের তারিখ', widthMm: 28, align: 'center' },
          { header: 'অবস্থা', widthMm: 20, align: 'center' },
        ],
        rows: clubRows,
        fontSizePt: 9,
        headFill: '#0f766e',
      },
      { kind: 'heading', text: '২. ক্রীড়া, সাংস্কৃতিক ও সহ-পাঠক্রমিক প্রতিযোগিতায় অংশগ্রহণ ও অর্জন' },
      {
        kind: 'table',
        columns: [
          { header: 'চেস্ট নং', widthMm: 18, align: 'center' },
          { header: 'ইভেন্ট ও তারিখ', bold: true },
          { header: 'কার্যক্রম ও ধরন', widthMm: 45 },
          { header: 'বিভাগ', widthMm: 20, align: 'center' },
          { header: 'প্রাপ্ত নম্বর', widthMm: 22, align: 'center' },
          { header: 'স্থান ও সনদ নং', widthMm: 35 },
        ],
        rows: partRows,
        fontSizePt: 8.5,
        headFill: '#1e3a8a',
      },
      ...(assemblyRoles.length > 0
        ? [
            { kind: 'heading' as const, text: '৩. প্রাত্যহিক সমাবেশে নেতৃত্ব ও দায়িত্ব পালন' },
            {
              kind: 'table' as const,
              columns: [
                { header: 'ক্রমিক', widthMm: 16, align: 'center' as const },
                { header: 'সমাবেশের তারিখ', widthMm: 35, align: 'center' as const },
                { header: 'পালিত দায়িত্ব', bold: true },
              ],
              rows: assemblyRoles.map((ar, i) => [
                toBengaliNumber(i + 1),
                toBengaliNumber(ar.date),
                shapeBengaliText(ar.roleBn),
              ]),
              fontSizePt: 8.5,
              headFill: '#0f766e',
            },
          ]
        : []),
    ],
    signatures: {
      left: { designationBn: 'সহ-পাঠক্রমিক সমন্বয়কারী শিক্ষক' },
      right: headmaster,
    },
  };

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Student_Profile_${student.studentId || student.id}_${sessionName}.pdf`,
    options,
    ccaDoc
  );
}

// ============================================================================
// 7B. মেধা ও অংশগ্রহণমূলক সনদপত্র (Merit & Participation Certificates PDF)
//     Strictly generates ONLY from verified/approved eligible achievements!
// ============================================================================
export interface CertificatesPdfParams {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup;
  participants: HydratedCcaParticipant[];
  staff: StaffMember[];
  options?: CcaPdfGenerationOptions;
}

export function generateCertificatesPdf(
  params: CertificatesPdfParams
): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    participants,
    staff,
    options,
  } = params;

  // Strictly enforce verified/approved/published eligibility and present attendance
  const eligibleParticipants = participants.filter(
    (p) =>
      (p.resultStatus === 'VERIFIED' ||
        p.resultStatus === 'APPROVED' ||
        p.resultStatus === 'PUBLISHED') &&
      p.attendance === 'PRESENT'
  );

  if (eligibleParticipants.length === 0) {
    throw new Error(
      'সনদপত্র তৈরির জন্য উপস্থিত প্রতিযোগীর ফলাফল কমপক্ষে যাচাইকৃত (Verified) বা চূড়ান্ত অনুমোদিত হতে হবে।'
    );
  }

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const staffMap = new Map(staff.map((s) => [s.id, s]));
  const convener = event?.convenerTeacherId ? staffMap.get(event.convenerTeacherId) : undefined;
  const headmaster = resolveHeadmasterInfo(institution, staff);

  const pageW = 297;
  const pageH = 210;
  const centerX = pageW / 2;

  const evTitle = event?.titleBn || 'বার্ষিক সহ-পাঠক্রমিক প্রতিযোগিতা';
  const itmTitle = item?.nameBn || 'সহ-পাঠক্রমিক কার্যক্রম';

  const instName = shapeBengaliText(
    institution?.nameBn || institution?.name || 'বিদ্যালোক শিক্ষা প্রতিষ্ঠান'
  );
  const instAddress = shapeBengaliText(
    institution?.addressBn || institution?.address || ''
  );
  const eiin = institution?.eiin ? `EIIN: ${toBengaliNumber(institution.eiin)}` : '';

  eligibleParticipants.forEach((p, index) => {
    if (index > 0) {
      doc.addPage('a4', 'landscape');
    }

    const isMerit = p.rank !== null && p.rank !== undefined && p.rank >= 1 && p.rank <= 3;

    // Outer Ornamental Border
    doc.setDrawColor(isMerit ? 180 : 15, isMerit ? 83 : 118, isMerit ? 9 : 110);
    doc.setLineWidth(1.6);
    doc.rect(10, 10, pageW - 20, pageH - 20);

    // Inner Accent Border
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.4);
    doc.rect(13, 13, pageW - 26, pageH - 26);

    // Corner Accents
    doc.setLineWidth(0.8);
    doc.line(13, 21, 21, 13);
    doc.line(pageW - 21, 13, pageW - 13, 21);
    doc.line(13, pageH - 21, 21, pageH - 13);
    doc.line(pageW - 21, pageH - 13, pageW - 13, pageH - 21);

    // Serial & Chest No Header
    const certSerial =
      p.certificateSerialNo ||
      `CCA-${sessionName}-${toBengaliNumber(p.chestNo)}`;
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(shapeBengaliText(`সনদ ক্রমিক নং: ${certSerial}`), 20, 22);
    doc.text(
      shapeBengaliText(`চেস্ট নম্বর: #${toBengaliNumber(p.chestNo)}`),
      pageW - 20,
      22,
      { align: 'right' }
    );

    // Logo if present
    if (institution?.logo && institution.logo.startsWith('data:image/')) {
      try {
        const fmt = institution.logo.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(institution.logo, fmt, centerX - 10, 18, 20, 20);
      } catch {
        // Ignore invalid logo
      }
    }

    // Institution Name & Address
    const headerTopY = institution?.logo ? 44 : 30;
    doc.setFont('NotoSerifBengali', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(instName, centerX, headerTopY, { align: 'center' });

    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    const addrLine = [instAddress, eiin].filter(Boolean).join('  |  ');
    if (addrLine) {
      doc.text(shapeBengaliText(addrLine), centerX, headerTopY + 6, {
        align: 'center',
      });
    }

    // Certificate Title Badge
    const badgeY = headerTopY + 14;
    const certTitle = isMerit
      ? 'মেধা ও কৃতিত্ব সনদপত্র (Merit Certificate)'
      : 'অংশগ্রহণমূলক সনদপত্র (Certificate of Participation)';

    doc.setFillColor(isMerit ? 180 : 15, isMerit ? 83 : 118, isMerit ? 9 : 110);
    doc.roundedRect(centerX - 62, badgeY, 124, 11, 2.5, 2.5, 'F');
    doc.setFont('NotoSerifBengali', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(255, 255, 255);
    doc.text(shapeBengaliText(certTitle), centerX, badgeY + 7.5, {
      align: 'center',
    });

    // Event Title
    const bodyStartY = badgeY + 22;
    doc.setFont('NotoSerifBengali', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(6, 95, 70);
    doc.text(
      shapeBengaliText(`${evTitle} (শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)})`),
      centerX,
      bodyStartY,
      { align: 'center' }
    );

    // Recipient Citation Body
    const displayName = p.team
      ? `${p.team.teamNameBn} (দলনেতা: ${p.studentNameBn})`
      : p.studentNameBn;

    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      shapeBengaliText('এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,'),
      centerX,
      bodyStartY + 11,
      { align: 'center' }
    );

    doc.setFont('NotoSerifBengali', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(shapeBengaliText(displayName), centerX, bodyStartY + 21, {
      align: 'center',
    });

    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(51, 65, 85);
    const academicLine = `শ্রেণি: ${p.historicalClassNameBn}${p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''}  •  রোল: ${toBengaliNumber(p.historicalRoll)}  •  বিভাগ: ${group?.nameBn || p.groupNameBn}`;
    doc.text(shapeBengaliText(academicLine), centerX, bodyStartY + 30, {
      align: 'center',
    });

    const achievementLine = isMerit
      ? `"${itmTitle}" প্রতিযোগিতায় অসাধারণ নৈপুণ্য প্রদর্শন করে গৌরবময় "${toBengaliNumber(p.rank!)}ম স্থান${p.isTie ? ' (যৌথ)' : ''}" অর্জন করেছে।`
      : `"${itmTitle}" কার্যক্রমে সক্রিয় ও প্রশংসনীয়ভাবে অংশগ্রহণ করেছে।`;

    doc.setFont('NotoSerifBengali', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(isMerit ? 180 : 15, isMerit ? 83 : 118, isMerit ? 9 : 110);
    doc.text(shapeBengaliText(achievementLine), centerX, bodyStartY + 41, {
      align: 'center',
    });

    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      shapeBengaliText('আমরা তার উজ্জ্বল ভবিষ্যৎ, সুস্বাস্থ্য ও সর্বাঙ্গীণ সাফল্য কামনা করি।'),
      centerX,
      bodyStartY + 50,
      { align: 'center' }
    );

    // Signatures at bottom of certificate
    const sigY = pageH - 28;
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);

    // Left: Date of Issue
    doc.setFont('NotoSerifBengali', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      shapeBengaliText(`প্রদানের তারিখ: ${toBengaliNumber(event?.endDate || event?.startDate || new Date().toISOString().slice(0, 10))}`),
      45,
      sigY + 4,
      { align: 'center' }
    );

    // Middle: Event Convener
    doc.line(centerX - 28, sigY, centerX + 28, sigY);
    doc.text(
      shapeBengaliText(convener?.nameBn || convener?.name || 'আহ্বায়ক শিক্ষক'),
      centerX,
      sigY + 5,
      { align: 'center' }
    );
    doc.text(shapeBengaliText('আহ্বায়ক, ক্রীড়া ও সহ-পাঠক্রমিক কমিটি'), centerX, sigY + 9.5, {
      align: 'center',
    });

    // Right: Headmaster
    const rightX = pageW - 52;
    if (
      headmaster.signatureDataUrl &&
      headmaster.signatureDataUrl.startsWith('data:image/')
    ) {
      try {
        const fmt = headmaster.signatureDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(headmaster.signatureDataUrl, fmt, rightX - 16, sigY - 13, 32, 11);
      } catch {
        // Ignore invalid image
      }
    }
    doc.line(rightX - 28, sigY, rightX + 28, sigY);
    if (headmaster.nameBn) {
      doc.text(headmaster.nameBn, rightX, sigY + 5, { align: 'center' });
      doc.text(headmaster.designationBn, rightX, sigY + 9.5, { align: 'center' });
    } else {
      doc.text(headmaster.designationBn, rightX, sigY + 5, { align: 'center' });
    }
  });

  const printDateBn = toBengaliNumber(new Date().toISOString().slice(0, 10));
  const certBlocks = eligibleParticipants.map((p, idx) => {
    const effectiveRank = p.rank ?? p.provisionalRank ?? p.meritRank;
    const isMerit = effectiveRank && effectiveRank <= 3;
    const certSerial =
      p.certificateSerialNo ||
      p.certificateNo ||
      `${institution?.eiin || 'CCA'}/${sessionName}/${toBengaliNumber(idx + 1)}`;
    const displayName = p.team
      ? `${p.team.teamNameBn} (দলনেতা: ${p.studentNameBn})`
      : p.studentNameBn;
    const classSec = `শ্রেণি: ${p.historicalClassNameBn}${
      p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''
    }  |  রোল: ${toBengaliNumber(p.historicalRoll)}`;
    const meritPosStr =
      effectiveRank === 1
        ? '১ম'
        : effectiveRank === 2
        ? '২য়'
        : effectiveRank === 3
        ? '৩য়'
        : p.meritPositionBn || (effectiveRank ? `${toBengaliNumber(effectiveRank)}তম` : '');
    const achievementLine = isMerit
      ? `উক্ত শিক্ষার্থী "${itmTitle}" প্রতিযোগিতায় "${group?.nameBn || ''}" গ্রুপে মেধা তালিকায় ${meritPosStr} স্থান অর্জন করেছে।`
      : `উক্ত শিক্ষার্থী "${itmTitle}" প্রতিযোগিতায় "${group?.nameBn || ''}" গ্রুপে সক্রিয় ও সফল অংশগ্রহণ করেছে।`;

    return {
      kind: 'certificate' as const,
      isMerit: !!isMerit,
      serialLine: `স্মারক নং: ${certSerial}`,
      chestLine: `চেস্ট নং: #${toBengaliNumber(p.chestNo)}`,
      titleBn: isMerit ? 'প্রশংসা সনদপত্র' : 'অংশগ্রহণ সনদপত্র',
      eventLine: `বার্ষিক ক্রীড়া, সাংস্কৃতিক ও সহ-পাঠক্রমিক প্রতিযোগিতা — ${toBengaliNumber(sessionName)}`,
      displayName,
      academicLine: classSec,
      achievementLine,
      issueDateLine: `ইস্যুর তারিখ: ${printDateBn}`,
      convener: {
        nameBn: convener?.nameBn || convener?.name,
        designationBn: 'আহ্বায়ক, ক্রীড়া ও সহ-পাঠক্রমিক কমিটি',
      },
      headmaster,
    };
  });

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    blocks: certBlocks,
  };

  const fileSuffix =
    eligibleParticipants.length === 1
      ? `Single_${eligibleParticipants[0].chestNo}`
      : `Bulk_${eligibleParticipants.length}`;

  return finalizeAndDownloadPdf(
    doc,
    `CCA_Certificates_${event?.id || 'event'}_${item?.id || 'item'}_${fileSuffix}.pdf`,
    options,
    ccaDoc
  );
}

/**
 * 8. Sport-Wise Participant List / Roster PDF
 * Generates an official roster of participants for sports and co-curricular competitions.
 */
export function generateSportParticipantListPdf(params: {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar | null;
  item?: CcaItemMaster | null;
  group?: CcaCompetitionGroup | null;
  teamNameBn?: string;
  participants: HydratedCcaParticipant[];
  staff?: StaffMember[];
  options?: CcaPdfGenerationOptions;
}): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    group,
    teamNameBn,
    participants,
    staff = [],
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const reportTitleBn = 'ক্রীড়া প্রতিযোগিতা — অংশগ্রহণকারী খেলোয়াড় তালিকা (Roster)';
  const evTitle = event?.titleBn || 'বার্ষিক ক্রীড়া প্রতিযোগিতা';
  const itmTitle = item?.nameBn || 'ক্রীড়া কার্যক্রম';
  const subtitleBn = `ইভেন্ট: ${evTitle}  |  খেলা/কার্যক্রম: ${itmTitle}${teamNameBn ? ` (${teamNameBn})` : ''}`;
  const metaRightBn = `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}${group ? `  |  বিভাগ: ${group.nameBn}` : ''}`;
  const extraMetaBn = `মোট প্রতিযোগী সংখ্যা: ${toBengaliNumber(participants.length)} জন`;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    reportTitleBn,
    subtitleBn,
    metaRightBn,
    extraMetaBn
  );

  const head = [
    [
      shapeBengaliText('ক্রমিক'),
      shapeBengaliText('চেস্ট নং'),
      shapeBengaliText('শিক্ষার্থীর নাম'),
      shapeBengaliText('শ্রেণি'),
      shapeBengaliText('শাখা'),
      shapeBengaliText('রোল'),
      shapeBengaliText('বিভাগ'),
      shapeBengaliText('দল / হাউস'),
      shapeBengaliText('অবস্থা'),
    ],
  ];

  const body = participants.map((p, idx) => [
    shapeBengaliText(toBengaliNumber(idx + 1)),
    shapeBengaliText(toBengaliNumber(p.chestNo)),
    shapeBengaliText(p.studentNameBn || p.studentName),
    shapeBengaliText(p.historicalClassNameBn),
    shapeBengaliText(p.historicalSectionNameBn || '-'),
    shapeBengaliText(toBengaliNumber(p.historicalRoll)),
    shapeBengaliText(p.groupNameBn || '-'),
    shapeBengaliText(p.team?.teamNameBn || teamNameBn || '-'),
    shapeBengaliText(
      p.attendance === 'PRESENT'
        ? 'উপস্থিত'
        : p.attendance === 'ABSENT'
        ? 'অনুপস্থিত'
        : p.attendance === 'DISQUALIFIED'
        ? 'বাতিল'
        : 'নিবন্ধিত'
    ),
  ]);

  if (body.length === 0) {
    body.push([
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('কোনো নিবন্ধিত প্রতিযোগী পাওয়া যায়নি'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 18, halign: 'center' },
      2: { cellWidth: 42, halign: 'left' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 16, halign: 'center' },
      5: { cellWidth: 16, halign: 'center' },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 22, halign: 'center' },
      8: { cellWidth: 16, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 22 },
    showHead: 'everyPage',
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, institution, reportTitleBn, data.pageNumber);
      }
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  const convener = {
    nameBn: '',
    designationBn: 'ক্রীড়া ও সহ-পাঠক্রমিক ইনচার্জ',
  };

  drawSignaturesAndPageFooters(doc, convener, headmaster);

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    header: {
      titleBn: reportTitleBn,
      subtitleBn,
      metaRightBn,
      extraMetaBn,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'চেস্ট নং', widthMm: 18, align: 'center', bold: true },
          { header: 'শিক্ষার্থীর নাম', bold: true },
          { header: 'শ্রেণি', widthMm: 20, align: 'center' },
          { header: 'শাখা', widthMm: 16, align: 'center' },
          { header: 'রোল', widthMm: 16, align: 'center' },
          { header: 'বিভাগ', widthMm: 20, align: 'center' },
          { header: 'দল / হাউস', widthMm: 22, align: 'center' },
          { header: 'অবস্থা', widthMm: 16, align: 'center' },
        ],
        rows: body,
        fontSizePt: 8.5,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: { designationBn: 'ক্রীড়া ও সহ-পাঠক্রমিক ইনচার্জ' },
      right: headmaster,
    },
  };

  const rawFilename = `Roster_${evTitle}_${itmTitle}_${sessionName}`;
  return finalizeAndDownloadPdf(doc, rawFilename, options, ccaDoc);
}

/**
 * 9. Sports Jersey Preparation & Manufacturer Printing Order Sheet PDF
 * Generates technical printing specification list for sports team jerseys.
 */
export function generateJerseyPrintingListPdf(params: {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar;
  item?: CcaItemMaster;
  teamNameBn?: string;
  assignments: HydratedCcaJerseyAssignment[];
  staff?: StaffMember[];
  options?: CcaPdfGenerationOptions;
}): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    teamNameBn,
    assignments,
    staff = [],
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const reportTitleBn = 'ক্রীড়া জার্সি প্রস্তুত ও প্রিন্টিং তথ্য তালিকা (Jersey Printing Sheet)';
  const evTitle = event?.titleBn || 'আউটডোর ক্রীড়া ও খেলাধুলা';
  const itmTitle = item?.nameBn || 'আউটডোর খেলাধুলা';
  const subtitleBn = `ইভেন্ট: ${evTitle}  |  খেলা: ${itmTitle}${teamNameBn ? ` (${teamNameBn})` : ''}`;
  const metaRightBn = `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}`;

  // Calculate size counts for summary
  const sizeCounts: Record<string, number> = {};
  let totalQty = 0;
  for (const a of assignments) {
    const sz = a.jerseySize || 'M';
    const q = a.quantity || 1;
    sizeCounts[sz] = (sizeCounts[sz] || 0) + q;
    totalQty += q;
  }
  const sizeSummaryParts = Object.entries(sizeCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sz, count]) => `${sz}: ${toBengaliNumber(count)}টি`);
  const extraMetaBn = `মোট জার্সি: ${toBengaliNumber(totalQty)}টি  |  সাইজ অনুযায়ী: ${sizeSummaryParts.join(', ')}`;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    reportTitleBn,
    subtitleBn,
    metaRightBn,
    extraMetaBn
  );

  const head = [
    [
      shapeBengaliText('ক্রমিক'),
      shapeBengaliText('জার্সি নং'),
      shapeBengaliText('মুদ্রিত নাম'),
      shapeBengaliText('শিক্ষার্থীর নাম'),
      shapeBengaliText('শ্রেণি ও শাখা'),
      shapeBengaliText('রোল'),
      shapeBengaliText('সাইজ'),
      shapeBengaliText('ধরন'),
      shapeBengaliText('অবস্থা'),
    ],
  ];

  const body = assignments.map((a, idx) => {
    // Clean student name: pure name without SP- ID, chest no, or ID noise
    let cleanName = a.studentNameBn || a.studentName || '';
    cleanName = cleanName
      .replace(/\s*\([Ss][Pp]-?[^)]*\)/g, '')
      .replace(/^[Ss][Pp]-?\d+\s*[-:]?\s*/, '')
      .replace(/\s*\(ID:\s*[^\)]+\)/gi, '')
      .replace(/\s*\(রোল:\s*[^\)]+\)/gi, '')
      .trim();
    if (!cleanName || cleanName.startsWith('SP-') || cleanName.startsWith('sp-')) {
      cleanName = a.studentName || 'শিক্ষার্থী';
    }

    const classSec = [a.historicalClassNameBn, a.historicalSectionNameBn].filter(Boolean).join(' - ');

    return [
      shapeBengaliText(toBengaliNumber(idx + 1)),
      shapeBengaliText(toBengaliNumber(a.jerseyNo)),
      shapeBengaliText(a.jerseyShortName || '—'),
      shapeBengaliText(cleanName),
      shapeBengaliText(classSec || '—'),
      shapeBengaliText(toBengaliNumber(a.historicalRoll || '—')),
      shapeBengaliText(a.jerseySize || 'M'),
      shapeBengaliText(a.sleeveType === 'FULL' ? 'ফুল স্লিভ' : 'হাফ স্লিভ'),
      shapeBengaliText(
        a.preparationStatus === 'READY'
          ? 'প্রস্তুত'
          : a.preparationStatus === 'DISTRIBUTED'
          ? 'বিতরিত'
          : 'প্রস্তুত হচ্ছে'
      ),
    ];
  });

  if (body.length === 0) {
    body.push([
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('কোনো জার্সি তথ্য পাওয়া যায়নি'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 40, halign: 'left' },
      4: { cellWidth: 28, halign: 'center' },
      5: { cellWidth: 14, halign: 'center' },
      6: { cellWidth: 14, halign: 'center' },
      7: { cellWidth: 16, halign: 'center' },
      8: { cellWidth: 18, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 22 },
    showHead: 'everyPage',
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, institution, reportTitleBn, data.pageNumber);
      }
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  const convener = {
    nameBn: '',
    designationBn: 'ক্রীড়া শিক্ষক / জার্সি আহ্বায়ক',
  };

  drawSignaturesAndPageFooters(doc, convener, headmaster);

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    header: {
      titleBn: reportTitleBn,
      subtitleBn,
      metaRightBn,
      extraMetaBn,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'জার্সি নং', widthMm: 16, align: 'center', bold: true },
          { header: 'মুদ্রিত নাম', widthMm: 24, align: 'center', bold: true },
          { header: 'শিক্ষার্থীর নাম', bold: true },
          { header: 'শ্রেণি ও শাখা', widthMm: 28, align: 'center' },
          { header: 'রোল', widthMm: 14, align: 'center' },
          { header: 'সাইজ', widthMm: 14, align: 'center' },
          { header: 'ধরন', widthMm: 16, align: 'center' },
          { header: 'অবস্থা', widthMm: 18, align: 'center' },
        ],
        rows: body,
        fontSizePt: 8.5,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: { designationBn: 'ক্রীড়া শিক্ষক / জার্সি আহ্বায়ক' },
      right: headmaster,
    },
  };

  const rawFilename = `Jersey_Printing_${evTitle}_${itmTitle}_${sessionName}`;
  return finalizeAndDownloadPdf(doc, rawFilename, options, ccaDoc);
}

/**
 * 10. Sports Jersey Distribution Register PDF
 * Distribution register with recipient names, dates, and authentic blank signature lines.
 */
export function generateJerseyDistributionRegisterPdf(params: {
  institution?: Partial<Institution> | null;
  sessionName: string;
  event?: CcaEventCalendar;
  item?: CcaItemMaster;
  teamNameBn?: string;
  assignments: HydratedCcaJerseyAssignment[];
  staff?: StaffMember[];
  options?: CcaPdfGenerationOptions;
}): CcaPdfGenerationResult {
  const {
    institution,
    sessionName,
    event,
    item,
    teamNameBn,
    assignments,
    staff = [],
    options,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  registerBengaliFontInPdf(doc);

  const reportTitleBn = 'ক্রীড়া জার্সি বিতরণ রেজিস্টার (Jersey Distribution Register)';
  const evTitle = event?.titleBn || 'আউটডোর ক্রীড়া ও খেলাধুলা';
  const itmTitle = item?.nameBn || 'আউটডোর খেলাধুলা';
  const subtitleBn = `ইভেন্ট: ${evTitle}  |  খেলা: ${itmTitle}${teamNameBn ? ` (${teamNameBn})` : ''}`;
  const metaRightBn = `শিক্ষাবর্ষ: ${toBengaliNumber(sessionName)}`;

  const total = assignments.length;
  const distributed = assignments.filter((a) => a.distributionStatus === 'DISTRIBUTED').length;
  const pending = total - distributed;
  const extraMetaBn = `মোট জার্সি: ${toBengaliNumber(total)}টি  |  বিতরণ সম্পন্ন: ${toBengaliNumber(distributed)}টি  |  অবশিষ্ট: ${toBengaliNumber(pending)}টি`;

  const startY = drawInstitutionalHeader(
    doc,
    institution,
    reportTitleBn,
    subtitleBn,
    metaRightBn,
    extraMetaBn
  );

  const head = [
    [
      shapeBengaliText('ক্রমিক'),
      shapeBengaliText('জার্সি নং'),
      shapeBengaliText('শিক্ষার্থীর নাম'),
      shapeBengaliText('শ্রেণি ও শাখা'),
      shapeBengaliText('রোল'),
      shapeBengaliText('সাইজ'),
      shapeBengaliText('বিতরণের তারিখ'),
      shapeBengaliText('অবস্থা'),
      shapeBengaliText('গ্রহণকারীর স্বাক্ষর'),
    ],
  ];

  const body = assignments.map((a, idx) => {
    let cleanName = a.studentNameBn || a.studentName || '';
    cleanName = cleanName
      .replace(/\s*\([Ss][Pp]-?[^)]*\)/g, '')
      .replace(/^[Ss][Pp]-?\d+\s*[-:]?\s*/, '')
      .replace(/\s*\(ID:\s*[^\)]+\)/gi, '')
      .replace(/\s*\(রোল:\s*[^\)]+\)/gi, '')
      .trim();
    if (!cleanName || cleanName.startsWith('SP-') || cleanName.startsWith('sp-')) {
      cleanName = a.studentName || 'শিক্ষার্থী';
    }

    const classSec = [a.historicalClassNameBn, a.historicalSectionNameBn].filter(Boolean).join(' - ');

    return [
      shapeBengaliText(toBengaliNumber(idx + 1)),
      shapeBengaliText(toBengaliNumber(a.jerseyNo)),
      shapeBengaliText(cleanName),
      shapeBengaliText(classSec || '—'),
      shapeBengaliText(toBengaliNumber(a.historicalRoll || '—')),
      shapeBengaliText(a.jerseySize || 'M'),
      shapeBengaliText(a.distributedAt ? toBengaliNumber(a.distributedAt) : '—'),
      shapeBengaliText(a.distributionStatus === 'DISTRIBUTED' ? 'বিতরণ সম্পন্ন' : 'পেন্ডিং'),
      shapeBengaliText(''), // Blank signature column for paper record
    ];
  });

  if (body.length === 0) {
    body.push([
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('কোনো জার্সি বিতরণ তথ্য পাওয়া যায়নি'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
      shapeBengaliText('-'),
    ]);
  }

  autoTable(doc, {
    startY,
    head,
    body,
    theme: 'grid',
    styles: {
      font: 'NotoSerifBengali',
      fontStyle: 'normal',
      fontSize: 8.5,
      textColor: [30, 41, 59],
      cellPadding: 2.2,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      font: 'NotoSerifBengali',
      fontStyle: 'bold',
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 16, halign: 'center' },
      2: { cellWidth: 40, halign: 'left' },
      3: { cellWidth: 28, halign: 'center' },
      4: { cellWidth: 14, halign: 'center' },
      5: { cellWidth: 14, halign: 'center' },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 18, halign: 'center' },
      8: { cellWidth: 28, halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { top: 16, left: 14, right: 14, bottom: 22 },
    showHead: 'everyPage',
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, institution, reportTitleBn, data.pageNumber);
      }
    },
  });

  const headmaster = resolveHeadmasterInfo(institution, staff);
  const convener = {
    nameBn: '',
    designationBn: 'বিতরণকারী শিক্ষক / দায়িত্বপ্রাপ্ত কর্মকর্তা',
  };

  drawSignaturesAndPageFooters(doc, convener, headmaster);

  const ccaDoc: CcaDocument = {
    orientation: 'portrait',
    institution,
    header: {
      titleBn: reportTitleBn,
      subtitleBn,
      metaRightBn,
      extraMetaBn,
    },
    blocks: [
      {
        kind: 'table',
        columns: [
          { header: 'ক্রমিক', widthMm: 12, align: 'center' },
          { header: 'জার্সি নং', widthMm: 16, align: 'center', bold: true },
          { header: 'শিক্ষার্থীর নাম', bold: true },
          { header: 'শ্রেণি ও শাখা', widthMm: 28, align: 'center' },
          { header: 'রোল', widthMm: 14, align: 'center' },
          { header: 'সাইজ', widthMm: 14, align: 'center' },
          { header: 'বিতরণের তারিখ', widthMm: 20, align: 'center' },
          { header: 'অবস্থা', widthMm: 18, align: 'center' },
          { header: 'গ্রহণকারীর স্বাক্ষর', widthMm: 28, align: 'center' },
        ],
        rows: body,
        fontSizePt: 8,
        headFill: '#0f766e',
      },
    ],
    signatures: {
      left: { designationBn: 'বিতরণকারী শিক্ষক / দায়িত্বপ্রাপ্ত কর্মকর্তা' },
      right: headmaster,
    },
  };

  const rawFilename = `Jersey_Distribution_${evTitle}_${itmTitle}_${sessionName}`;
  return finalizeAndDownloadPdf(doc, rawFilename, options, ccaDoc);
}
