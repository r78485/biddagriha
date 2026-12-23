import jsPDF from 'jspdf';
import { toJpeg, getFontEmbedCSS } from 'html-to-image';
import html2canvas from 'html2canvas';
import { Institution } from '../types';
import { toBengaliNumber } from './numberUtils';
import { savePdfWithFilePicker } from './pdfGenerator';

/**
 * ============================================================================
 * CCAM Document Engine (সহ-পাঠক্রমিক ডকুমেন্ট ইঞ্জিন)
 * ============================================================================
 * Uses the SAME rendering pipeline as the rest of Biddalok's official documents
 * (Testimonial, ID Card, HSP Stipend, Revenue Scholarship, Certificates):
 *
 *   1. Real HTML is laid out offscreen by the browser/Electron engine, which
 *      performs full OpenType (HarfBuzz) shaping of Bengali — যুক্তবর্ণ, রেফ,
 *      র-ফলা, য-ফলা and কার-চিহ্ন render exactly as on screen.
 *   2. The system Bengali font (`--font-bengali`, configured in System Font
 *      Settings) is used, so all modules share one typography system.
 *   3. Each A4 page is rasterised at 2x pixel ratio via html-to-image
 *      (html2canvas fallback), assembled with jsPDF, and saved through the
 *      shared `savePdfWithFilePicker` helper.
 *
 * Long tables are paginated by measuring real rendered row heights, with the
 * table header repeated and a compact continuation header on every page.
 * ============================================================================
 */

export type CcaDocOrientation = 'portrait' | 'landscape';
export type CcaDocAlign = 'left' | 'center' | 'right';

export interface CcaDocColumn {
  header: string;
  widthMm?: number;
  align?: CcaDocAlign;
  bold?: boolean;
}

export interface CcaDocTableBlock {
  kind: 'table';
  columns: CcaDocColumn[];
  rows: string[][];
  fontSizePt: number;
  headFill: string;
  minRowHeightMm?: number;
}

export interface CcaDocHeadingBlock {
  kind: 'heading';
  text: string;
}

export interface CcaDocSignatory {
  nameBn?: string;
  designationBn: string;
  signatureDataUrl?: string;
}

export interface CcaDocCertificateBlock {
  kind: 'certificate';
  isMerit: boolean;
  serialLine: string;
  chestLine: string;
  titleBn: string;
  eventLine: string;
  displayName: string;
  academicLine: string;
  achievementLine: string;
  issueDateLine: string;
  convener: CcaDocSignatory;
  headmaster: CcaDocSignatory;
}

export type CcaDocBlock = CcaDocTableBlock | CcaDocHeadingBlock | CcaDocCertificateBlock;

export interface CcaDocHeader {
  titleBn: string;
  subtitleBn?: string;
  metaRightBn?: string;
  extraMetaBn?: string;
}

export interface CcaDocument {
  orientation: CcaDocOrientation;
  institution?: Partial<Institution> | null;
  header?: CcaDocHeader;
  blocks: CcaDocBlock[];
  signatures?: {
    left: CcaDocSignatory;
    right: CcaDocSignatory;
    middle?: CcaDocSignatory;
  };
}

export interface CcaPdfGenerationOptions {
  /** Build the PDF bytes (for in-app preview) without saving a file. */
  skipDownload?: boolean;
  /** Build only the document model (no DOM rendering). Used by unit tests. */
  specOnly?: boolean;
}

export interface CcaPdfGenerationResult {
  filename: string;
  pdfBytes: Uint8Array;
  pageCount: number;
  document: CcaDocument;
  saved: boolean;
}

export function createCcaDocument(orientation: CcaDocOrientation): CcaDocument {
  return { orientation, blocks: [] };
}

/**
 * Flattens all human-readable text in a document model.
 * Used for relational-accuracy assertions in tests.
 */
export function collectCcaDocumentText(doc: CcaDocument): string {
  const parts: string[] = [];
  const inst = doc.institution;
  if (inst) parts.push(inst.nameBn || '', inst.name || '', inst.addressBn || inst.address || '');
  if (doc.header) {
    parts.push(
      doc.header.titleBn,
      doc.header.subtitleBn || '',
      doc.header.metaRightBn || '',
      doc.header.extraMetaBn || ''
    );
  }
  for (const block of doc.blocks) {
    if (block.kind === 'heading') parts.push(block.text);
    if (block.kind === 'table') {
      parts.push(block.columns.map((c) => c.header).join(' | '));
      block.rows.forEach((r) => parts.push(r.join(' | ')));
    }
    if (block.kind === 'certificate') {
      parts.push(
        block.serialLine,
        block.chestLine,
        block.titleBn,
        block.eventLine,
        block.displayName,
        block.academicLine,
        block.achievementLine,
        block.issueDateLine,
        block.convener.nameBn || '',
        block.convener.designationBn,
        block.headmaster.nameBn || '',
        block.headmaster.designationBn
      );
    }
  }
  if (doc.signatures) {
    const { left, right, middle } = doc.signatures;
    [left, middle, right].forEach((s) => {
      if (s) parts.push(s.nameBn || '', s.designationBn);
    });
  }
  return parts.filter(Boolean).join('\n');
}

// ----------------------------------------------------------------------------
// DOM rendering
// ----------------------------------------------------------------------------

const PAGE_SIZE_MM: Record<CcaDocOrientation, { w: number; h: number }> = {
  portrait: { w: 210, h: 297 },
  landscape: { w: 297, h: 210 },
};

const MARGIN_X_MM = 14;
const MARGIN_TOP_MM = 10;
const MARGIN_BOTTOM_MM = 15;
const BORDER_COLOR = '#cbd5e1';
const TEXT_COLOR = '#1e293b';
const PRIMARY = '#0f766e';

function resolveBengaliFontStack(): string {
  let configured = '';
  try {
    configured = getComputedStyle(document.documentElement)
      .getPropertyValue('--font-bengali')
      .trim();
  } catch {
    configured = '';
  }
  const base =
    configured ||
    "'Noto Serif Bengali', 'Kalpurush', 'SolaimanLipi', 'Noto Sans Bengali'";
  // System fallbacks guarantee correct shaping even if web fonts cannot be embedded.
  return `${base}, 'Nirmala UI', 'Vrinda', 'Shonar Bangla', serif`;
}

function primaryFontFamily(stack: string): string {
  const first = stack.split(',')[0]?.trim() || 'Noto Serif Bengali';
  return first.replace(/^["']|["']$/g, '');
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Partial<CSSStyleDeclaration> = {},
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  if (text !== undefined) node.textContent = text;
  return node;
}

function isUsableImage(src?: string): src is string {
  return !!src && (src.startsWith('data:image/') || /^(https?:|blob:|file:|\/)/.test(src));
}

function buildFullHeader(doc: CcaDocument): HTMLElement {
  const inst: Partial<Institution> = doc.institution || {};
  const header = doc.header!;
  const wrap = el('div', { flex: '0 0 auto', marginBottom: '3mm' });

  const nameBn = inst.nameBn || inst.name || 'প্রতিষ্ঠানের নাম নির্ধারিত নয়';
  const nameEn = inst.name && inst.name !== inst.nameBn ? inst.name.trim() : '';
  const address = inst.addressBn || inst.address || '';
  const codeParts: string[] = [];
  if (inst.eiin) codeParts.push(`EIIN: ${toBengaliNumber(inst.eiin)}`);
  if (inst.mpoCode) codeParts.push(`MPO: ${toBengaliNumber(inst.mpoCode)}`);
  if (inst.mobile) codeParts.push(`মোবাইল: ${toBengaliNumber(inst.mobile)}`);
  if (inst.email) codeParts.push(`ইমেইল: ${inst.email}`);

  const top = el('div', { display: 'flex', alignItems: 'center', gap: '4mm' });
  const logoSrc = inst.logo || inst.logoUrl;
  const logoBox = el('div', {
    width: '18mm',
    height: '18mm',
    flex: '0 0 18mm',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });
  if (isUsableImage(logoSrc)) {
    const img = el('img', { maxWidth: '18mm', maxHeight: '18mm', objectFit: 'contain' });
    img.src = logoSrc;
    img.alt = '';
    logoBox.appendChild(img);
  }
  top.appendChild(logoBox);

  const center = el('div', { flex: '1 1 auto', textAlign: 'center', lineHeight: '1.45' });
  center.appendChild(
    el('div', { fontSize: '15.5pt', fontWeight: '700', color: '#0f172a', lineHeight: '1.3' }, nameBn)
  );
  if (nameEn) center.appendChild(el('div', { fontSize: '9.5pt', color: '#334155' }, nameEn));
  if (address) center.appendChild(el('div', { fontSize: '9pt', color: '#475569' }, address));
  if (codeParts.length > 0) {
    center.appendChild(el('div', { fontSize: '8.5pt', color: '#475569' }, codeParts.join('   |   ')));
  }
  top.appendChild(center);
  top.appendChild(el('div', { width: '18mm', flex: '0 0 18mm' }));
  wrap.appendChild(top);

  wrap.appendChild(el('div', { borderTop: `0.6mm solid ${PRIMARY}`, marginTop: '2mm' }));
  wrap.appendChild(el('div', { borderTop: '0.2mm solid #14b8a6', marginTop: '0.8mm' }));

  wrap.appendChild(
    el(
      'div',
      {
        marginTop: '3mm',
        background: '#f0fdfa',
        border: '0.3mm solid #ccfbf1',
        borderRadius: '1.5mm',
        padding: '1.4mm 3mm',
        textAlign: 'center',
        fontSize: '12pt',
        fontWeight: '700',
        color: PRIMARY,
        lineHeight: '1.4',
      },
      header.titleBn
    )
  );

  if (header.subtitleBn || header.metaRightBn) {
    const meta = el('div', {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: '6mm',
      marginTop: '2mm',
      fontSize: '9pt',
      color: '#334155',
      lineHeight: '1.45',
    });
    meta.appendChild(el('div', { flex: '1 1 auto' }, header.subtitleBn || ''));
    if (header.metaRightBn) {
      meta.appendChild(el('div', { flex: '0 1 auto', textAlign: 'right' }, header.metaRightBn));
    }
    wrap.appendChild(meta);
  }
  if (header.extraMetaBn) {
    wrap.appendChild(
      el('div', { marginTop: '1mm', fontSize: '8.5pt', color: '#64748b', lineHeight: '1.45' }, header.extraMetaBn)
    );
  }
  return wrap;
}

function buildContinuationHeader(doc: CcaDocument, pageNo: number): HTMLElement {
  const inst: Partial<Institution> = doc.institution || {};
  const wrap = el('div', {
    flex: '0 0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '4mm',
    fontSize: '8.5pt',
    color: '#475569',
    borderBottom: `0.3mm solid ${BORDER_COLOR}`,
    paddingBottom: '1.5mm',
    marginBottom: '3mm',
    lineHeight: '1.4',
  });
  wrap.appendChild(el('div', { fontWeight: '700' }, inst.nameBn || inst.name || ''));
  wrap.appendChild(el('div', { textAlign: 'center', flex: '1 1 auto' }, doc.header?.titleBn || ''));
  wrap.appendChild(el('div', { fontSize: '8pt' }, `(চলমান - পৃষ্ঠা ${toBengaliNumber(pageNo)})`));
  return wrap;
}

interface RenderedPage {
  page: HTMLDivElement;
  content: HTMLDivElement;
  pageLabel?: HTMLSpanElement;
}

function createStandardPage(
  doc: CcaDocument,
  staging: HTMLElement,
  fontStack: string,
  pageIndex: number
): RenderedPage {
  const { w, h } = PAGE_SIZE_MM[doc.orientation];
  const page = el('div', {
    width: `${w}mm`,
    height: `${h}mm`,
    boxSizing: 'border-box',
    padding: `${MARGIN_TOP_MM}mm ${MARGIN_X_MM}mm ${MARGIN_BOTTOM_MM}mm`,
    position: 'relative',
    background: '#ffffff',
    color: TEXT_COLOR,
    fontFamily: fontStack,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  });

  if (doc.header) {
    page.appendChild(pageIndex === 0 ? buildFullHeader(doc) : buildContinuationHeader(doc, pageIndex + 1));
  }

  const content = el('div', { flex: '1 1 auto', minHeight: '0', overflow: 'hidden' });
  page.appendChild(content);

  const footer = el('div', {
    position: 'absolute',
    left: `${MARGIN_X_MM}mm`,
    right: `${MARGIN_X_MM}mm`,
    bottom: '6mm',
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '8pt',
    color: '#64748b',
  });
  footer.appendChild(
    el('span', {}, `প্রস্তুতের তারিখ: ${toBengaliNumber(new Date().toISOString().slice(0, 10))}`)
  );
  const pageLabel = el('span', {});
  footer.appendChild(pageLabel);
  page.appendChild(footer);

  staging.appendChild(page);
  return { page, content, pageLabel };
}

function overflows(content: HTMLElement): boolean {
  return content.scrollHeight > content.clientHeight + 1;
}

function buildTableShell(block: CcaDocTableBlock): { table: HTMLTableElement; tbody: HTMLTableSectionElement } {
  const totalDefined = block.columns.reduce((sum, c) => sum + (c.widthMm || 0), 0);
  const undefinedCount = block.columns.filter((c) => !c.widthMm).length;
  const allDefined = undefinedCount === 0 && totalDefined > 0;

  const table = el('table', {
    width: '100%',
    borderCollapse: 'collapse',
    tableLayout: allDefined ? 'fixed' : 'auto',
    fontSize: `${block.fontSizePt}pt`,
    lineHeight: '1.45',
    marginBottom: '3mm',
  });

  if (allDefined) {
    const colgroup = el('colgroup');
    block.columns.forEach((c) => {
      const col = el('col');
      col.style.width = `${((c.widthMm || 0) / totalDefined) * 100}%`;
      colgroup.appendChild(col);
    });
    table.appendChild(colgroup);
  }

  const thead = el('thead');
  const tr = el('tr');
  block.columns.forEach((c) => {
    tr.appendChild(
      el(
        'th',
        {
          background: block.headFill,
          color: '#ffffff',
          fontWeight: '700',
          padding: '1.5mm 1.6mm',
          border: `0.2mm solid ${BORDER_COLOR}`,
          textAlign: 'center',
          verticalAlign: 'middle',
          whiteSpace: 'pre-line',
        },
        c.header
      )
    );
  });
  thead.appendChild(tr);
  table.appendChild(thead);

  const tbody = el('tbody');
  table.appendChild(tbody);
  return { table, tbody };
}

function buildTableRow(block: CcaDocTableBlock, row: string[], rowIndex: number): HTMLTableRowElement {
  const tr = el('tr', { background: rowIndex % 2 === 1 ? '#f8fafc' : '#ffffff' });
  block.columns.forEach((c, colIdx) => {
    tr.appendChild(
      el(
        'td',
        {
          padding: '1.5mm 1.6mm',
          border: `0.2mm solid ${BORDER_COLOR}`,
          textAlign: c.align || 'left',
          verticalAlign: 'middle',
          fontWeight: c.bold ? '700' : '400',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          height: block.minRowHeightMm ? `${block.minRowHeightMm}mm` : undefined,
        },
        row[colIdx] ?? ''
      )
    );
  });
  return tr;
}

function buildSignatory(sig: CcaDocSignatory): HTMLElement {
  const box = el('div', { width: '58mm', textAlign: 'center', fontSize: '9pt', lineHeight: '1.45' });
  const sigArea = el('div', {
    height: '11mm',
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
  });
  if (sig.signatureDataUrl && sig.signatureDataUrl.startsWith('data:image/')) {
    const img = el('img', { maxHeight: '11mm', maxWidth: '40mm', objectFit: 'contain' });
    img.src = sig.signatureDataUrl;
    img.alt = '';
    sigArea.appendChild(img);
  }
  box.appendChild(sigArea);
  box.appendChild(el('div', { borderTop: '0.3mm solid #64748b', margin: '1mm 4mm 1mm' }));
  if (sig.nameBn) box.appendChild(el('div', { fontWeight: '700' }, sig.nameBn));
  box.appendChild(el('div', {}, sig.designationBn));
  return box;
}

function buildSignatureRow(doc: CcaDocument): HTMLElement {
  const sigs = doc.signatures!;
  const row = el('div', {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: '14mm',
    color: TEXT_COLOR,
  });
  row.appendChild(buildSignatory(sigs.left));
  if (sigs.middle) row.appendChild(buildSignatory(sigs.middle));
  row.appendChild(buildSignatory(sigs.right));
  return row;
}

function buildCertificatePage(block: CcaDocCertificateBlock, fontStack: string, institution?: Partial<Institution> | null): HTMLDivElement {
  const accent = block.isMerit ? '#b45309' : PRIMARY;
  const inst: Partial<Institution> = institution || {};
  const page = el('div', {
    width: '297mm',
    height: '210mm',
    position: 'relative',
    background: '#ffffff',
    color: TEXT_COLOR,
    fontFamily: fontStack,
    overflow: 'hidden',
    boxSizing: 'border-box',
  });

  page.appendChild(el('div', { position: 'absolute', inset: '10mm', border: `1.6mm solid ${accent}` }));
  page.appendChild(el('div', { position: 'absolute', inset: '13mm', border: '0.4mm solid #0f172a' }));
  const corner = (pos: Partial<CSSStyleDeclaration>) =>
    page.appendChild(el('div', { position: 'absolute', width: '9mm', height: '9mm', ...pos }));
  corner({ top: '15mm', left: '15mm', borderTop: `0.8mm solid ${accent}`, borderLeft: `0.8mm solid ${accent}` });
  corner({ top: '15mm', right: '15mm', borderTop: `0.8mm solid ${accent}`, borderRight: `0.8mm solid ${accent}` });
  corner({ bottom: '15mm', left: '15mm', borderBottom: `0.8mm solid ${accent}`, borderLeft: `0.8mm solid ${accent}` });
  corner({ bottom: '15mm', right: '15mm', borderBottom: `0.8mm solid ${accent}`, borderRight: `0.8mm solid ${accent}` });

  const topRow = el('div', {
    position: 'absolute',
    top: '18mm',
    left: '22mm',
    right: '22mm',
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '9.5pt',
    color: '#475569',
  });
  topRow.appendChild(el('span', {}, block.serialLine));
  topRow.appendChild(el('span', {}, block.chestLine));
  page.appendChild(topRow);

  const body = el('div', {
    position: 'absolute',
    top: '24mm',
    left: '24mm',
    right: '24mm',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    lineHeight: '1.45',
  });
  const logoSrc = inst.logo || inst.logoUrl;
  if (isUsableImage(logoSrc)) {
    const img = el('img', { maxWidth: '20mm', maxHeight: '20mm', objectFit: 'contain', marginBottom: '2mm' });
    img.src = logoSrc;
    img.alt = '';
    body.appendChild(img);
  }
  body.appendChild(
    el('div', { fontSize: '18pt', fontWeight: '700', color: '#0f172a' }, inst.nameBn || inst.name || '')
  );
  const addrLine = [
    inst.addressBn || inst.address || '',
    inst.eiin ? `EIIN: ${toBengaliNumber(inst.eiin)}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (addrLine) body.appendChild(el('div', { fontSize: '10.5pt', color: '#475569' }, addrLine));

  body.appendChild(
    el(
      'div',
      {
        marginTop: '4mm',
        background: accent,
        color: '#ffffff',
        fontSize: '13.5pt',
        fontWeight: '700',
        borderRadius: '2.5mm',
        padding: '1.6mm 9mm',
      },
      block.titleBn
    )
  );
  body.appendChild(
    el('div', { marginTop: '5mm', fontSize: '13pt', fontWeight: '700', color: '#065f46' }, block.eventLine)
  );
  body.appendChild(el('div', { marginTop: '3mm', fontSize: '11.5pt' }, 'এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,'));
  body.appendChild(
    el('div', { marginTop: '2mm', fontSize: '16pt', fontWeight: '700', color: '#0f172a' }, block.displayName)
  );
  body.appendChild(el('div', { marginTop: '1.5mm', fontSize: '11.5pt', color: '#334155' }, block.academicLine));
  body.appendChild(
    el('div', { marginTop: '3mm', fontSize: '12.5pt', fontWeight: '700', color: accent }, block.achievementLine)
  );
  body.appendChild(
    el(
      'div',
      { marginTop: '2mm', fontSize: '10.5pt', color: '#475569' },
      'আমরা তার উজ্জ্বল ভবিষ্যৎ, সুস্বাস্থ্য ও সর্বাঙ্গীণ সাফল্য কামনা করি।'
    )
  );
  page.appendChild(body);

  const sigRow = el('div', {
    position: 'absolute',
    left: '24mm',
    right: '24mm',
    bottom: '20mm',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  });
  sigRow.appendChild(
    el('div', { width: '58mm', textAlign: 'center', fontSize: '9.5pt', color: '#334155' }, block.issueDateLine)
  );
  sigRow.appendChild(buildSignatory(block.convener));
  sigRow.appendChild(buildSignatory(block.headmaster));
  page.appendChild(sigRow);

  return page;
}

function layoutDocumentPages(doc: CcaDocument, staging: HTMLElement, fontStack: string): HTMLDivElement[] {
  const pages: RenderedPage[] = [];
  const certificatePages: HTMLDivElement[] = [];
  let current: RenderedPage | null = null;

  const newPage = (): RenderedPage => {
    current = createStandardPage(doc, staging, fontStack, pages.length);
    pages.push(current);
    return current;
  };
  const ensurePage = (): RenderedPage => current || newPage();

  /** Appends a non-splittable element, moving it to a fresh page when it does not fit. */
  const placeBlock = (node: HTMLElement) => {
    const pg = ensurePage();
    pg.content.appendChild(node);
    if (overflows(pg.content) && pg.content.childElementCount > 1) {
      pg.content.removeChild(node);
      newPage().content.appendChild(node);
    }
  };

  for (const block of doc.blocks) {
    if (block.kind === 'certificate') {
      const certPage = buildCertificatePage(block, fontStack, doc.institution);
      staging.appendChild(certPage);
      certificatePages.push(certPage);
      continue;
    }

    if (block.kind === 'heading') {
      placeBlock(
        el(
          'div',
          { fontSize: '10.5pt', fontWeight: '700', color: PRIMARY, margin: '2mm 0 1.5mm', lineHeight: '1.4' },
          block.text
        )
      );
      continue;
    }

    // Table block: paginate row by row using real rendered heights.
    let pg = ensurePage();
    let shell = buildTableShell(block);
    pg.content.appendChild(shell.table);
    if (overflows(pg.content) && pg.content.childElementCount > 1) {
      pg.content.removeChild(shell.table);
      pg = newPage();
      pg.content.appendChild(shell.table);
    }

    block.rows.forEach((row, rowIdx) => {
      const tr = buildTableRow(block, row, rowIdx);
      shell.tbody.appendChild(tr);
      if (overflows(pg.content) && shell.tbody.childElementCount > 1) {
        shell.tbody.removeChild(tr);
        pg = newPage();
        shell = buildTableShell(block);
        pg.content.appendChild(shell.table);
        shell.tbody.appendChild(tr);
      }
    });
  }

  if (doc.signatures) {
    placeBlock(buildSignatureRow(doc));
  }

  const total = pages.length;
  pages.forEach((p, idx) => {
    if (p.pageLabel) {
      p.pageLabel.textContent = `পৃষ্ঠা ${toBengaliNumber(idx + 1)} / ${toBengaliNumber(total)}`;
    }
  });

  return [...pages.map((p) => p.page), ...certificatePages];
}

async function waitForFonts(fontStack: string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const family = primaryFontFamily(fontStack);
  try {
    await Promise.all([
      document.fonts.load(`400 12pt "${family}"`, 'সহ-পাঠক্রমিক কার্যক্রম'),
      document.fonts.load(`700 12pt "${family}"`, 'সহ-পাঠক্রমিক কার্যক্রম'),
    ]);
  } catch {
    // Fall back to whatever is available
  }
  try {
    await document.fonts.ready;
  } catch {
    // ignore
  }
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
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

async function capturePage(page: HTMLElement, fontEmbedCSS: string | null): Promise<string> {
  try {
    return await toJpeg(page, {
      quality: 0.95,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
      ...(fontEmbedCSS !== null ? { fontEmbedCSS } : { skipFonts: true }),
    });
  } catch (primaryError) {
    console.warn('[CCAM PDF] html-to-image failed, using html2canvas fallback:', primaryError);
    const canvas = await html2canvas(page, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });
    return canvas.toDataURL('image/jpeg', 0.95);
  }
}

/**
 * Sanitizes a filename for safe cross-platform saving.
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
 * Renders a CCAM document model into an A4 PDF using the shared
 * HTML → image → jsPDF pipeline, then saves it via the shared file picker.
 */
export async function renderCcaDocumentToPdf(
  doc: CcaDocument,
  rawFilename: string,
  options?: CcaPdfGenerationOptions
): Promise<CcaPdfGenerationResult> {
  const filename = sanitizePdfFilename(rawFilename);

  if (options?.specOnly || typeof document === 'undefined') {
    return { filename, pdfBytes: new Uint8Array(), pageCount: 0, document: doc, saved: false };
  }

  const fontStack = resolveBengaliFontStack();
  await waitForFonts(fontStack);

  const staging = el('div', {
    position: 'fixed',
    left: '0',
    top: '0',
    zIndex: '-99999',
    opacity: '0',
    pointerEvents: 'none',
    background: '#ffffff',
  });
  staging.setAttribute('aria-hidden', 'true');
  staging.id = `cca-pdf-staging-${Date.now()}`;
  document.body.appendChild(staging);

  try {
    const pageEls = layoutDocumentPages(doc, staging, fontStack);
    await waitForImages(staging);
    await new Promise((r) => setTimeout(r, 60));

    let fontEmbedCSS: string | null = null;
    try {
      fontEmbedCSS = pageEls.length > 0 ? await getFontEmbedCSS(pageEls[0]) : null;
    } catch (err) {
      console.warn('[CCAM PDF] Web font embedding unavailable, using system Bengali font:', err);
      fontEmbedCSS = null;
    }

    const { w, h } = PAGE_SIZE_MM[doc.orientation];
    const pdf = new jsPDF({ orientation: doc.orientation, unit: 'mm', format: 'a4', compress: true });

    for (let i = 0; i < pageEls.length; i++) {
      const pageEl = pageEls[i];
      const isCertificate = pageEl.style.width === '297mm' && doc.orientation === 'portrait';
      const imgData = await capturePage(pageEl, fontEmbedCSS);
      if (i > 0) pdf.addPage('a4', isCertificate ? 'landscape' : doc.orientation);
      pdf.addImage(imgData, 'JPEG', 0, 0, isCertificate ? 297 : w, isCertificate ? 210 : h, undefined, 'FAST');
    }

    const pdfBytes = new Uint8Array(pdf.output('arraybuffer'));
    const saved = options?.skipDownload ? false : await savePdfWithFilePicker(pdf, filename);

    return { filename, pdfBytes, pageCount: pageEls.length, document: doc, saved };
  } finally {
    if (staging.parentNode) staging.parentNode.removeChild(staging);
  }
}
