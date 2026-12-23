/**
 * Shared Institutional Print & HarfBuzz-Accurate Bengali PDF Exporter
 *
 * Reuses `html-to-image` + `jsPDF` + `savePdfWithFilePicker` so every official letter,
 * register, office order, notice, allocation slip, and summary sheet renders crisp
 * Bengali conjuncts (`ক্ষ`, `জ্ঞ`, `ত্র`, `শ্র`) with zero duplicate rendering boilerplate.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import { toJpeg } from 'html-to-image';
import { Institution, StaffMember } from '../types';
import { savePdfWithFilePicker } from './pdfGenerator';
import { toBengaliNumber } from './bengaliUtils';

export function resolveHeadmasterSignatory(
  institution?: Institution | null,
  staff?: StaffMember[] | null,
  isBn = true
): { name: string; title: string; signature?: string } {
  const list = Array.isArray(staff) ? staff : [];
  const head = list.find(
    (s) =>
      s.designationId === 'des_head_teacher' ||
      s.designation === 'Head Teacher' ||
      s.designation === 'Principal' ||
      s.designationBn === 'প্রধান শিক্ষক' ||
      s.designationBn === 'অধ্যক্ষ'
  );

  const name = isBn
    ? head?.nameBn || head?.name || institution?.headmasterNameBn || institution?.headmasterName || ''
    : head?.name || institution?.headmasterName || head?.nameBn || institution?.headmasterNameBn || '';

  const title = isBn
    ? head?.designationBn || institution?.headmasterTitleBn || 'প্রধান শিক্ষক'
    : head?.designation || institution?.headmasterTitle || 'Head Teacher';

  const signature = head?.signaturePhoto || institution?.headmasterSignature || '';
  return { name, title, signature };
}

export function formatInstitutionAddressLine(institution?: Institution | null, isBn = true): string {
  if (!institution) return '';
  if (isBn && institution.addressBn) return institution.addressBn;
  if (!isBn && institution.address) return institution.address;
  const parts = isBn
    ? [
        institution.postOfficeBn || institution.postOffice,
        institution.upazilaBn || institution.upazila,
        institution.districtBn || institution.district,
      ]
    : [institution.postOffice, institution.upazila, institution.district];
  const joined = parts.filter(Boolean).join(', ');
  return joined || institution.addressBn || institution.address || '';
}

async function waitForRenderReady(container: HTMLElement): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch {
      // non-fatal
    }
  }
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
        setTimeout(done, 2000);
      });
    })
  );
  await new Promise((r) => setTimeout(r, 100));
}

/**
 * Renders any React print document element offscreen at exact A4 dimensions,
 * slices tall tables cleanly across multiple A4 pages if needed, and saves via File Picker.
 */
export async function exportReactElementToPdf(
  element: React.ReactElement,
  filename: string,
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<boolean> {
  const pageWidthPx = orientation === 'landscape' ? 1123 : 794;
  const pageHeightPx = orientation === 'landscape' ? 794 : 1123;
  const pageWidthMm = orientation === 'landscape' ? 297 : 210;
  const pageHeightMm = orientation === 'landscape' ? 210 : 297;

  const staging = document.createElement('div');
  staging.style.position = 'fixed';
  staging.style.left = '-12000px';
  staging.style.top = '0';
  staging.style.width = `${pageWidthPx}px`;
  staging.style.background = '#ffffff';
  staging.style.color = '#0f172a';
  staging.style.zIndex = '-99999';
  document.body.appendChild(staging);

  const root = createRoot(staging);
  try {
    root.render(element);
    await waitForRenderReady(staging);

    const sheetNodes = Array.from(
      staging.querySelectorAll('[data-pdf-page]')
    ) as HTMLElement[];

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    if (sheetNodes.length > 0) {
      for (let i = 0; i < sheetNodes.length; i++) {
        if (i > 0) pdf.addPage('a4', orientation);
        const imgData = await toJpeg(sheetNodes[i], {
          quality: 0.96,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
        });
        pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
      }
    } else {
      const target = (staging.firstElementChild as HTMLElement) || staging;
      const totalHeightPx = Math.max(target.scrollHeight, pageHeightPx);
      const imgData = await toJpeg(target, {
        quality: 0.96,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        width: pageWidthPx,
        height: totalHeightPx,
      });

      const renderedHeightMm = (totalHeightPx / pageWidthPx) * pageWidthMm;
      let heightLeft = renderedHeightMm;
      let position = 0;

      pdf.addImage(imgData, 'JPEG', 0, position, pageWidthMm, renderedHeightMm, undefined, 'FAST');
      heightLeft -= pageHeightMm;

      while (heightLeft > 4) {
        position -= pageHeightMm;
        pdf.addPage('a4', orientation);
        pdf.addImage(imgData, 'JPEG', 0, position, pageWidthMm, renderedHeightMm, undefined, 'FAST');
        heightLeft -= pageHeightMm;
      }
    }

    return await savePdfWithFilePicker(pdf, filename);
  } finally {
    root.unmount();
    if (staging.parentNode) staging.parentNode.removeChild(staging);
  }
}

export interface InstitutionalTablePdfColumn {
  header: string;
  align?: 'left' | 'center' | 'right';
  width?: string;
}

export interface InstitutionalTablePdfOptions {
  institution?: Institution | null;
  staff?: StaffMember[] | null;
  title: string;
  subtitle?: string;
  metaRight?: string;
  columns: InstitutionalTablePdfColumn[];
  rows: (string | number)[][];
  filename: string;
  orientation?: 'portrait' | 'landscape';
  isBn?: boolean;
  rowsPerPage?: number;
  showSignatures?: boolean;
  leftSignLabel?: string;
}

/**
 * Generates a multi-page paginated A4 institutional table register PDF with
 * official letterhead, EIIN/MPO header, crisp Bengali typography, and signature footer.
 */
export async function exportInstitutionalTablePdf(
  opts: InstitutionalTablePdfOptions
): Promise<boolean> {
  const isBn = opts.isBn !== false;
  const orientation = opts.orientation || 'portrait';
  const rowsPerPage = opts.rowsPerPage || (orientation === 'landscape' ? 18 : 24);
  const chunks: (string | number)[][][] = [];
  if (opts.rows.length === 0) {
    chunks.push([]);
  } else {
    for (let i = 0; i < opts.rows.length; i += rowsPerPage) {
      chunks.push(opts.rows.slice(i, i + rowsPerPage));
    }
  }

  const head = resolveHeadmasterSignatory(opts.institution, opts.staff, isBn);
  const instName = isBn
    ? opts.institution?.nameBn || opts.institution?.name || 'শিক্ষা প্রতিষ্ঠান'
    : opts.institution?.name || opts.institution?.nameBn || 'Educational Institution';
  const addressLine = formatInstitutionAddressLine(opts.institution, isBn);
  const eiinText = opts.institution?.eiin
    ? `EIIN: ${isBn ? toBengaliNumber(opts.institution.eiin) : opts.institution.eiin}`
    : '';
  const pageWidthPx = orientation === 'landscape' ? 1123 : 794;
  const pageHeightPx = orientation === 'landscape' ? 794 : 1123;

  const docElement = (
    <div>
      {chunks.map((pageRows, pageIdx) => {
        const startIndex = pageIdx * rowsPerPage;
        const isLastPage = pageIdx === chunks.length - 1;
        return (
          <div
            key={pageIdx}
            data-pdf-page="true"
            style={{
              width: `${pageWidthPx}px`,
              height: `${pageHeightPx}px`,
              padding: '34px 40px',
              boxSizing: 'border-box',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif",
            }}
          >
            <div>
              {/* Official Letterhead */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: '2px solid #0f172a',
                  paddingBottom: '10px',
                  marginBottom: '12px',
                }}
              >
                <div style={{ width: '64px' }}>
                  {opts.institution?.logoUrl && (
                    <img
                      src={opts.institution.logoUrl}
                      alt="Logo"
                      style={{ width: '54px', height: '54px', objectFit: 'contain' }}
                    />
                  )}
                </div>
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{ fontSize: '21px', fontWeight: 800, lineHeight: 1.25 }}>
                    {instName}
                  </div>
                  {addressLine && (
                    <div style={{ fontSize: '12px', color: '#334155', marginTop: '2px' }}>
                      {addressLine}
                    </div>
                  )}
                  <div
                    style={{
                      fontSize: '11px',
                      color: '#475569',
                      marginTop: '2px',
                      fontWeight: 600,
                    }}
                  >
                    {[eiinText, opts.institution?.mobile ? `মোবাইল: ${opts.institution.mobile}` : '']
                      .filter(Boolean)
                      .join(' • ')}
                  </div>
                </div>
                <div style={{ width: '64px', textAlign: 'right', fontSize: '10px', color: '#64748b' }}>
                  {isBn
                    ? `পৃষ্ঠা ${toBengaliNumber(pageIdx + 1)}/${toBengaliNumber(chunks.length)}`
                    : `Page ${pageIdx + 1}/${chunks.length}`}
                </div>
              </div>

              {/* Document Title Strip */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    {opts.title}
                  </div>
                  {opts.subtitle && (
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '1px' }}>
                      {opts.subtitle}
                    </div>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#334155', fontWeight: 600 }}>
                  {opts.metaRight ||
                    (isBn
                      ? `প্রিন্ট তারিখ: ${toBengaliNumber(new Date().toISOString().split('T')[0])}`
                      : `Date: ${new Date().toISOString().split('T')[0]}`)}
                </div>
              </div>

              {/* Data Table */}
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '11.5px',
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9' }}>
                    {opts.columns.map((col, cIdx) => (
                      <th
                        key={cIdx}
                        style={{
                          border: '1px solid #64748b',
                          padding: '6px 7px',
                          textAlign: col.align || 'left',
                          fontWeight: 700,
                          width: col.width,
                        }}
                      >
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, rIdx) => (
                    <tr key={startIndex + rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            border: '1px solid #94a3b8',
                            padding: '5px 7px',
                            textAlign: opts.columns[cIdx]?.align || 'left',
                            verticalAlign: 'middle',
                          }}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer Signatures on Last Page */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                paddingTop: '16px',
                fontSize: '11px',
                color: '#334155',
              }}
            >
              <div>
                {opts.showSignatures !== false && (
                  <div
                    style={{
                      borderTop: '1px solid #334155',
                      paddingTop: '4px',
                      minWidth: '150px',
                      textAlign: 'center',
                      fontWeight: 600,
                    }}
                  >
                    {opts.leftSignLabel || (isBn ? 'প্রস্তুতকারীর স্বাক্ষর' : 'Prepared By')}
                  </div>
                )}
              </div>

              <div style={{ fontSize: '10px', color: '#64748b' }}>
                {isBn
                  ? `মোট রেকর্ড: ${toBengaliNumber(opts.rows.length)}টি`
                  : `Total Records: ${opts.rows.length}`}
              </div>

              <div>
                {opts.showSignatures !== false && isLastPage && (
                  <div style={{ textAlign: 'center', minWidth: '170px' }}>
                    {head.signature && (
                      <img
                        src={head.signature}
                        alt="Signature"
                        style={{
                          height: '32px',
                          objectFit: 'contain',
                          margin: '0 auto 2px auto',
                          display: 'block',
                        }}
                      />
                    )}
                    <div
                      style={{
                        borderTop: '1px solid #0f172a',
                        paddingTop: '4px',
                        fontWeight: 700,
                      }}
                    >
                      {head.name || head.title}
                    </div>
                    {head.name && (
                      <div style={{ fontSize: '10.5px', color: '#475569' }}>{head.title}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return exportReactElementToPdf(docElement, opts.filename, orientation);
}
