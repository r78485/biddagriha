import jsPDF from 'jspdf';
import { toJpeg } from 'html-to-image';
import { buildEmbeddedFontCssForPdf, getActiveSystemFontFamilies } from './fontLoader';

/**
 * Triggers safe browser download of a generated jsPDF object
 * with prompt for save location if File System Access API is available.
 */
export async function savePdfWithFilePicker(pdf: jsPDF, filename: string): Promise<boolean> {
  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const blob = pdf.output('blob');

  // 1. Try File System Access API (Prompts user for save location & folder)
  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: cleanFilename,
        types: [{
          description: 'PDF Document (*.pdf)',
          accept: { 'application/pdf': ['.pdf'] }
        }]
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    } catch (err: any) {
      if (err.name === 'AbortError') {
        // User voluntarily cancelled the picker
        return false;
      }
      console.warn('showSaveFilePicker failed or restricted in environment, falling back to download:', err);
    }
  }

  // 2. Fallback to standard anchor download
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = cleanFilename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 2000);
    return true;
  } catch (downloadError) {
    console.warn('Anchor download failed, trying pdf.save:', downloadError);
    pdf.save(cleanFilename);
    return true;
  }
}

function triggerPdfDownload(pdf: jsPDF, filename: string): void {
  savePdfWithFilePicker(pdf, filename).catch(() => {
    pdf.save(filename);
  });
}

export interface PdfExportOptions {
  orientation?: 'portrait' | 'landscape';
}

/**
 * Generates and triggers download of a single student certificate PDF.
 * Uses html-to-image which natively supports all modern CSS color models
 * including OKLCH, Display-P3, and custom properties.
 */
export async function downloadCertificatePDF(
  element: HTMLElement, 
  filename: string = 'Certificate.pdf',
  options?: PdfExportOptions
): Promise<void> {
  if (!element) {
    throw new Error('Element to capture was not provided.');
  }

  const isLandscape = options?.orientation === 'landscape';
  const targetW = isLandscape ? 1123 : 794;
  const targetH = isLandscape ? 794 : 1123;
  const pageW_mm = isLandscape ? 297 : 210;
  const pageH_mm = isLandscape ? 210 : 297;

  // 1. Wait for web fonts to load
  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn('Font loading check timed out:', e);
    }
  }

  // 2. Create an isolated staging container for clean capture
  const staging = document.createElement('div');
  staging.id = 'pdf-staging-sandbox-' + Date.now();
  staging.style.position = 'fixed';
  staging.style.top = '0px';
  staging.style.left = '0px';
  staging.style.width = `${targetW}px`;
  staging.style.minHeight = `${targetH}px`;
  staging.style.zIndex = '-99999';
  staging.style.opacity = '0.01';
  staging.style.pointerEvents = 'none';
  staging.style.overflow = 'hidden';
  staging.style.background = '#ffffff';
  document.body.appendChild(staging);

  try {
    // Clone and reset transforms
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none';
    clone.style.transformOrigin = 'top left';
    clone.style.margin = '0';
    clone.style.position = 'relative';
    clone.style.top = '0';
    clone.style.left = '0';
    clone.style.width = `${targetW}px`;
    clone.style.minHeight = `${targetH}px`;
    clone.style.boxSizing = 'border-box';
    clone.style.visibility = 'visible';
    clone.style.opacity = '1';

    staging.appendChild(clone);
    await new Promise((r) => setTimeout(r, 60));

    // Render using html-to-image (supports OKLCH, web fonts, and modern CSS)
    const imgData = await toJpeg(clone, {
      quality: 0.98,
      pixelRatio: 2.0, // High-definition 300 DPI equivalent
      backgroundColor: '#ffffff',
      cacheBust: true,
      skipFonts: true,
      fontEmbedCSS: '',
      width: targetW,
      height: targetH,
    });

    // Generate A4 PDF
    const pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    pdf.addImage(imgData, 'JPEG', 0, 0, pageW_mm, pageH_mm, undefined, 'FAST');
    triggerPdfDownload(pdf, filename);
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  } finally {
    if (staging && staging.parentNode) {
      staging.parentNode.removeChild(staging);
    }
  }
}

/**
 * Generates a combined multi-page PDF for multiple student certificates.
 */
export async function downloadBulkCertificatesPDF(
  elements: HTMLElement[],
  combinedFilename: string = 'Bulk_Certificates.pdf',
  onProgress?: (current: number, total: number) => void,
  options?: PdfExportOptions
): Promise<void> {
  if (!elements || elements.length === 0) {
    throw new Error('No certificate elements provided for bulk export.');
  }

  const isLandscape = options?.orientation === 'landscape';
  const targetW = isLandscape ? 1123 : 794;
  const targetH = isLandscape ? 794 : 1123;
  const pageW_mm = isLandscape ? 297 : 210;
  const pageH_mm = isLandscape ? 210 : 297;

  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn('Font loading check timed out:', e);
    }
  }

  const staging = document.createElement('div');
  staging.id = 'bulk-pdf-staging-' + Date.now();
  staging.style.position = 'fixed';
  staging.style.top = '0px';
  staging.style.left = '0px';
  staging.style.width = `${targetW}px`;
  staging.style.minHeight = `${targetH}px`;
  staging.style.zIndex = '-99999';
  staging.style.opacity = '0.01';
  staging.style.pointerEvents = 'none';
  staging.style.overflow = 'hidden';
  staging.style.background = '#ffffff';
  document.body.appendChild(staging);

  try {
    const pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let i = 0; i < elements.length; i++) {
      if (i > 0) {
        pdf.addPage('a4', isLandscape ? 'landscape' : 'portrait');
      }
      if (onProgress) {
        onProgress(i + 1, elements.length);
      }

      staging.innerHTML = '';
      const originalEl = elements[i];
      const clone = originalEl.cloneNode(true) as HTMLElement;
      
      clone.style.transform = 'none';
      clone.style.transformOrigin = 'top left';
      clone.style.margin = '0';
      clone.style.position = 'relative';
      clone.style.top = '0';
      clone.style.left = '0';
      clone.style.width = `${targetW}px`;
      clone.style.minHeight = `${targetH}px`;
      clone.style.boxSizing = 'border-box';
      clone.style.visibility = 'visible';
      clone.style.opacity = '1';

      staging.appendChild(clone);
      await new Promise((r) => setTimeout(r, 40));

      const imgData = await toJpeg(clone, {
        quality: 0.95,
        pixelRatio: 1.8,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
        fontEmbedCSS: '',
        width: targetW,
        height: targetH,
      });

      pdf.addImage(imgData, 'JPEG', 0, 0, pageW_mm, pageH_mm, undefined, 'FAST');
    }

    triggerPdfDownload(pdf, combinedFilename);
  } catch (error) {
    console.error('Error generating bulk PDF:', error);
    throw error;
  } finally {
    if (staging && staging.parentNode) {
      staging.parentNode.removeChild(staging);
    }
  }
}

export type PdfPaperFormat = 'a4' | 'legal' | 'a3';

export interface PaperDimensions {
  widthMm: number;
  heightMm: number;
  targetWidthPx: number;
  targetHeightPx: number;
}

/**
 * Exact paper geometry in millimeters and 96-DPI equivalent CSS pixels.
 * A4: 210 x 297 mm | Legal: 215.9 x 355.6 mm | A3: 297 x 420 mm
 */
export function getPaperDimensions(
  format: PdfPaperFormat = 'a4',
  orientation: 'portrait' | 'landscape' = 'portrait'
): PaperDimensions {
  const isLandscape = orientation === 'landscape';
  let shortMm = 210;
  let longMm = 297;

  if (format === 'legal') {
    shortMm = 215.9;
    longMm = 355.6;
  } else if (format === 'a3') {
    shortMm = 297;
    longMm = 420;
  }

  const widthMm = isLandscape ? longMm : shortMm;
  const heightMm = isLandscape ? shortMm : longMm;

  return {
    widthMm,
    heightMm,
    targetWidthPx: Math.round(widthMm * 3.7795275591),
    targetHeightPx: Math.round(heightMm * 3.7795275591)
  };
}

export interface MultiPageExportOptions {
  orientation?: 'portrait' | 'landscape';
  format?: PdfPaperFormat;
  onProgress?: (current: number, total: number) => void;
}

/**
 * Generates a high-resolution multi-page PDF where each page element is captured cleanly.
 * Supports A4, Legal, and A3 in both Portrait and Landscape orientations,
 * guaranteeing repeating headers across all pages and prompting user for save location.
 */
export async function downloadMultiPageDocumentPDF(
  pageElements: HTMLElement[],
  filename: string = 'Document.pdf',
  options?: MultiPageExportOptions
): Promise<boolean> {
  if (!pageElements || pageElements.length === 0) {
    throw new Error('No page elements provided for multi-page export.');
  }

  const orientation = options?.orientation === 'portrait' ? 'portrait' : 'landscape';
  const format: PdfPaperFormat = options?.format || 'a4';
  const { widthMm: pageW_mm, heightMm: pageH_mm, targetWidthPx: targetW, targetHeightPx: targetH } =
    getPaperDimensions(format, orientation);

  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn('Font loading check timed out:', e);
    }
  }

  const staging = document.createElement('div');
  staging.id = 'multipage-pdf-staging-' + Date.now();
  staging.style.position = 'fixed';
  staging.style.top = '0px';
  staging.style.left = '0px';
  staging.style.width = `${targetW}px`;
  staging.style.height = `${targetH}px`;
  staging.style.zIndex = '-99999';
  staging.style.opacity = '0.01';
  staging.style.pointerEvents = 'none';
  staging.style.overflow = 'hidden';
  staging.style.background = '#ffffff';
  document.body.appendChild(staging);

  try {
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format,
      compress: true,
    });

    for (let i = 0; i < pageElements.length; i++) {
      if (i > 0) {
        pdf.addPage(format, orientation);
      }
      if (options?.onProgress) {
        options.onProgress(i + 1, pageElements.length);
      }

      staging.innerHTML = '';
      const originalEl = pageElements[i];
      const clone = originalEl.cloneNode(true) as HTMLElement;

      clone.style.transform = 'none';
      clone.style.transformOrigin = 'top left';
      clone.style.margin = '0';
      clone.style.position = 'relative';
      clone.style.top = '0';
      clone.style.left = '0';
      clone.style.width = `${targetW}px`;
      clone.style.minHeight = `${targetH}px`;
      clone.style.height = 'auto';
      clone.style.overflow = 'visible';
      clone.style.boxSizing = 'border-box';
      clone.style.visibility = 'visible';
      clone.style.opacity = '1';

      staging.style.height = 'auto';
      staging.style.overflow = 'visible';
      staging.appendChild(clone);
      await new Promise((r) => setTimeout(r, 50));

      const measuredH = Math.ceil(clone.scrollHeight);
      const captureH = measuredH > targetH + 2 ? measuredH : targetH;
      if (captureH === targetH) {
        clone.style.height = `${targetH}px`;
      }

      const imgData = await toJpeg(clone, {
        quality: 0.96,
        pixelRatio: 1.8,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
        fontEmbedCSS: '',
        width: targetW,
        height: captureH,
      });

      if (captureH > targetH) {
        const scale = targetH / captureH;
        const drawW_mm = pageW_mm * scale;
        const offsetX_mm = (pageW_mm - drawW_mm) / 2;
        pdf.addImage(imgData, 'JPEG', offsetX_mm, 0, drawW_mm, pageH_mm, undefined, 'FAST');
      } else {
        pdf.addImage(imgData, 'JPEG', 0, 0, pageW_mm, pageH_mm, undefined, 'FAST');
      }
    }

    return await savePdfWithFilePicker(pdf, filename);
  } catch (error) {
    console.error('Error generating multi-page document PDF:', error);
    throw error;
  } finally {
    if (staging && staging.parentNode) {
      staging.parentNode.removeChild(staging);
    }
  }
}

export interface ExamReportPdfOptions {
  orientation?: 'portrait' | 'landscape';
  format?: PdfPaperFormat;
  fitSinglePage?: boolean;
  onProgress?: (current: number, total: number) => void;
}

/**
 * Prepares a cloned DOM tree for clean PDF rendering by:
 * 1. Removing screen-only elements (.print:hidden, .print-hidden-bar, .no-pdf)
 * 2. Unhiding print-only headers/footers (.hidden.print:block, .hidden.print:flex, etc.)
 * 3. Expanding scrollable containers so full tables and lists are captured without clipping
 * 4. Converting visible <select> inputs into clean text labels
 */
function prepareCloneForPdfCapture(clone: HTMLElement, targetW: number, preserveSheetPadding = false): void {
  clone.classList.remove('hidden');
  if (!preserveSheetPadding) {
    clone.style.display = 'block';
  }
  clone.style.transform = 'none';
  clone.style.transformOrigin = 'top left';
  clone.style.margin = '0';
  clone.style.position = 'relative';
  clone.style.top = '0';
  clone.style.left = '0';
  clone.style.width = `${targetW}px`;
  clone.style.maxWidth = `${targetW}px`;
  clone.style.height = 'auto';
  clone.style.minHeight = '0';
  clone.style.maxHeight = 'none';
  clone.style.overflow = 'visible';
  clone.style.boxSizing = 'border-box';
  clone.style.visibility = 'visible';
  clone.style.opacity = '1';
  clone.style.backgroundColor = '#ffffff';
  if (!preserveSheetPadding) {
    clone.style.padding = '20px 24px';
  }

  const allNodes = Array.from(clone.querySelectorAll('*')) as HTMLElement[];
  for (const el of allNodes) {
    if (!el.isConnected) continue;
    const cls = typeof el.className === 'string' ? el.className : '';

    // 1. Remove screen-only controls
    if (
      cls.includes('print:hidden') ||
      cls.includes('print-hidden-bar') ||
      cls.includes('no-pdf')
    ) {
      el.remove();
      continue;
    }

    // 2. Unhide print-only sections (official letterheads, signature footers, print badges)
    if (el.classList.contains('hidden')) {
      if (
        cls.includes('print:block') ||
        cls.includes('print:flex') ||
        cls.includes('print:inline-block') ||
        cls.includes('print:inline') ||
        cls.includes('print:grid') ||
        cls.includes('print:table')
      ) {
        el.classList.remove('hidden');
        if (cls.includes('print:flex')) {
          el.style.display = 'flex';
        } else if (cls.includes('print:inline-block')) {
          el.style.display = 'inline-block';
        } else if (cls.includes('print:inline')) {
          el.style.display = 'inline';
        } else if (cls.includes('print:grid')) {
          el.style.display = 'grid';
        } else {
          el.style.display = 'block';
        }
      }
    }

    // 3. Apply print-specific color/background overrides if present (e.g. Grand Total footer)
    if (cls.includes('print:bg-slate-200')) {
      el.style.backgroundColor = '#e2e8f0';
    }
    if (cls.includes('print:text-slate-900')) {
      el.style.color = '#0f172a';
    }

    // 4. Expand scroll containers & disable sticky positioning so headers/footers don't overlap rows
    if (
      !el.dataset.keepOverflow &&
      (cls.includes('overflow-auto') ||
        cls.includes('overflow-y-auto') ||
        cls.includes('overflow-x-auto') ||
        cls.includes('overflow-hidden'))
    ) {
      el.style.overflow = 'visible';
      el.style.overflowX = 'visible';
      el.style.overflowY = 'visible';
      el.style.maxHeight = 'none';
      el.style.height = 'auto';
    }

    if (el.classList.contains('sticky')) {
      el.style.position = 'static';
    }

    // 5. Replace visible <select> elements with clean text spans
    if (el.tagName === 'SELECT') {
      const selectEl = el as HTMLSelectElement;
      const selectedOption = selectEl.options[selectEl.selectedIndex];
      const span = document.createElement('span');
      span.textContent = selectedOption ? selectedOption.text : selectEl.value;
      span.style.fontWeight = '600';
      span.style.fontSize = '11px';
      span.style.color = '#0f172a';
      el.replaceWith(span);
    }
  }
}

/**
 * Universal high-resolution PDF exporter for Examination Module reports, tables, cards, and registers.
 * Supports:
 * - A4, Legal, and A3 paper formats in Portrait or Landscape orientation
 * - Explicit page sheets (.pdf-page-sheet) for multi-page reports with repeating headers & footers
 * - Automatic multi-page vertical slicing for long single-container tables
 * - Single-page proportional fitting (fitSinglePage) for Progress Reports & Certificates
 */
export async function downloadExamReportPDF(
  element: HTMLElement | null,
  filename: string = 'Exam_Report.pdf',
  options?: ExamReportPdfOptions
): Promise<boolean> {
  if (!element) {
    throw new Error('Report element not found for PDF generation.');
  }

  const orientation = options?.orientation === 'landscape' ? 'landscape' : 'portrait';
  const format: PdfPaperFormat = options?.format || 'a4';
  const { widthMm: pageW_mm, heightMm: pageH_mm, targetWidthPx: targetW, targetHeightPx: targetH } =
    getPaperDimensions(format, orientation);

  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font wait timeout
    }
  }

  const embeddedFontCss = await buildEmbeddedFontCssForPdf();
  const activeFontStack = getActiveSystemFontFamilies().cssFontStack;

  // Check if the element contains explicit pre-paginated sheet nodes (.pdf-page-sheet)
  const explicitSheets = Array.from(element.querySelectorAll('.pdf-page-sheet')) as HTMLElement[];
  if (explicitSheets.length > 0) {
    const staging = document.createElement('div');
    staging.id = 'exam-sheets-pdf-staging-' + Date.now();
    staging.style.position = 'fixed';
    staging.style.top = '0px';
    staging.style.left = '0px';
    staging.style.width = `${targetW}px`;
    staging.style.minHeight = `${targetH}px`;
    staging.style.zIndex = '-99999';
    staging.style.opacity = '0.01';
    staging.style.pointerEvents = 'none';
    staging.style.overflow = 'visible';
    staging.style.background = '#ffffff';
    staging.style.fontFamily = activeFontStack;
    document.body.appendChild(staging);

    try {
      const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format,
        compress: true,
      });

      const pixelRatio = format === 'a3' ? 1.55 : 1.85;

      for (let i = 0; i < explicitSheets.length; i++) {
        if (i > 0) {
          pdf.addPage(format, orientation);
        }
        if (options?.onProgress) {
          options.onProgress(i + 1, explicitSheets.length);
        }

        staging.innerHTML = '';
        const sourceSheet = explicitSheets[i];
        const isExactSheet = sourceSheet.dataset.exactSheet === 'true';
        const clone = sourceSheet.cloneNode(true) as HTMLElement;
        prepareCloneForPdfCapture(clone, targetW, isExactSheet);
        clone.style.fontFamily = activeFontStack;
        if (isExactSheet) {
          clone.style.display = 'flex';
          clone.style.flexDirection = 'column';
          clone.style.minHeight = `${targetH}px`;
          clone.style.boxShadow = 'none';
          clone.style.borderRadius = '0';
        } else {
          clone.style.minHeight = `${targetH}px`;
        }
        staging.appendChild(clone);

        await new Promise((r) => setTimeout(r, 45));

        const capturedHeight = Math.max(targetH, clone.scrollHeight);
        const imgData = await toJpeg(clone, {
          quality: 0.96,
          pixelRatio,
          backgroundColor: '#ffffff',
          cacheBust: true,
          skipFonts: !embeddedFontCss,
          fontEmbedCSS: embeddedFontCss,
          width: targetW,
          height: capturedHeight,
        });

        // Fit proportionally inside the physical page without clipping
        const aspectScale = Math.min(pageW_mm / targetW, pageH_mm / capturedHeight);
        const drawW = targetW * aspectScale;
        const drawH = capturedHeight * aspectScale;
        const offsetX = (pageW_mm - drawW) / 2;
        const offsetY = 0;

        pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
      }

      return await savePdfWithFilePicker(pdf, filename);
    } finally {
      if (staging.parentNode) {
        staging.parentNode.removeChild(staging);
      }
    }
  }

  // Standard or Multi-Page Table / Document Capture
  const staging = document.createElement('div');
  staging.id = 'exam-doc-pdf-staging-' + Date.now();
  staging.style.position = 'fixed';
  staging.style.top = '0px';
  staging.style.left = '0px';
  staging.style.width = `${targetW}px`;
  staging.style.zIndex = '-99999';
  staging.style.opacity = '0.01';
  staging.style.pointerEvents = 'none';
  staging.style.overflow = 'visible';
  staging.style.background = '#ffffff';
  staging.style.fontFamily = activeFontStack;
  document.body.appendChild(staging);

  try {
    const isExactSheet = element.dataset.exactSheet === 'true';
    const clone = element.cloneNode(true) as HTMLElement;
    prepareCloneForPdfCapture(clone, targetW, isExactSheet);
    clone.style.fontFamily = activeFontStack;
    staging.appendChild(clone);

    await new Promise((r) => setTimeout(r, 60));

    const contentHeight = Math.max(clone.scrollHeight, clone.offsetHeight, 400);
    const pixelRatio = format === 'a3' ? 1.55 : 1.85;

    const fullImgData = await toJpeg(clone, {
      quality: 0.96,
      pixelRatio,
      backgroundColor: '#ffffff',
      cacheBust: true,
      skipFonts: !embeddedFontCss,
      fontEmbedCSS: embeddedFontCss,
      width: targetW,
      height: contentHeight,
    });

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format,
      compress: true,
    });

    // If it fits on a single page (or fitSinglePage is requested)
    if (options?.fitSinglePage || contentHeight <= targetH * 1.08) {
      if (options?.onProgress) options.onProgress(1, 1);
      const scale = Math.min(pageW_mm / targetW, pageH_mm / contentHeight);
      const drawW = targetW * scale;
      const drawH = contentHeight * scale;
      const offsetX = (pageW_mm - drawW) / 2;
      pdf.addImage(fullImgData, 'JPEG', offsetX, 0, drawW, drawH, undefined, 'FAST');
      return await savePdfWithFilePicker(pdf, filename);
    }

    // Multi-page vertical slicing for long tables/reports
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (e) => reject(e);
      img.src = fullImgData;
    });

    const sliceHeightPx = Math.floor(targetH * pixelRatio);
    const totalPages = Math.max(1, Math.ceil(img.height / sliceHeightPx));

    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = sliceHeightPx;
    const ctx = canvas.getContext('2d');

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (pageIdx > 0) {
        pdf.addPage(format, orientation);
      }
      if (options?.onProgress) {
        options.onProgress(pageIdx + 1, totalPages);
      }

      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const srcY = pageIdx * sliceHeightPx;
        const srcH = Math.min(sliceHeightPx, img.height - srcY);

        ctx.drawImage(
          img,
          0,
          srcY,
          img.width,
          srcH,
          0,
          0,
          img.width,
          srcH
        );

        const pageDataUrl = canvas.toDataURL('image/jpeg', 0.95);
        pdf.addImage(pageDataUrl, 'JPEG', 0, 0, pageW_mm, pageH_mm, undefined, 'FAST');
      }
    }

    return await savePdfWithFilePicker(pdf, filename);
  } catch (error) {
    console.error('Error generating exam report PDF:', error);
    throw error;
  } finally {
    if (staging.parentNode) {
      staging.parentNode.removeChild(staging);
    }
  }
}


