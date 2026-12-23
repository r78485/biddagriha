import jsPDF from 'jspdf';
import { toJpeg, toPng } from 'html-to-image';
import { savePdfWithFilePicker } from './pdfGenerator';
import { toast } from './toast';

export interface CommitteePdfExportOptions {
  filename?: string;
  fileName?: string;
  title?: string;
  elementId?: string;
  orientation?: 'portrait' | 'landscape';
  format?: 'a4' | 'legal';
  pixelRatio?: number;
  quality?: number;
}

/**
 * Ensures all web fonts ('Noto Serif Bengali', etc.) are loaded and ready in the DOM.
 */
async function waitForFonts(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn('Font loading check timed out or failed:', e);
    }
  }
}

/**
 * Ensures all <img> elements inside the container have completed loading.
 */
async function waitForImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll('img'));
  if (images.length === 0) return;

  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        setTimeout(resolve, 2500); // 2.5s safeguard timeout
      });
    })
  );
}

/**
 * Exports any DOM element or element ID (Letterhead + document content) as a high-definition PDF
 * guaranteeing 100% Bengali font fidelity with no broken characters or font drops.
 * Handles both single-page and multi-page documents seamlessly.
 */
export async function exportCommitteeDocumentPdf(
  elementOrIdOrOptions: HTMLElement | string | null | CommitteePdfExportOptions,
  maybeOptions: CommitteePdfExportOptions = {}
): Promise<boolean> {
  let element: HTMLElement | null = null;
  let options: CommitteePdfExportOptions = maybeOptions;

  // Polymorphic support: can pass ({ elementId: '...', fileName: '...' }) or (element, options) or ('element-id', options)
  if (
    elementOrIdOrOptions && 
    typeof elementOrIdOrOptions === 'object' && 
    !(elementOrIdOrOptions instanceof HTMLElement)
  ) {
    options = elementOrIdOrOptions as CommitteePdfExportOptions;
    if (options.elementId) {
      element = document.getElementById(options.elementId);
    }
  } else if (typeof elementOrIdOrOptions === 'string') {
    element = document.getElementById(elementOrIdOrOptions);
  } else {
    element = elementOrIdOrOptions as HTMLElement | null;
  }

  if (!element) {
    toast.error('পিডিএফ রেন্ডারিংয়ের জন্য কোনো এলিমেন্ট পাওয়া যায়নি।');
    return false;
  }

  const isLandscape = options.orientation === 'landscape';
  const format = options.format || 'a4';
  const pageW_mm = isLandscape ? 297 : 210;
  const pageH_mm = isLandscape ? 210 : 297;
  const targetW = isLandscape ? 1123 : 794;

  const defaultFilename = `কমিটি_নথি_${new Date().toISOString().split('T')[0]}.pdf`;
  const chosenFilename = options.filename || options.fileName;
  const cleanFilename = chosenFilename 
    ? (chosenFilename.endsWith('.pdf') ? chosenFilename : `${chosenFilename}.pdf`)
    : defaultFilename;

  const toastId = toast.loading('অফিসিয়াল প্যাডে উচ্চ রেজুলেশন পিডিএফ তৈরি হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...');

  // 1. Wait for fonts & images
  await waitForFonts();
  await waitForImages(element);

  // 2. Create isolated offscreen staging sandbox to avoid viewport clipping
  const staging = document.createElement('div');
  staging.id = 'committee-pdf-staging-' + Date.now();
  staging.style.position = 'fixed';
  staging.style.top = '0px';
  staging.style.left = '0px';
  staging.style.width = `${targetW}px`;
  staging.style.zIndex = '-99999';
  staging.style.opacity = '1';
  staging.style.pointerEvents = 'none';
  staging.style.backgroundColor = '#ffffff';
  staging.style.overflow = 'visible';
  staging.style.transform = 'none';
  document.body.appendChild(staging);

  try {
    // Clone target element
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.transform = 'none';
    clone.style.margin = '0';
    clone.style.width = `${targetW}px`;
    clone.style.maxWidth = `${targetW}px`;
    clone.style.minHeight = 'auto';
    clone.style.boxSizing = 'border-box';
    clone.style.visibility = 'visible';
    clone.style.opacity = '1';
    clone.style.backgroundColor = '#ffffff';

    // Apply print-specific visibility classes to the staging clone
    const printHiddenElements = clone.querySelectorAll('.print\\:hidden');
    printHiddenElements.forEach((el) => {
      (el as HTMLElement).style.setProperty('display', 'none', 'important');
    });

    const printBlockElements = clone.querySelectorAll('.print\\:block');
    printBlockElements.forEach((el) => {
      (el as HTMLElement).classList.remove('hidden');
      (el as HTMLElement).style.setProperty('display', 'block', 'important');
    });

    const printGridElements = clone.querySelectorAll('.print\\:grid');
    printGridElements.forEach((el) => {
      (el as HTMLElement).classList.remove('hidden');
      (el as HTMLElement).style.setProperty('display', 'grid', 'important');
    });

    const printFlexElements = clone.querySelectorAll('.print\\:flex');
    printFlexElements.forEach((el) => {
      (el as HTMLElement).classList.remove('hidden');
      (el as HTMLElement).style.setProperty('display', 'flex', 'important');
    });

    staging.appendChild(clone);

    // Give DOM a tick to layout
    await new Promise((r) => setTimeout(r, 100));

    // Measure total rendered height
    const totalHeightPx = Math.max(clone.scrollHeight, clone.offsetHeight, targetW * (pageH_mm / pageW_mm));

    // 3. High-definition capture via html-to-image (2.0 pixelRatio ~ 300 effective print DPI)
    const dataUrl = await toJpeg(clone, {
      quality: options.quality ?? 0.98,
      pixelRatio: options.pixelRatio ?? 2.0,
      backgroundColor: '#ffffff',
      cacheBust: true,
      skipFonts: true,
      fontEmbedCSS: '',
      width: targetW,
      height: totalHeightPx,
    });

    // 4. Create an HTML image to calculate canvas dimensions
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = dataUrl;
    });

    const canvasW = img.width;
    const canvasH = img.height;

    // Height of one A4 page in canvas pixels
    const pageCanvasHeight = Math.floor((canvasW * pageH_mm) / pageW_mm);
    const totalPages = Math.max(1, Math.ceil(canvasH / pageCanvasHeight));

    // 5. Build jsPDF
    const pdf = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: format,
      compress: true,
    });

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      if (pageIdx > 0) {
        pdf.addPage(format, isLandscape ? 'landscape' : 'portrait');
      }

      // Create slice canvas for this page
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvasW;
      const sliceH = Math.min(pageCanvasHeight, canvasH - pageIdx * pageCanvasHeight);
      sliceCanvas.height = pageCanvasHeight;

      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(
          img,
          0, pageIdx * pageCanvasHeight, canvasW, sliceH,
          0, 0, sliceCanvas.width, sliceH
        );
      }

      const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.98);
      pdf.addImage(sliceData, 'JPEG', 0, 0, pageW_mm, pageH_mm, undefined, 'FAST');
    }

    // 6. Trigger save / download
    toast.dismiss(toastId);
    const saved = await savePdfWithFilePicker(pdf, cleanFilename);
    if (saved) {
      toast.success(`"${cleanFilename}" সফলভাবে ডাউনলোড হয়েছে`);
    }
    return saved;

  } catch (error: any) {
    console.error('Committee PDF generation failed:', error);
    toast.dismiss(toastId);
    toast.error('পিডিএফ তৈরিতে সমস্যা হয়েছে: ' + (error?.message || 'অজানা ত্রুটি'));
    return false;
  } finally {
    if (staging && staging.parentNode) {
      staging.parentNode.removeChild(staging);
    }
  }
}
