export interface RegisterPaginationMetrics {
  /** Total fixed CSS pixel height of one physical paper page (e.g. 816 for Legal landscape, 794 for A4 landscape). */
  pageHeightPx: number;
  /** Combined top + bottom padding inside the page container in px. */
  verticalPaddingPx: number;
  /** Measured height of Page 1 banner + sub-header metadata ribbon. */
  firstPageHeaderPx: number;
  /** Measured height of running header on Pages 2+. */
  runningHeaderPx: number;
  /** Measured height of the repeating 12-column table <thead>. */
  tableHeaderPx: number;
  /** Measured height of the 3-column official signature block + page number footer. */
  signatureFooterPx: number;
  /** Measured height of the compact page-number-only footer (used when signaturePlacement === 'last'). */
  simpleFooterPx?: number;
  /** Extra safety buffer (px) to prevent sub-pixel clipping during PDF/print rendering. */
  safetyBufferPx?: number;
  /** Whether official 3-column signatures appear on every page ('every') or only the final page ('last'). */
  signaturePlacement?: 'every' | 'last';
}

export interface RegisterPageSlice<T> {
  items: T[];
  pageNum: number;
  totalPages: number;
  isFirst: boolean;
  isLast: boolean;
  startIndex: number;
  showSignatures: boolean;
  usedHeightPx: number;
  availableHeightPx: number;
}

/**
 * Conservative fallback row height estimate used strictly before real DOM row heights are measured.
 */
export function estimateFallbackRowHeights(count: number, fontSizePx: number = 10): number[] {
  const safeFont = Math.max(8, Math.min(14, fontSizePx));
  // Each student row has up to ~6 stacked lines (Father/Mother info or Previous School) + cell padding/borders
  const perRow = Math.ceil(safeFont * 10.5 + 16);
  return Array.from({ length: count }, () => perRow);
}

/**
 * Deterministic, height-measured smart pagination for Admission Register pages.
 * Guarantees that:
 * 1. No student row is ever split or clipped at the bottom of a page.
 * 2. Official 3-column signatures (Class Teacher, Admission Committee Convener, Headmaster)
 *    always have their full measured vertical space reserved and are never cut off.
 * 3. Every page repeats the 12-column table header with accurate `pageNum / totalPages`.
 */
export function paginateRegisterRows<T>(
  items: T[],
  rowHeights: number[],
  metrics: RegisterPaginationMetrics
): RegisterPageSlice<T>[] {
  if (!items || items.length === 0) return [];

  const safety = metrics.safetyBufferPx ?? 16;
  const placement = metrics.signaturePlacement ?? 'every';
  const simpleFooter = metrics.simpleFooterPx ?? 24;
  const sigFooter = Math.max(metrics.signatureFooterPx, simpleFooter);

  const usableHeight = (isFirst: boolean, withSignatures: boolean): number => {
    const headerH = isFirst ? metrics.firstPageHeaderPx : metrics.runningHeaderPx;
    const footerH = withSignatures ? sigFooter : simpleFooter;
    const raw =
      metrics.pageHeightPx -
      metrics.verticalPaddingPx -
      headerH -
      metrics.tableHeaderPx -
      footerH -
      safety;
    return Math.max(80, Math.floor(raw));
  };

  const getRowH = (idx: number): number => {
    const h = rowHeights[idx];
    return typeof h === 'number' && Number.isFinite(h) && h > 0 ? Math.ceil(h) : 110;
  };

  if (placement === 'every') {
    const pages: RegisterPageSlice<T>[] = [];
    let currentItems: T[] = [];
    let currentStart = 0;
    let used = 0;

    for (let i = 0; i < items.length; i++) {
      const isFirst = pages.length === 0;
      const limit = usableHeight(isFirst, true);
      const h = getRowH(i);

      if (currentItems.length > 0 && used + h > limit) {
        pages.push({
          items: currentItems,
          pageNum: pages.length + 1,
          totalPages: 0,
          isFirst,
          isLast: false,
          startIndex: currentStart,
          showSignatures: true,
          usedHeightPx: used,
          availableHeightPx: limit,
        });
        currentItems = [items[i]];
        currentStart = i;
        used = h;
      } else {
        currentItems.push(items[i]);
        used += h;
      }
    }

    if (currentItems.length > 0) {
      const isFirst = pages.length === 0;
      pages.push({
        items: currentItems,
        pageNum: pages.length + 1,
        totalPages: 0,
        isFirst,
        isLast: true,
        startIndex: currentStart,
        showSignatures: true,
        usedHeightPx: used,
        availableHeightPx: usableHeight(isFirst, true),
      });
    }

    const total = pages.length;
    pages.forEach((p, idx) => {
      p.pageNum = idx + 1;
      p.totalPages = total;
      p.isFirst = idx === 0;
      p.isLast = idx === total - 1;
    });
    return pages;
  }

  // placement === 'last': pack intermediate pages with simpleFooter, then ensure final page fits signatures cleanly
  interface DraftPage {
    items: T[];
    heights: number[];
    startIndex: number;
    isFirst: boolean;
  }

  const drafts: DraftPage[] = [];
  let curItems: T[] = [];
  let curHeights: number[] = [];
  let curStart = 0;
  let curUsed = 0;

  for (let i = 0; i < items.length; i++) {
    const isFirst = drafts.length === 0;
    const limit = usableHeight(isFirst, false);
    const h = getRowH(i);

    if (curItems.length > 0 && curUsed + h > limit) {
      drafts.push({
        items: curItems,
        heights: curHeights,
        startIndex: curStart,
        isFirst,
      });
      curItems = [items[i]];
      curHeights = [h];
      curStart = i;
      curUsed = h;
    } else {
      curItems.push(items[i]);
      curHeights.push(h);
      curUsed += h;
    }
  }

  if (curItems.length > 0) {
    drafts.push({
      items: curItems,
      heights: curHeights,
      startIndex: curStart,
      isFirst: drafts.length === 0,
    });
  }

  // Verify that the last page has enough vertical space left for the 3-column signature block.
  // If not, gracefully move trailing row(s) onto a fresh final page so signatures NEVER clip!
  const lastDraft = drafts[drafts.length - 1];
  const lastUsed = lastDraft.heights.reduce((sum, v) => sum + v, 0);
  const lastLimitWithSig = usableHeight(lastDraft.isFirst, true);

  if (lastUsed > lastLimitWithSig) {
    if (lastDraft.items.length > 1) {
      // Peel off trailing rows until remaining rows fit in normal page height OR move enough to let new last page fit with signatures
      const overflowItems: T[] = [];
      const overflowHeights: number[] = [];
      let remainingUsed = lastUsed;

      while (lastDraft.items.length > 1 && remainingUsed > lastLimitWithSig) {
        const poppedItem = lastDraft.items.pop()!;
        const poppedH = lastDraft.heights.pop()!;
        remainingUsed -= poppedH;
        overflowItems.unshift(poppedItem);
        overflowHeights.unshift(poppedH);
      }

      if (overflowItems.length > 0) {
        // Re-pack overflow items using the subsequent-page signature limit
        const subLimitWithSig = usableHeight(false, true);
        let ovIdx = 0;
        let startIdx = lastDraft.startIndex + lastDraft.items.length;
        while (ovIdx < overflowItems.length) {
          const chunkItems: T[] = [];
          const chunkHeights: number[] = [];
          let chunkUsed = 0;
          while (ovIdx < overflowItems.length) {
            const h = overflowHeights[ovIdx];
            if (chunkItems.length > 0 && chunkUsed + h > subLimitWithSig) break;
            chunkItems.push(overflowItems[ovIdx]);
            chunkHeights.push(h);
            chunkUsed += h;
            ovIdx++;
          }
          drafts.push({
            items: chunkItems,
            heights: chunkHeights,
            startIndex: startIdx,
            isFirst: false,
          });
          startIdx += chunkItems.length;
        }
      }
    } else {
      // Single giant row on the last page leaves no room for signatures -> place signatures cleanly on a trailing page
      drafts.push({
        items: [],
        heights: [],
        startIndex: lastDraft.startIndex + lastDraft.items.length,
        isFirst: false,
      });
    }
  }

  const total = drafts.length;
  return drafts.map((d, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === total - 1;
    const showSignatures = isLast;
    return {
      items: d.items,
      pageNum: idx + 1,
      totalPages: total,
      isFirst,
      isLast,
      startIndex: d.startIndex,
      showSignatures,
      usedHeightPx: d.heights.reduce((sum, v) => sum + v, 0),
      availableHeightPx: usableHeight(isFirst, showSignatures),
    };
  });
}
