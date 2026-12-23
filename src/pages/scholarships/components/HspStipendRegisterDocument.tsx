import React, { useMemo } from 'react';
import {
  AcademicClass,
  AcademicSection,
  AuthorityLogoItem,
  ClassTeacherAssignment,
  Institution,
  ManagingCommitteeInfo,
  MasterLookupItem,
  StaffMember,
  Student,
  SubCommittee,
} from '../../../types';
import { useAppStore } from '../../../store/useAppStore';
import { resolveAuthorityLogoUrl } from '../../../constants/authorityLogos';
import { HspStipendApplication } from '../hsp/hspTypes';
import { toBengaliDigitsPreserveLeadingZeros } from '../hsp/hspValidation';
import {
  HSP_REGISTER_COLUMN_WIDTHS_PX,
  HSP_REGISTER_PAGE_METRICS,
  HspRegisterPage,
  HspRegisterRowViewModel,
  HspRegisterSignatory,
  paginateRegisterGroups,
  resolveRegisterCommitteeGroups,
} from '../hsp/hspRegisterPagination';

export interface HspRegisterStoreOverrides {
  students?: Student[];
  staff?: StaffMember[];
  classTeacherAssignments?: ClassTeacherAssignment[];
  managingCommittee?: ManagingCommitteeInfo;
  managingCommitteesList?: ManagingCommitteeInfo[];
  subCommittees?: SubCommittee[];
  academicClasses?: AcademicClass[];
  academicSections?: AcademicSection[];
  masterBankPayments?: MasterLookupItem[];
  authorityLogos?: AuthorityLogoItem[];
  scholarshipSettings?: { pmeatLogo?: string; dsheLogo?: string };
}

export interface HspStipendRegisterDocumentProps {
  applications: HspStipendApplication[];
  institution: Institution;
  showUnmaskedNumbers?: boolean;
  /** Optional pre-paginated pages (e.g., passed from modal or PDF exporter). */
  precomputedPages?: HspRegisterPage[];
  /** Optional overrides for SSR/tests when store is not populated. */
  storeOverrides?: HspRegisterStoreOverrides;
  /** Optional ISO date string (kept for backward compatibility). */
  printDateIso?: string;
}

export function formatBengaliDateDisplay(isoDate?: string): string {
  const d = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  return toBengaliDigitsPreserveLeadingZeros(`${dd}/${mm}/${yyyy}`);
}

export const HspRegisterTableColGroup: React.FC = () => {
  const w = HSP_REGISTER_COLUMN_WIDTHS_PX;
  return (
    <colgroup>
      <col style={{ width: `${w.serial}px` }} />
      <col style={{ width: `${w.student}px` }} />
      <col style={{ width: `${w.classRollBoard}px` }} />
      <col style={{ width: `${w.birthDobGender}px` }} />
      <col style={{ width: `${w.parentsNid}px` }} />
      <col style={{ width: `${w.guardianInfo}px` }} />
      <col style={{ width: `${w.payment}px` }} />
      <col style={{ width: `${w.status}px` }} />
    </colgroup>
  );
};

const thStyle: React.CSSProperties = {
  border: '1px solid #475569',
  padding: '6px 5px',
  textAlign: 'center',
  verticalAlign: 'middle',
  fontSize: '9.8pt',
  fontWeight: 700,
  lineHeight: 1.3,
  color: '#0f172a',
  backgroundColor: '#f1f5f9',
};

export const HspRegisterTableHead: React.FC = () => (
  <thead>
    <tr>
      <th style={thStyle}>ক্রঃ</th>
      <th style={thStyle}>
        শিক্ষার্থীর নাম
        <br />
        (বাংলা, ইংরেজি ও মোবাইল)
      </th>
      <th style={thStyle}>
        শ্রেণি,
        <br />
        শাখা/বিভাগ, রোল
        <br />
        বোর্ড রেজিস্ট্রেশন নম্বর
      </th>
      <th style={thStyle}>
        জন্ম নিবন্ধন নম্বর
        <br />
        জন্ম তারিখ
        <br />
        লিঙ্গ
      </th>
      <th style={thStyle}>
        পিতার নাম ও এনআইডি
        <br />
        মাতার নাম ও এনআইডি
      </th>
      <th style={thStyle}>
        অভিভাবকের নাম (ইংরেজি)
        <br />
        এনআইডি ও জন্ম তারিখ
      </th>
      <th style={thStyle}>
        পেমেন্ট মাধ্যম, শাখা
        <br />
        ও হিসাব নম্বর
      </th>
      <th style={thStyle}>স্ট্যাটাস</th>
    </tr>
  </thead>
);

const tdBaseStyle: React.CSSProperties = {
  border: '1px solid #475569',
  padding: '5px 5px',
  verticalAlign: 'middle',
  fontSize: '9.5pt',
  lineHeight: 1.32,
  color: '#0f172a',
  wordBreak: 'break-word',
  overflowWrap: 'anywhere',
};

export const HspRegisterTableRow: React.FC<{
  row: HspRegisterRowViewModel;
  indexOnPage: number;
}> = ({ row }) => {
  const sectionOrGroup = row.sectionLabelBn || row.groupLabelBn;

  return (
    <tr
      data-hsp-register-row-id={row.application.id}
      style={{
        backgroundColor: '#ffffff',
        height: `${HSP_REGISTER_PAGE_METRICS.targetRowHeightPx}px`,
        breakInside: 'avoid',
        pageBreakInside: 'avoid',
      }}
    >
      {/* 1. ক্রঃ */}
      <td
        style={{
          ...tdBaseStyle,
          textAlign: 'center',
          fontWeight: 700,
          fontSize: '10pt',
        }}
      >
        {toBengaliDigitsPreserveLeadingZeros(row.serialNumber)}
      </td>

      {/* 2. শিক্ষার্থীর নাম (বাংলা, ইংরেজি ও অভিভাবকের মোবাইল) */}
      <td
        style={{
          ...tdBaseStyle,
          textAlign: 'left',
          paddingLeft: '7px',
          paddingRight: '6px',
        }}
      >
        <div style={{ fontWeight: 500, fontSize: '9.8pt', color: '#0f172a' }}>
          {row.studentNameBn}
        </div>
        {row.studentNameEn && (
          <div
            style={{
              fontWeight: 700,
              fontSize: '9.3pt',
              color: '#0f172a',
              textTransform: 'uppercase',
              marginTop: '2px',
            }}
          >
            {row.studentNameEn}
          </div>
        )}
        {row.guardianMobileEn && (
          <div
            data-hsp-register-guardian-mobile="true"
            style={{
              fontWeight: 600,
              fontSize: '9pt',
              color: '#1e293b',
              marginTop: '2px',
              letterSpacing: '0.2px',
            }}
          >
            {row.guardianMobileEn}
          </div>
        )}
      </td>

      {/* 3. শ্রেণি, শাখা/বিভাগ, রোল ও বোর্ড রেজিস্ট্রেশন নম্বর */}
      <td style={{ ...tdBaseStyle, textAlign: 'center' }}>
        <div style={{ fontWeight: 500 }}>{row.classLabelBn}</div>
        <div style={{ fontSize: '9.2pt', color: '#1e293b', marginTop: '1px' }}>
          {sectionOrGroup ? `(${sectionOrGroup}) ` : ''}রোল: {row.rollLabelBn}
        </div>
        {row.boardRegDisplay && (
          <div
            style={{
              fontWeight: 700,
              fontSize: '9.3pt',
              color: '#0f172a',
              marginTop: '2px',
              letterSpacing: '0.1px',
            }}
          >
            {row.boardRegDisplay}
          </div>
        )}
      </td>

      {/* 4. জন্ম নিবন্ধন নম্বর, জন্ম তারিখ ও লিঙ্গ */}
      <td style={{ ...tdBaseStyle, textAlign: 'center' }}>
        <div
          style={{
            fontWeight: 700,
            fontSize: '9.2pt',
            color: '#0f172a',
            letterSpacing: '-0.1px',
          }}
        >
          {row.birthRegDisplay || '—'}
        </div>
        {row.studentDobDisplay && (
          <div style={{ fontSize: '9.2pt', color: '#1e293b', marginTop: '1px' }}>
            {row.studentDobDisplay}
          </div>
        )}
        {row.studentGenderBn && (
          <div style={{ fontSize: '9.3pt', color: '#1e293b', marginTop: '1px' }}>
            {row.studentGenderBn}
          </div>
        )}
      </td>

      {/* 5. পিতার নাম ও এনআইডি / মাতার নাম ও এনআইডি */}
      <td style={{ ...tdBaseStyle, textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: '9.4pt', color: '#0f172a' }}>
          {row.fatherNameBn || '—'}
        </div>
        {row.fatherNidDisplay && (
          <div style={{ fontSize: '9pt', color: '#1e293b', letterSpacing: '-0.1px' }}>
            {row.fatherNidDisplay}
          </div>
        )}
        <div style={{ fontWeight: 700, fontSize: '9.4pt', color: '#0f172a', marginTop: '2px' }}>
          {row.motherNameBn || '—'}
        </div>
        {row.motherNidDisplay && (
          <div style={{ fontSize: '9pt', color: '#1e293b', letterSpacing: '-0.1px' }}>
            {row.motherNidDisplay}
          </div>
        )}
      </td>

      {/* 6. অভিভাবকের নাম (ইংরেজি), এনআইডি ও জন্ম তারিখ */}
      <td style={{ ...tdBaseStyle, textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: '9.5pt', color: '#0f172a' }}>
          {row.guardianNameEn || row.guardianNameBn || '—'}
        </div>
        {row.guardianNidDisplay && (
          <div style={{ fontSize: '9pt', color: '#1e293b', marginTop: '1px' }}>
            {row.guardianNidDisplay}
          </div>
        )}
        {row.guardianDobDisplay && (
          <div style={{ fontWeight: 700, fontSize: '9.2pt', color: '#0f172a', marginTop: '1px' }}>
            {row.guardianDobDisplay}
          </div>
        )}
        {row.guardianRelationBn && (
          <div style={{ fontSize: '9.2pt', color: '#1e293b', marginTop: '1px' }}>
            {row.guardianRelationBn}
          </div>
        )}
      </td>

      {/* 7. পেমেন্ট মাধ্যম, শাখা ও হিসাব নম্বর */}
      <td style={{ ...tdBaseStyle, textAlign: 'center' }}>
        <div style={{ fontWeight: 500, fontSize: '9.4pt', color: '#0f172a' }}>
          {row.paymentChannelBn}
        </div>
        {row.paymentBranchBn && (
          <div style={{ fontSize: '9pt', color: '#1e293b', marginTop: '1px' }}>
            {row.paymentBranchBn}
          </div>
        )}
        <div
          style={{
            fontWeight: 700,
            fontSize: '9.5pt',
            color: '#0f172a',
            marginTop: '2px',
            letterSpacing: '0.1px',
          }}
        >
          {row.paymentAccountDisplay || '—'}
        </div>
      </td>

      {/* 8. স্ট্যাটাস */}
      <td
        style={{
          ...tdBaseStyle,
          textAlign: 'center',
          fontSize: '9.4pt',
          fontWeight: 500,
          color:
            row.decisionType === 'not_recommended'
              ? '#9f1239'
              : row.decisionType === 'recommended'
              ? '#0f172a'
              : '#475569',
        }}
      >
        {row.decisionLabelBn}
      </td>
    </tr>
  );
};

const SignatoryColumn: React.FC<{ signatory: HspRegisterSignatory }> = ({ signatory }) => (
  <div style={{ textAlign: 'center', padding: '0 8px' }}>
    {/* Generous blank space for handwritten signature & institutional seal */}
    <div style={{ height: '44px' }} />
    <div
      style={{
        fontSize: '10pt',
        fontWeight: 700,
        color: '#0f172a',
        lineHeight: 1.28,
      }}
    >
      {signatory.roleHeadingBn}
    </div>
    <div
      style={{
        fontSize: '9.8pt',
        fontWeight: 500,
        color: signatory.nameBn ? '#1e293b' : '#64748b',
        marginTop: '1px',
        lineHeight: 1.25,
      }}
    >
      {signatory.nameBn || 'নাম: ________________________'}
    </div>
    <div
      style={{
        fontSize: '9.2pt',
        color: '#475569',
        marginTop: '1px',
        lineHeight: 1.2,
      }}
    >
      {signatory.designationBn}
    </div>
  </div>
);

export interface HspRegisterPageSheetProps {
  page: HspRegisterPage;
  institution: Institution;
  totalApplicationsCount: number;
  sessionSummaryLabel: string;
  /** Resolved dynamically from System Admin -> কর্তৃপক্ষের লোগো (`pm_trust`). */
  authorityLogoUrl?: string;
  printDateBn?: string;
  isLastPage: boolean;
}

/**
 * Renders a single exact A4 Landscape sheet (1123px × 794px at 96 DPI) matching
 * the official HSP Stipend Register layout:
 * - Left: Institution Logo (`institution.logo`)
 * - Center: Institution Name, Full Address + EIIN, Program Title & Subtitle
 * - Top-Right: Rounded Page Badge ("পাতা: ০৩ এর ০১") + PMEAT Authority Logo (`authorityLogos['pm_trust']`)
 * - 8-column table strictly holding up to 5 spacious, readable rows per page
 * - Bottom: 3-column Selection Committee Signatures on EVERY page
 */
export const HspRegisterPageSheet: React.FC<HspRegisterPageSheetProps> = ({
  page,
  institution,
  totalApplicationsCount,
  sessionSummaryLabel,
  authorityLogoUrl,
  isLastPage,
}) => {
  const m = HSP_REGISTER_PAGE_METRICS;

  const institutionAddressLine = [
    institution.addressBn || institution.address,
    institution.eiin
      ? `ইআইআইএন (EIIN): ${toBengaliDigitsPreserveLeadingZeros(institution.eiin)}`
      : '',
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <section
      data-hsp-register-page={page.pageNumber}
      data-hsp-register-total-pages={page.totalPages}
      style={{
        width: `${m.pageWidthPx}px`,
        height: `${m.pageHeightPx}px`,
        padding: `${m.marginTopPx}px ${m.marginRightPx}px ${m.marginBottomPx}px ${m.marginLeftPx}px`,
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily: "'Noto Sans Bengali', 'Hind Siliguri', 'SolaimanLipi', sans-serif",
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        pageBreakAfter: isLastPage ? 'auto' : 'always',
        breakAfter: isLastPage ? 'auto' : 'page',
      }}
    >
      {/* 1. Institutional Header Band with Dynamic Logos & Top-Right Page Badge */}
      <header
        data-hsp-register-header="true"
        style={{
          borderBottom: '1.5px solid #1e293b',
          paddingBottom: '6px',
          marginBottom: '8px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          {/* Left: Institution Logo (strictly from institution settings, never hardcoded) */}
          <div
            style={{
              width: '120px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              flexShrink: 0,
            }}
          >
            {institution.logo ? (
              <img
                src={institution.logo}
                alt={institution.nameBn || institution.name}
                crossOrigin="anonymous"
                data-register-institution-logo="true"
                style={{
                  maxHeight: '68px',
                  maxWidth: '92px',
                  objectFit: 'contain',
                }}
              />
            ) : null}
          </div>

          {/* Center: Institution Identity & Report Title */}
          <div style={{ flex: 1, textAlign: 'center', minWidth: 0 }}>
            <h1
              style={{
                margin: 0,
                fontSize: '18.5pt',
                fontWeight: 700,
                lineHeight: 1.18,
                color: '#0f172a',
              }}
            >
              {institution.nameBn || institution.name}
            </h1>
            {institutionAddressLine && (
              <div
                style={{
                  fontSize: '9.8pt',
                  color: '#334155',
                  marginTop: '3px',
                  lineHeight: 1.28,
                }}
              >
                {institutionAddressLine}
              </div>
            )}
            <div
              style={{
                marginTop: '4px',
                fontSize: '13.5pt',
                fontWeight: 700,
                color: '#047857',
                lineHeight: 1.22,
              }}
            >
              সমন্বিত উপবৃত্তি কর্মসূচি
            </div>
            <div
              style={{
                fontSize: '12.5pt',
                fontWeight: 700,
                color: '#047857',
                lineHeight: 1.22,
              }}
            >
              শিক্ষার্থী তালিকা ও যাচাই-বাছাই রেজিস্টার
            </div>
          </div>

          {/* Right: Top-Right Page Badge + PMEAT Authority Logo (System Admin -> কর্তৃপক্ষের লোগো) */}
          <div
            style={{
              width: '126px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent: 'flex-start',
              gap: '6px',
              flexShrink: 0,
            }}
          >
            <div
              data-hsp-register-page-number="true"
              style={{
                border: '1.2px solid #475569',
                borderRadius: '6px',
                padding: '3px 11px',
                fontSize: '9.8pt',
                fontWeight: 600,
                color: '#0f172a',
                backgroundColor: '#ffffff',
                whiteSpace: 'nowrap',
                lineHeight: 1.25,
              }}
            >
              {page.pageNumberLabelBn}
            </div>

            {authorityLogoUrl ? (
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'center',
                  paddingLeft: '26px',
                }}
              >
                <img
                  src={authorityLogoUrl}
                  alt="প্রধানমন্ত্রীর শিক্ষা সহায়তা ট্রাস্ট লোগো"
                  crossOrigin="anonymous"
                  data-authority-logo-code="pm_trust"
                  style={{
                    maxHeight: '58px',
                    maxWidth: '72px',
                    objectFit: 'contain',
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* Meta Context Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '5px',
            fontSize: '9.8pt',
            color: '#1e293b',
            lineHeight: 1.25,
          }}
        >
          <div>
            <strong>সেশন:</strong> {sessionSummaryLabel} &nbsp;|&nbsp;{' '}
            <strong>শ্রেণি / প্রযোজ্য দল:</strong> {page.committee.scopeLabelBn}
          </div>
          <div>
            <strong>মোট আবেদন:</strong>{' '}
            {toBengaliDigitsPreserveLeadingZeros(totalApplicationsCount)} জন &nbsp;|&nbsp;{' '}
            <strong>এই পাতায়:</strong> {toBengaliDigitsPreserveLeadingZeros(page.rows.length)} জন
          </div>
        </div>
      </header>

      {/* 2. Paginated 8-Column Register Table (Strictly up to 5 Records per Page) */}
      <div style={{ flex: 1, minHeight: 0 }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
          }}
        >
          <HspRegisterTableColGroup />
          <HspRegisterTableHead />
          <tbody>
            {page.rows.map((row, idx) => (
              <HspRegisterTableRow
                key={row.application.id}
                row={row}
                indexOnPage={idx}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* 3. Applicable Selection Committee Signature Block (Repeated on EVERY Page) */}
      <div
        data-hsp-register-signatures="true"
        style={{
          marginTop: 'auto',
          paddingTop: '10px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: '28px',
            alignItems: 'end',
          }}
        >
          <SignatoryColumn signatory={page.committee.classTeacher} />
          <SignatoryColumn signatory={page.committee.committeeMember} />
          <SignatoryColumn signatory={page.committee.president} />
        </div>
      </div>
    </section>
  );
};

export const HspStipendRegisterDocument: React.FC<HspStipendRegisterDocumentProps> = ({
  applications,
  institution,
  showUnmaskedNumbers = false,
  precomputedPages,
  storeOverrides,
  printDateIso,
}) => {
  const storeState = useAppStore();

  const students = storeOverrides?.students ?? storeState.students;
  const staff = storeOverrides?.staff ?? storeState.staff;
  const classTeacherAssignments =
    storeOverrides?.classTeacherAssignments ?? storeState.classTeacherAssignments;
  const managingCommittee = storeOverrides?.managingCommittee ?? storeState.managingCommittee;
  const managingCommitteesList =
    storeOverrides?.managingCommitteesList ?? storeState.managingCommitteesList;
  const subCommittees = storeOverrides?.subCommittees ?? storeState.subCommittees;
  const academicClasses = storeOverrides?.academicClasses ?? storeState.academicClasses;
  const academicSections = storeOverrides?.academicSections ?? storeState.academicSections;
  const masterBankPayments = storeOverrides?.masterBankPayments ?? storeState.masterBankPayments;
  const authorityLogos = storeOverrides?.authorityLogos ?? storeState.authorityLogos;
  const scholarshipSettings =
    storeOverrides?.scholarshipSettings ?? storeState.scholarshipSettings;

  // Resolve PMEAT authority logo strictly from System Admin -> কর্তৃপক্ষের লোগো (`pm_trust`)
  const pmeatAuthorityLogoUrl = useMemo(
    () => resolveAuthorityLogoUrl('pm_trust', authorityLogos, scholarshipSettings),
    [authorityLogos, scholarshipSettings]
  );

  const pages = useMemo(() => {
    if (precomputedPages) return precomputedPages;
    const { groups } = resolveRegisterCommitteeGroups(applications, {
      institution,
      staff,
      classTeacherAssignments,
      managingCommittee,
      managingCommitteesList,
      subCommittees,
      academicClasses,
      academicSections,
      masterBankPayments,
      showUnmaskedNumbers,
    });
    return paginateRegisterGroups(groups, {
      showUnmaskedNumbers,
      masterBankPayments,
      students,
    });
  }, [
    precomputedPages,
    applications,
    institution,
    students,
    staff,
    classTeacherAssignments,
    managingCommittee,
    managingCommitteesList,
    subCommittees,
    academicClasses,
    academicSections,
    masterBankPayments,
    showUnmaskedNumbers,
  ]);

  const sessionSummaryLabel = useMemo(() => {
    const sessions = Array.from(
      new Set(applications.map((a) => (a.admissionSession || '').trim()).filter(Boolean))
    );
    if (sessions.length === 0) return 'সকল সেশন';
    return sessions.map((s) => toBengaliDigitsPreserveLeadingZeros(s)).join(', ');
  }, [applications]);

  const printDateBn = useMemo(() => formatBengaliDateDisplay(printDateIso), [printDateIso]);

  if (pages.length === 0) {
    return (
      <div
        style={{
          width: `${HSP_REGISTER_PAGE_METRICS.pageWidthPx}px`,
          padding: '48px',
          textAlign: 'center',
          backgroundColor: '#ffffff',
          color: '#64748b',
          fontFamily: "'Noto Sans Bengali', 'Hind Siliguri', sans-serif",
          fontSize: '12pt',
        }}
      >
        প্রদর্শনের জন্য কোনো উপবৃত্তির আবেদন পাওয়া যায়নি।
      </div>
    );
  }

  return (
    <div
      data-hsp-register-document="true"
      data-hsp-total-pages={pages.length}
      className="flex flex-col gap-6 print:gap-0 bg-slate-200/70 print:bg-white"
    >
      {pages.map((page, index) => (
        <div
          key={`${page.groupKey}_${page.pageNumber}`}
          className="shadow-xl print:shadow-none"
        >
          <HspRegisterPageSheet
            page={page}
            institution={institution}
            totalApplicationsCount={applications.length}
            sessionSummaryLabel={sessionSummaryLabel}
            authorityLogoUrl={pmeatAuthorityLogoUrl}
            printDateBn={printDateBn}
            isLastPage={index === pages.length - 1}
          />
        </div>
      ))}
    </div>
  );
};
