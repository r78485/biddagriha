import React from 'react';
import {
  ClassRoutineConfig,
  ClassRoutineEntry,
  AcademicClass,
  AcademicSection,
  Institution,
  StaffMember,
} from '../types';
import { PublicClassRoutineConfig, PublicClassRoutineEntry } from '../types/website';
import {
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from './institutionalPrintPdf';
import { toBengaliNumber } from './bengaliUtils';

export interface RoutinePdfRow {
  teacherId: string;
  teacherName: string;
  cells: Record<string, { subject: string; classLabel: string } | undefined>;
}

export interface RoutinePdfDocumentProps {
  institutionName: string;
  institutionLogo?: string;
  established?: string;
  addressLine?: string;
  titleBn: string;
  breakAfterOrder: number;
  breakLabelBn: string;
  breakTimeBn: string;
  periods: Array<{
    id: string;
    order: number;
    labelBn: string;
    startTime: string;
    endTime: string;
  }>;
  rows: RoutinePdfRow[];
  headmasterName?: string;
  headmasterTitle: string;
  headmasterSignature?: string;
}

export const ClassRoutinePdfDocument: React.FC<RoutinePdfDocumentProps> = ({
  institutionName,
  institutionLogo,
  established,
  addressLine,
  titleBn,
  breakAfterOrder,
  breakLabelBn,
  breakTimeBn,
  periods,
  rows,
  headmasterName,
  headmasterTitle,
  headmasterSignature,
}) => {
  const sortedPeriods = [...periods].sort((a, b) => a.order - b.order);
  const beforeBreak = sortedPeriods.filter((p) => p.order <= breakAfterOrder);
  const afterBreak = sortedPeriods.filter((p) => p.order > breakAfterOrder);

  return (
    <div
      data-pdf-page="1"
      style={{
        width: '1123px',
        minHeight: '794px',
        padding: '28px 34px',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', sans-serif",
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        {/* Centered Institutional Header */}
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          {institutionLogo && (
            <img
              src={institutionLogo}
              alt=""
              style={{
                width: '48px',
                height: '48px',
                objectFit: 'contain',
                borderRadius: '999px',
                margin: '0 auto 6px',
                display: 'block',
              }}
            />
          )}
          <div
            style={{
              fontSize: '24px',
              fontWeight: 800,
              color: '#065f46',
              lineHeight: 1.25,
            }}
          >
            {institutionName}
          </div>
          {(established || addressLine) && (
            <div
              style={{
                fontSize: '12px',
                color: '#475569',
                marginTop: '3px',
              }}
            >
              {[established ? `প্রতিষ্ঠিত: ${toBengaliNumber(established)}` : '', addressLine]
                .filter(Boolean)
                .join(' • ')}
            </div>
          )}
          <div
            style={{
              fontSize: '15px',
              fontWeight: 700,
              color: '#0f172a',
              marginTop: '6px',
            }}
          >
            {titleBn}
          </div>
        </div>

        {/* Master Teacher-Period Matrix Table */}
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
            fontSize: '11.5px',
            border: '1px solid #cbd5e1',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#e6f7f2', color: '#065f46' }}>
              <th
                style={{
                  width: '42px',
                  padding: '8px 4px',
                  border: '1px solid #cbd5e1',
                  textAlign: 'center',
                  fontWeight: 700,
                }}
              >
                ক্রম
              </th>
              <th
                style={{
                  width: '155px',
                  padding: '8px 8px',
                  border: '1px solid #cbd5e1',
                  textAlign: 'left',
                  fontWeight: 700,
                }}
              >
                শিক্ষকগণের নাম
              </th>
              {beforeBreak.map((p) => (
                <th
                  key={p.id}
                  style={{
                    padding: '7px 4px',
                    border: '1px solid #cbd5e1',
                    textAlign: 'center',
                    fontWeight: 700,
                  }}
                >
                  <div>{p.labelBn}</div>
                  <div style={{ fontSize: '9.5px', fontWeight: 500, color: '#047857', marginTop: '2px' }}>
                    {toBengaliNumber(p.startTime)}-{toBengaliNumber(p.endTime)}
                  </div>
                </th>
              ))}

              {/* Break Header */}
              <th
                style={{
                  width: '38px',
                  padding: '7px 2px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#fef3c7',
                  color: '#92400e',
                  textAlign: 'center',
                  fontWeight: 700,
                }}
              >
                {breakLabelBn}
              </th>

              {afterBreak.map((p) => (
                <th
                  key={p.id}
                  style={{
                    padding: '7px 4px',
                    border: '1px solid #cbd5e1',
                    textAlign: 'center',
                    fontWeight: 700,
                  }}
                >
                  <div>{p.labelBn}</div>
                  <div style={{ fontSize: '9.5px', fontWeight: 500, color: '#047857', marginTop: '2px' }}>
                    {toBengaliNumber(p.startTime)}-{toBengaliNumber(p.endTime)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, rowIdx) => (
              <tr key={row.teacherId} style={{ backgroundColor: rowIdx % 2 === 1 ? '#f8fafc' : '#ffffff' }}>
                <td
                  style={{
                    padding: '10px 4px',
                    border: '1px solid #cbd5e1',
                    textAlign: 'center',
                    fontWeight: 600,
                    color: '#334155',
                  }}
                >
                  {toBengaliNumber(rowIdx + 1)}
                </td>
                <td
                  style={{
                    padding: '10px 8px',
                    border: '1px solid #cbd5e1',
                    textAlign: 'left',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  {row.teacherName}
                </td>

                {beforeBreak.map((p) => {
                  const cell = row.cells[p.id];
                  return (
                    <td
                      key={p.id}
                      style={{
                        padding: '8px 4px',
                        border: '1px solid #cbd5e1',
                        textAlign: 'center',
                        verticalAlign: 'middle',
                      }}
                    >
                      {cell ? (
                        <div>
                          <div style={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
                            {cell.subject}
                          </div>
                          <div style={{ fontSize: '10px', color: '#475569', marginTop: '2px' }}>
                            {cell.classLabel}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                  );
                })}

                {/* Merged Vertical Break Column */}
                {rowIdx === 0 && (
                  <td
                    rowSpan={Math.max(rows.length, 1)}
                    style={{
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#fffbeb',
                      color: '#b45309',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '6px 2px',
                    }}
                  >
                    <div
                      style={{
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                        margin: '0 auto',
                        fontWeight: 700,
                        fontSize: '11px',
                        letterSpacing: '0.5px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {breakLabelBn} {toBengaliNumber(breakTimeBn)}
                    </div>
                  </td>
                )}

                {afterBreak.map((p) => {
                  const cell = row.cells[p.id];
                  return (
                    <td
                      key={p.id}
                      style={{
                        padding: '8px 4px',
                        border: '1px solid #cbd5e1',
                        textAlign: 'center',
                        verticalAlign: 'middle',
                      }}
                    >
                      {cell ? (
                        <div>
                          <div style={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
                            {cell.subject}
                          </div>
                          <div style={{ fontSize: '10px', color: '#475569', marginTop: '2px' }}>
                            {cell.classLabel}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Right Signatory */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '28px', paddingRight: '18px' }}>
        <div style={{ textAlign: 'center', minWidth: '180px' }}>
          {headmasterSignature && (
            <img
              src={headmasterSignature}
              alt=""
              style={{ height: '38px', objectFit: 'contain', margin: '0 auto 4px', display: 'block' }}
            />
          )}
          <div style={{ borderTop: '1.5px solid #475569', paddingTop: '5px', fontSize: '12px', fontWeight: 700 }}>
            {headmasterTitle}
          </div>
          {headmasterName && (
            <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>{headmasterName}</div>
          )}
        </div>
      </div>
    </div>
  );
};

export async function exportErpClassRoutinePdf(params: {
  institution?: Institution | null;
  staff: StaffMember[];
  classes: AcademicClass[];
  sections: AcademicSection[];
  config: ClassRoutineConfig;
  entries: ClassRoutineEntry[];
  dayOfWeek?: ClassRoutineEntry['dayOfWeek'];
}): Promise<boolean> {
  const { institution, staff, classes, sections, config, entries, dayOfWeek = 'all' } = params;
  const teachingStaff = (staff || []).filter((s) => s.staffType === 'teaching' && s.status !== 'retired');
  const filteredEntries = entries.filter(
    (e) => e.academicYear === config.academicYear && e.dayOfWeek === dayOfWeek
  );

  // Include any teachers who appear in entries even if status changed
  const teacherMap = new Map<string, string>();
  teachingStaff.forEach((t) => teacherMap.set(t.id, t.nameBn || t.name));
  filteredEntries.forEach((e) => {
    if (!teacherMap.has(e.teacherId)) {
      const found = (staff || []).find((s) => s.id === e.teacherId);
      if (found) teacherMap.set(e.teacherId, found.nameBn || found.name);
    }
  });

  const rows: RoutinePdfRow[] = Array.from(teacherMap.entries()).map(([teacherId, teacherName]) => {
    const cells: RoutinePdfRow['cells'] = {};
    filteredEntries
      .filter((e) => e.teacherId === teacherId)
      .forEach((e) => {
        const cls = classes.find((c) => c.id === e.classId);
        const sec = e.sectionId ? sections.find((s) => s.id === e.sectionId) : undefined;
        const clsLabel = [
          cls ? cls.nameBn || cls.name : '',
          sec ? `(${sec.nameBn || sec.name})` : '',
        ]
          .filter(Boolean)
          .join(' ');
        cells[e.periodId] = {
          subject: e.subjectNameBn,
          classLabel: clsLabel,
        };
      });
    return { teacherId, teacherName, cells };
  });

  const head = resolveHeadmasterSignatory(institution, staff, true);
  return exportReactElementToPdf(
    <ClassRoutinePdfDocument
      institutionName={institution?.nameBn || institution?.name || 'শিক্ষা প্রতিষ্ঠান'}
      institutionLogo={institution?.logoUrl || institution?.logo}
      established={institution?.establishedYear || institution?.established}
      addressLine={formatInstitutionAddressLine(institution, true)}
      titleBn={config.titleBn}
      breakAfterOrder={config.breakAfterPeriodOrder}
      breakLabelBn={config.breakLabelBn}
      breakTimeBn={config.breakTimeBn}
      periods={config.periods}
      rows={rows}
      headmasterName={head.name}
      headmasterTitle={head.title}
      headmasterSignature={head.signature}
    />,
    `Class_Routine_${config.academicYear}.pdf`,
    'landscape'
  );
}

export async function exportPublicClassRoutinePdf(params: {
  institutionName: string;
  institutionLogo?: string;
  established?: string;
  addressLine?: string;
  headmasterName?: string;
  headmasterTitle?: string;
  config: PublicClassRoutineConfig;
  entries: PublicClassRoutineEntry[];
}): Promise<boolean> {
  const { config, entries } = params;
  const teacherMap = new Map<string, string>();
  entries.forEach((e) => {
    if (!teacherMap.has(e.teacherId)) teacherMap.set(e.teacherId, e.teacherNameBn);
  });

  const rows: RoutinePdfRow[] = Array.from(teacherMap.entries()).map(([teacherId, teacherName]) => {
    const cells: RoutinePdfRow['cells'] = {};
    entries
      .filter((e) => e.teacherId === teacherId)
      .forEach((e) => {
        const clsLabel = [e.classNameBn, e.sectionNameBn ? `(${e.sectionNameBn})` : '']
          .filter(Boolean)
          .join(' ');
        cells[e.periodId] = {
          subject: e.subjectNameBn,
          classLabel: clsLabel,
        };
      });
    return { teacherId, teacherName, cells };
  });

  return exportReactElementToPdf(
    <ClassRoutinePdfDocument
      institutionName={params.institutionName}
      institutionLogo={params.institutionLogo}
      established={params.established}
      addressLine={params.addressLine}
      titleBn={config.titleBn}
      breakAfterOrder={config.breakAfterPeriodOrder}
      breakLabelBn={config.breakLabelBn}
      breakTimeBn={config.breakTimeBn}
      periods={config.periods}
      rows={rows}
      headmasterName={params.headmasterName}
      headmasterTitle={params.headmasterTitle || 'প্রধান শিক্ষক'}
    />,
    `Class_Routine_${config.academicYear}.pdf`,
    'landscape'
  );
}
