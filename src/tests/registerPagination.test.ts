import { describe, it, expect } from 'vitest';
import {
  estimateFallbackRowHeights,
  paginateRegisterRows,
  RegisterPaginationMetrics,
} from '../utils/registerPagination';

const legalMetrics: RegisterPaginationMetrics = {
  pageHeightPx: 816,
  verticalPaddingPx: 36,
  firstPageHeaderPx: 120,
  runningHeaderPx: 30,
  tableHeaderPx: 52,
  signatureFooterPx: 84,
  simpleFooterPx: 24,
  safetyBufferPx: 18,
  signaturePlacement: 'every',
};

const a4Metrics: RegisterPaginationMetrics = {
  ...legalMetrics,
  pageHeightPx: 794,
};

describe('Admission Register Smart Pagination Engine', () => {
  it('returns empty array for zero students', () => {
    expect(paginateRegisterRows([], [], legalMetrics)).toEqual([]);
  });

  it('guarantees zero bottom overflow across variable-height student rows on Legal & A4 landscape (every-page signatures)', () => {
    const students = Array.from({ length: 23 }, (_, i) => ({ id: `s_${i + 1}`, roll: i + 1 }));
    // Realistic mixed heights (some students have long school names / father+mother details -> 125px, others -> 88px)
    const rowHeights = students.map((_, i) => (i % 3 === 0 ? 128 : i % 2 === 0 ? 105 : 88));

    for (const metrics of [legalMetrics, a4Metrics]) {
      const pages = paginateRegisterRows(students, rowHeights, metrics);
      expect(pages.length).toBeGreaterThan(2);

      // Verify exact ordering, zero missing/duplicated students, and zero overflow
      const flattened = pages.flatMap((p) => p.items);
      expect(flattened.map((s) => s.id)).toEqual(students.map((s) => s.id));

      let runningIndex = 0;
      pages.forEach((p, idx) => {
        expect(p.pageNum).toBe(idx + 1);
        expect(p.totalPages).toBe(pages.length);
        expect(p.isFirst).toBe(idx === 0);
        expect(p.isLast).toBe(idx === pages.length - 1);
        expect(p.showSignatures).toBe(true);
        expect(p.startIndex).toBe(runningIndex);
        expect(p.usedHeightPx).toBeLessThanOrEqual(p.availableHeightPx);
        runningIndex += p.items.length;
      });
    }
  });

  it('pushes trailing rows to a new final page in last-page-signature mode when signatures would otherwise clip', () => {
    // Legal usable height on Page 1 WITHOUT signature: 816 - 36 - 120 - 52 - 24 - 18 = 566px
    // Legal usable height on Page 1 WITH signature:    816 - 36 - 120 - 52 - 84 - 18 = 506px
    // 5 rows * 108px = 540px -> fits without signature (<= 566), overflows WITH signature (> 506)!
    const students = Array.from({ length: 5 }, (_, i) => ({ id: `s_${i + 1}` }));
    const rowHeights = [108, 108, 108, 108, 108];

    const pages = paginateRegisterRows(students, rowHeights, {
      ...legalMetrics,
      signaturePlacement: 'last',
    });

    expect(pages.length).toBe(2);
    expect(pages[0].items.length).toBe(4);
    expect(pages[0].showSignatures).toBe(false);
    expect(pages[1].items.length).toBe(1);
    expect(pages[1].showSignatures).toBe(true);
    expect(pages[1].usedHeightPx).toBeLessThanOrEqual(pages[1].availableHeightPx);
  });

  it('scales fallback row heights proportionally with font size without clipping', () => {
    const heightsSmall = estimateFallbackRowHeights(12, 9);
    const heightsLarge = estimateFallbackRowHeights(12, 13);
    expect(heightsLarge[0]).toBeGreaterThan(heightsSmall[0]);

    const items = Array.from({ length: 12 }, (_, i) => i);
    const pagesSmall = paginateRegisterRows(items, heightsSmall, a4Metrics);
    const pagesLarge = paginateRegisterRows(items, heightsLarge, a4Metrics);
    expect(pagesLarge.length).toBeGreaterThanOrEqual(pagesSmall.length);
  });

  it('handles an extraordinarily tall single row gracefully without infinite loop', () => {
    const items = ['row1', 'row2'];
    const pages = paginateRegisterRows(items, [900, 95], legalMetrics);
    expect(pages.length).toBe(2);
    expect(pages[0].items).toEqual(['row1']);
    expect(pages[1].items).toEqual(['row2']);
  });
});
