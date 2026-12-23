/**
 * Dynamic Measurement Pagination Engine for the Transfer Certificate Distribution Register
 * (বিদ্যালয় পরিত্যাগপত্র (ট্রান্সফার সার্টিফিকেট) বিতরণ রেজিস্টার).
 *
 * Calculates available printable height per landscape page and measures each row's actual wrapped
 * line count across all 8 columns (plus optional DOM-measured heights) so that:
 * - Zero records are skipped, duplicated, or clipped
 * - Long Bengali/English names and addresses wrap cleanly without shrinking text
 * - Signature columns always retain sufficient physical writing height (>= 66px)
 * - Scales cleanly from 1 record to 500+ records with repeating headers and dynamic page totals
 */

import { RegisterPaperSize, TransferDeliveryRecord } from '../../../../types/withdrawal';
import { toBengaliNumber } from '../../../../utils/bengaliUtils';

export interface RegisterPaperMetrics {
  paperSize: RegisterPaperSize;
  pageWidthMm: number;
  pageHeightMm: number;
  pageWidthPx: number;
  pageHeightPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  headerHeightPx: number;
  titleHeightPx: number;
  tableHeaderHeightPx: number;
  footerHeightPx: number;
  safetyBufferPx: number;
  minRowHeightPx: number;
  lineHeightPx: number;
  cellVerticalPaddingPx: number;
}

export const REGISTER_PAPER_METRICS: Record<RegisterPaperSize, RegisterPaperMetrics> = {
  a4: {
    paperSize: 'a4',
    pageWidthMm: 297,
    pageHeightMm: 210,
    pageWidthPx: 1123,
    pageHeightPx: 794,
    marginTopPx: 24,
    marginBottomPx: 22,
    marginLeftPx: 28,
    marginRightPx: 28,
    headerHeightPx: 78,
    titleHeightPx: 38,
    tableHeaderHeightPx: 62,
    footerHeightPx: 40,
    safetyBufferPx: 10,
    minRowHeightPx: 66,
    lineHeightPx: 17.5,
    cellVerticalPaddingPx: 12,
  },
  letter: {
    paperSize: 'letter',
    pageWidthMm: 279.4,
    pageHeightMm: 215.9,
    pageWidthPx: 1056,
    pageHeightPx: 816,
    marginTopPx: 24,
    marginBottomPx: 22,
    marginLeftPx: 26,
    marginRightPx: 26,
    headerHeightPx: 78,
    titleHeightPx: 38,
    tableHeaderHeightPx: 62,
    footerHeightPx: 40,
    safetyBufferPx: 10,
    minRowHeightPx: 66,
    lineHeightPx: 17.5,
    cellVerticalPaddingPx: 12,
  },
  legal: {
    paperSize: 'legal',
    pageWidthMm: 355.6,
    pageHeightMm: 215.9,
    pageWidthPx: 1344,
    pageHeightPx: 816,
    marginTopPx: 24,
    marginBottomPx: 22,
    marginLeftPx: 30,
    marginRightPx: 30,
    headerHeightPx: 78,
    titleHeightPx: 38,
    tableHeaderHeightPx: 62,
    footerHeightPx: 40,
    safetyBufferPx: 10,
    minRowHeightPx: 66,
    lineHeightPx: 17.5,
    cellVerticalPaddingPx: 12,
  },
};

/**
 * Column width percentages matching the 8-column reference register layout (sum = 100%).
 */
export const REGISTER_COLUMN_WIDTH_PERCENT = {
  serial: 5,
  identity: 18,
  academic: 12.5,
  address: 14,
  applicationReg: 13.5,
  tcDeliveryContact: 13,
  recipientSignature: 12,
  headmasterSignature: 12,
} as const;

export interface DistributionRegisterRowModel {
  deliveryId: string;
  serialNumber: number;
  serialBn: string;
  record: TransferDeliveryRecord;
  estimatedHeightPx: number;
}

export interface DistributionRegisterPage {
  pageNumber: number;
  totalPages: number;
  /** Formatted dynamically e.g. "পাতা: ০৩ এর ০১" */
  pageBadgeBn: string;
  rows: DistributionRegisterRowModel[];
  usedHeightPx: number;
  availableHeightPx: number;
}

export interface RegisterPaginationOptions {
  paperSize?: RegisterPaperSize;
  measuredRowHeights?: Map<string, number>;
  measuredHeaderHeightPx?: number;
  measuredTableHeaderHeightPx?: number;
  measuredFooterHeightPx?: number;
}

function estimateWrappedLines(text: string, colWidthPx: number, avgCharPx = 7.4): number {
  const clean = (text || '').trim();
  if (!clean) return 1;
  const usablePx = Math.max(40, colWidthPx - 12);
  const charsPerLine = Math.max(6, Math.floor(usablePx / avgCharPx));
  return clean.split('\n').reduce((total, segment) => {
    const trimmed = segment.trim();
    if (!trimmed) return total + 1;
    return total + Math.max(1, Math.ceil(trimmed.length / charsPerLine));
  }, 0);
}

/**
 * Computes conservative physical height needed for a single 8-column register row.
 */
export function estimateRegisterRowHeightPx(
  record: TransferDeliveryRecord,
  metrics: RegisterPaperMetrics
): number {
  const tableWidthPx = metrics.pageWidthPx - metrics.marginLeftPx - metrics.marginRightPx;
  const colPx = (pct: number) => (tableWidthPx * pct) / 100;
  const snap = record.registerSnapshot;

  const col2Lines =
    estimateWrappedLines(snap.studentNameBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.identity)) +
    estimateWrappedLines(snap.fatherNameBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.identity)) +
    estimateWrappedLines(snap.motherNameBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.identity));

  const col3Lines =
    estimateWrappedLines(snap.classSectionGroupBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.academic)) +
    estimateWrappedLines(snap.rollBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.academic)) +
    estimateWrappedLines(snap.dobBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.academic));

  const col4Lines =
    estimateWrappedLines(snap.villageBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.address)) +
    estimateWrappedLines(snap.postOfficeBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.address)) +
    estimateWrappedLines(snap.upazilaDistrictBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.address));

  const col5Lines =
    estimateWrappedLines(snap.applicationDateBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.applicationReg)) +
    estimateWrappedLines(snap.boardRegistrationNo, colPx(REGISTER_COLUMN_WIDTH_PERCENT.applicationReg), 6.8);

  const col6Lines =
    estimateWrappedLines(snap.tcNumber, colPx(REGISTER_COLUMN_WIDTH_PERCENT.tcDeliveryContact), 6.8) +
    estimateWrappedLines(snap.deliveryDateBn, colPx(REGISTER_COLUMN_WIDTH_PERCENT.tcDeliveryContact)) +
    estimateWrappedLines(snap.contactMobile, colPx(REGISTER_COLUMN_WIDTH_PERCENT.tcDeliveryContact), 6.8);

  const maxLines = Math.max(3, col2Lines, col3Lines, col4Lines, col5Lines, col6Lines);
  const contentHeight = Math.ceil(maxLines * metrics.lineHeightPx + metrics.cellVerticalPaddingPx);
  return Math.max(metrics.minRowHeightPx, contentHeight);
}

export function formatRegisterPageBadgeBn(pageNumber: number, totalPages: number): string {
  const padWidth = Math.max(2, String(totalPages).length);
  const totalBn = toBengaliNumber(String(totalPages).padStart(padWidth, '0'));
  const currentBn = toBengaliNumber(String(pageNumber).padStart(padWidth, '0'));
  return `পাতা: ${totalBn} এর ${currentBn}`;
}

export function formatRegisterSerialBn(serial: number, totalRecords: number): string {
  const padWidth = Math.max(2, String(totalRecords).length);
  return toBengaliNumber(String(serial).padStart(padWidth, '0'));
}

/**
 * Paginates confirmed TC delivery records dynamically by measured row height.
 */
export function paginateDistributionRegister(
  records: TransferDeliveryRecord[],
  options: RegisterPaginationOptions = {}
): DistributionRegisterPage[] {
  const paperSize = options.paperSize || 'a4';
  const metrics = REGISTER_PAPER_METRICS[paperSize];

  const headerH = options.measuredHeaderHeightPx ?? metrics.headerHeightPx;
  const tableHeaderH = options.measuredTableHeaderHeightPx ?? metrics.tableHeaderHeightPx;
  const footerH = options.measuredFooterHeightPx ?? metrics.footerHeightPx;

  const availableHeightPx = Math.max(
    180,
    metrics.pageHeightPx -
      metrics.marginTopPx -
      headerH -
      metrics.titleHeightPx -
      tableHeaderH -
      footerH -
      metrics.marginBottomPx -
      metrics.safetyBufferPx
  );

  // Only confirmed delivery records are eligible for the register
  const confirmed = records.filter((r) => r.confirmationStatus === 'confirmed');
  if (confirmed.length === 0) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        pageBadgeBn: formatRegisterPageBadgeBn(1, 1),
        rows: [],
        usedHeightPx: 0,
        availableHeightPx,
      },
    ];
  }

  const rawPages: Array<{ rows: DistributionRegisterRowModel[]; usedHeightPx: number }> = [];
  let currentRows: DistributionRegisterRowModel[] = [];
  let usedHeight = 0;

  for (let idx = 0; idx < confirmed.length; idx++) {
    const rec = confirmed[idx];
    const measured = options.measuredRowHeights?.get(rec.id);
    const rowHeight = Math.max(
      metrics.minRowHeightPx,
      measured ?? estimateRegisterRowHeightPx(rec, metrics)
    );

    const rowModel: DistributionRegisterRowModel = {
      deliveryId: rec.id,
      serialNumber: idx + 1,
      serialBn: formatRegisterSerialBn(idx + 1, confirmed.length),
      record: rec,
      estimatedHeightPx: rowHeight,
    };

    if (currentRows.length > 0 && usedHeight + rowHeight > availableHeightPx) {
      rawPages.push({ rows: currentRows, usedHeightPx: usedHeight });
      currentRows = [rowModel];
      usedHeight = rowHeight;
    } else {
      currentRows.push(rowModel);
      usedHeight += rowHeight;
    }
  }

  if (currentRows.length > 0) {
    rawPages.push({ rows: currentRows, usedHeightPx: usedHeight });
  }

  const totalPages = rawPages.length;
  return rawPages.map((p, index) => ({
    pageNumber: index + 1,
    totalPages,
    pageBadgeBn: formatRegisterPageBadgeBn(index + 1, totalPages),
    rows: p.rows,
    usedHeightPx: p.usedHeightPx,
    availableHeightPx,
  }));
}
