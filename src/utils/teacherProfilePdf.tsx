import React from 'react';
import {
  AcademicClass,
  AcademicSection,
  ClassRoutineConfig,
  ClassRoutineEntry,
  Institution,
  StaffMember,
} from '../types';
import {
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from './institutionalPrintPdf';
import { toBengaliNumber } from './bengaliUtils';

interface TeacherProfilePdfProps {
  teacher: StaffMember;
  institution?: Institution | null;
  allStaff?: StaffMember[];
  routineConfig?: ClassRoutineConfig;
  routines?: ClassRoutineEntry[];
  classes?: AcademicClass[];
  sections?: AcademicSection[];
}

const TeacherProfilePdfDocument: React.FC<TeacherProfilePdfProps> = ({
  teacher,
  institution,
  allStaff,
  routineConfig,
  routines = [],
  classes = [],
  sections = [],
}) => {
  const instName = institution?.nameBn || institution?.name || 'শিক্ষা প্রতিষ্ঠান';
  const addressLine = formatInstitutionAddressLine(institution, true);
  const head = resolveHeadmasterSignatory(institution, allStaff, true);
  const periods = [...(routineConfig?.periods || [])].sort((a, b) => a.order - b.order);
  const myEntries = routines.filter(
    (r) =>
      r.teacherId === teacher.id &&
      (!routineConfig?.academicYear || r.academicYear === routineConfig.academicYear) &&
      (r.dayOfWeek === 'all' || !r.dayOfWeek)
  );

  return (
    <div
      data-pdf-page="1"
      style={{
        width: '794px',
        minHeight: '1123px',
        padding: '32px 40px',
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
        {/* Header */}
        <div
          style={{
            borderBottom: '2px solid #0f766e',
            paddingBottom: '12px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          {(institution?.logoUrl || institution?.logo) && (
            <img
              src={institution.logoUrl || institution.logo}
              alt=""
              style={{ width: '52px', height: '52px', objectFit: 'contain' }}
            />
          )}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#065f46' }}>{instName}</div>
            {addressLine && (
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>
                {addressLine}
                {institution?.eiin ? ` • EIIN: ${toBengaliNumber(institution.eiin)}` : ''}
              </div>
            )}
          </div>
          <div
            style={{
              backgroundColor: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              padding: '5px 12px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: 700,
            }}
          >
            শিক্ষক প্রোফাইল ও ক্লাস রুটিন
          </div>
        </div>

        {/* Teacher Identity Card */}
        <div
          style={{
            display: 'flex',
            gap: '18px',
            padding: '16px',
            borderRadius: '12px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#f8fafc',
            marginBottom: '18px',
          }}
        >
          {teacher.photo && (
            <img
              src={teacher.photo}
              alt=""
              style={{
                width: '88px',
                height: '102px',
                objectFit: 'cover',
                borderRadius: '10px',
                border: '1px solid #94a3b8',
              }}
            />
          )}
          <div style={{ flex: 1, fontSize: '12px' }}>
            <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
              {teacher.nameBn || teacher.name}
            </div>
            {teacher.nameBn && teacher.name && (
              <div style={{ fontSize: '11.5px', color: '#475569', marginBottom: '6px' }}>
                {teacher.name}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 16px', marginTop: '6px' }}>
              <div>
                <strong>পদবি:</strong> {teacher.designationBn || teacher.designation || '—'}
              </div>
              <div>
                <strong>বিষয় / বিভাগ:</strong> {teacher.subject || teacher.department || '—'}
              </div>
              <div>
                <strong>শিক্ষক আইডি:</strong> {teacher.customStaffId || teacher.id}
              </div>
              <div>
                <strong>PDS / ইনডেক্স নং:</strong> {teacher.pdsId || '—'}
              </div>
              <div>
                <strong>মোবাইল:</strong> {teacher.mobile || teacher.contact || '—'}
              </div>
              <div>
                <strong>ইমেইল:</strong> {teacher.email || '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Personal & Service Details */}
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '11.5px',
            marginBottom: '18px',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#e6f7f2', color: '#065f46' }}>
              <th
                colSpan={4}
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '7px 10px',
                  textAlign: 'left',
                  fontWeight: 700,
                }}
              >
                ব্যক্তিগত ও চাকুরী সংক্রান্ত তথ্যাবলি
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700, width: '22%' }}>
                পিতার নাম
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', width: '28%' }}>
                {teacher.fatherName || '—'}
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700, width: '22%' }}>
                মাতার নাম
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', width: '28%' }}>
                {teacher.motherName || '—'}
              </td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700 }}>
                জাতীয় পরিচয়পত্র (NID)
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px' }}>{teacher.nid || '—'}</td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700 }}>
                জন্ম তারিখ
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px' }}>
                {teacher.dateOfBirth ? toBengaliNumber(teacher.dateOfBirth) : '—'}
              </td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700 }}>
                যোগদানের তারিখ
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px' }}>
                {teacher.joiningDate ? toBengaliNumber(teacher.joiningDate) : '—'}
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700 }}>
                রক্তের গ্রুপ
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px' }}>
                {teacher.bloodGroup || '—'}
              </td>
            </tr>
            <tr>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700 }}>
                নিয়োগের ধরন
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px' }}>
                {teacher.employmentType === 'mpo'
                  ? 'এমপিওভুক্ত (MPO)'
                  : teacher.employmentType === 'non_mpo'
                  ? 'নন-এমপিও'
                  : teacher.employmentType || '—'}
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px', fontWeight: 700 }}>
                বর্তমান ঠিকানা
              </td>
              <td style={{ border: '1px solid #cbd5e1', padding: '7px 10px' }}>
                {[
                  teacher.presentVillage || teacher.village,
                  teacher.presentPostOffice || teacher.postOffice,
                  teacher.presentUpazila || teacher.upazila,
                  teacher.presentDistrict || teacher.district,
                ]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Educational Qualifications if available */}
        {Array.isArray(teacher.educations) && teacher.educations.length > 0 && (
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '11px',
              marginBottom: '18px',
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9' }}>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>পরীক্ষা / ডিগ্রি</th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>বিষয় / বিভাগ</th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>বোর্ড / বিশ্ববিদ্যালয়</th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>পাসের সাল</th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>ফলাফল</th>
              </tr>
            </thead>
            <tbody>
              {teacher.educations.map((ed, idx) => (
                <tr key={idx}>
                  <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', fontWeight: 600 }}>{ed.degree}</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px' }}>{ed.major || '—'}</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px' }}>{ed.boardUniversity || '—'}</td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>
                    {ed.passingYear ? toBengaliNumber(ed.passingYear) : '—'}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>{ed.result || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Teacher Class Routine Schedule */}
        {periods.length > 0 && (
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '11px',
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#e6f7f2', color: '#065f46' }}>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center', width: '90px' }}>
                  পিরিয়ড
                </th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center', width: '120px' }}>
                  সময়
                </th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>
                  বিষয়
                </th>
                <th style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'left' }}>
                  শ্রেণি ও শাখা
                </th>
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => {
                const entry = myEntries.find((e) => e.periodId === p.id);
                const cls = entry ? classes.find((c) => c.id === entry.classId) : undefined;
                const sec = entry?.sectionId
                  ? sections.find((s) => s.id === entry.sectionId)
                  : undefined;
                return (
                  <tr key={p.id}>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center', fontWeight: 700 }}>
                      {p.labelBn}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', textAlign: 'center' }}>
                      {toBengaliNumber(p.startTime)} - {toBengaliNumber(p.endTime)}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px', fontWeight: entry ? 700 : 400 }}>
                      {entry ? entry.subjectNameBn : 'অবসর পিরিয়ড'}
                    </td>
                    <td style={{ border: '1px solid #cbd5e1', padding: '6px 8px' }}>
                      {entry
                        ? [cls ? cls.nameBn || cls.name : '', sec ? `(${sec.nameBn || sec.name})` : '']
                            .filter(Boolean)
                            .join(' ') || '—'
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Signatures */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          marginTop: '32px',
          paddingTop: '12px',
        }}
      >
        <div style={{ textAlign: 'center', minWidth: '160px' }}>
          {teacher.signaturePhoto && (
            <img
              src={teacher.signaturePhoto}
              alt=""
              style={{ height: '34px', objectFit: 'contain', margin: '0 auto 4px', display: 'block' }}
            />
          )}
          <div style={{ borderTop: '1.5px solid #475569', paddingTop: '4px', fontSize: '11.5px', fontWeight: 700 }}>
            শিক্ষকের স্বাক্ষর
          </div>
        </div>

        <div style={{ textAlign: 'center', minWidth: '180px' }}>
          {head.signature && (
            <img
              src={head.signature}
              alt=""
              style={{ height: '34px', objectFit: 'contain', margin: '0 auto 4px', display: 'block' }}
            />
          )}
          <div style={{ borderTop: '1.5px solid #475569', paddingTop: '4px', fontSize: '11.5px', fontWeight: 700 }}>
            {head.title}
          </div>
          {head.name && <div style={{ fontSize: '10.5px', color: '#475569' }}>{head.name}</div>}
        </div>
      </div>
    </div>
  );
};

export async function exportTeacherProfilePdf(params: TeacherProfilePdfProps): Promise<boolean> {
  const safeName = (params.teacher.name || params.teacher.customStaffId || 'Teacher').replace(
    /[^A-Za-z0-9_-]+/g,
    '_'
  );
  return exportReactElementToPdf(
    <TeacherProfilePdfDocument {...params} />,
    `Teacher_Profile_${safeName}.pdf`,
    'portrait'
  );
}
