import React from 'react';
import { Institution, StaffMember } from '../../../types';
import {
  getParentNidUnavailableReasonLabelBn,
  HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS,
  HSP_SPECIAL_ENTRY_CIRCULAR,
} from '../hsp/hspFormDefinition';
import { HspStipendApplication } from '../hsp/hspTypes';
import { deriveHspSpecialEntryInfo } from '../hsp/hspDataResolver';
import { toBengaliDigitsPreserveLeadingZeros } from '../hsp/hspValidation';

export interface ResolvedCertificateSignatory {
  nameBn: string;
  designationBn: string;
  signaturePhoto?: string;
}

/**
 * Resolves the Head of Institution relationally from HR `staff[]` first,
 * falling back cleanly to `institution` master settings (zero hardcoded names).
 */
export function resolveHeadOfInstitutionForCertificate(
  institution: Institution | null | undefined,
  staff: StaffMember[] = []
): ResolvedCertificateSignatory {
  const headStaff = (staff || []).find(
    (s) =>
      (s.status || 'active') === 'active' &&
      (s.id === institution?.headmasterStaffId ||
        s.designationId === 'des_head_teacher' ||
        s.designationId === 'des_principal' ||
        s.designation === 'Head Teacher' ||
        s.designation === 'Principal' ||
        s.designation === 'প্রধান শিক্ষক' ||
        s.designation === 'অধ্যক্ষ' ||
        s.designationBn === 'প্রধান শিক্ষক' ||
        s.designationBn === 'অধ্যক্ষ')
  );

  const nameBn = (
    headStaff?.nameBn ||
    headStaff?.name ||
    institution?.headmasterNameBn ||
    institution?.headmasterName ||
    ''
  ).trim();

  const designationBn = (
    headStaff?.designationBn ||
    (headStaff?.designation === 'Principal'
      ? 'অধ্যক্ষ'
      : headStaff?.designation === 'Head Teacher'
      ? 'প্রধান শিক্ষক'
      : headStaff?.designation) ||
    'প্রধান শিক্ষক / অধ্যক্ষ'
  ).trim();

  const signaturePhoto = headStaff?.signaturePhoto || institution?.headmasterSignature || undefined;

  return { nameBn, designationBn, signaturePhoto };
}

export function formatIsoDateToBnDisplay(isoDate?: string): string {
  const raw = (isoDate || '').trim();
  if (!raw) return '—';
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, yyyy, mm, dd] = match;
    return `${toBengaliDigitsPreserveLeadingZeros(dd)}/${toBengaliDigitsPreserveLeadingZeros(mm)}/${toBengaliDigitsPreserveLeadingZeros(yyyy)}`;
  }
  return toBengaliDigitsPreserveLeadingZeros(raw);
}

export function buildDefaultCertificateMemoNo(
  institution: Institution | null | undefined,
  application: HspStipendApplication
): string {
  const eiinDigits = (institution?.eiin || '').replace(/\D/g, '');
  const year = new Date().getFullYear();
  const sInfo = application.finalizedSnapshot?.studentInfo || application.studentInfo;
  const roll = (sInfo.currentRoll || '01').replace(/\D/g, '') || '01';
  const prefix = eiinDigits ? `প্রত্যয়ন/${eiinDigits}` : 'প্রত্যয়ন/এইচএসপি';
  return toBengaliDigitsPreserveLeadingZeros(`${prefix}/${year}/${roll}`);
}

function getConciseReasonPhraseBn(reason?: string | null): string {
  switch (reason) {
    case 'deceased':
      return 'মৃত';
    case 'divorced':
      return 'পিতা-মাতার বিবাহ বিচ্ছেদজনিত কারণে বিচ্ছিন্ন';
    case 'abroad':
      return 'প্রবাসে অবস্থানরত';
    case 'no_nid':
      return 'জাতীয় পরিচয়পত্র (NID) প্রস্তুত না হওয়া';
    case 'nid_inactive':
      return 'জাতীয় পরিচয়পত্র (NID) সচল/যাচাইযোগ্য না থাকা';
    default:
      return getParentNidUnavailableReasonLabelBn(reason) || 'যৌক্তিক কারণবশত';
  }
}

export interface ParentNidCertificateComposedContent {
  ruleCode: '02a' | '02b' | null;
  openingParagraphBn: string;
  reasonAndRecommendationParagraphBn: string;
  closingLineBn: string;
}

/**
 * Concise, authentic Bangladesh official institutional certificate composer.
 * Zero filler prose, zero repetitive summaries — strictly the essential verified facts
 * required by PMEAT HSP-MIS ‘নতুন শিক্ষার্থী এন্ট্রি (বিশেষ)’ and USEO verification.
 */
export function buildParentNidCertificateContent(
  application: HspStipendApplication
): ParentNidCertificateComposedContent {
  const sInfo = application.finalizedSnapshot?.studentInfo || application.studentInfo;
  const father = application.finalizedSnapshot?.father || application.father;
  const mother = application.finalizedSnapshot?.mother || application.mother;
  const otherRel =
    application.finalizedSnapshot?.otherGuardianRelation || application.otherGuardianRelation;
  const guardian = application.finalizedSnapshot?.selectedGuardian || application.selectedGuardian;
  const addr = application.finalizedSnapshot?.permanentAddress || application.permanentAddress;

  const special = deriveHspSpecialEntryInfo(father, mother);

  const studentNameBn = (sInfo.nameBn || sInfo.nameEn || '—').trim();
  const fatherNameBn = (father.nameBn || father.nameEn || '—').trim();
  const motherNameBn = (mother.nameBn || mother.nameEn || '—').trim();
  const classNameBn = (sInfo.currentClassNameBn || '—').trim();
  const sectionPart = sInfo.currentSectionNameBn ? `, শাখা: ${sInfo.currentSectionNameBn}` : '';
  const rollBn = toBengaliDigitsPreserveLeadingZeros(sInfo.currentRoll || '—');
  const sessionBn = toBengaliDigitsPreserveLeadingZeros(
    sInfo.currentSessionName || sInfo.admissionSession || '—'
  );
  const birthRegBn = toBengaliDigitsPreserveLeadingZeros(sInfo.birthRegistrationNo || '—');

  const addressParts = [
    addr.villageOrHouseBn ? `গ্রাম: ${addr.villageOrHouseBn}` : '',
    addr.unionOrPourashavaBn ? `${addr.unionOrPourashavaBn}` : '',
    addr.upazilaBn ? `উপজেলা: ${addr.upazilaBn}` : '',
    addr.districtBn ? `জেলা: ${addr.districtBn}` : '',
  ].filter(Boolean);
  const addressSegment = addressParts.length > 0 ? `, ${addressParts.join(', ')}` : '';

  const openingParagraphBn = `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${studentNameBn}, পিতা: ${fatherNameBn}, মাতা: ${motherNameBn}, শ্রেণি: ${classNameBn}${sectionPart}, রোল নং: ${rollBn}, শিক্ষাবর্ষ: ${sessionBn}, জন্ম নিবন্ধন নং: ${birthRegBn}${addressSegment} — অত্র প্রতিষ্ঠানের একজন নিয়মিত শিক্ষার্থী।`;

  const otherRelLabelBn =
    HSP_ALLOWED_OTHER_GUARDIAN_RELATIONS.find((r) => r.value === otherRel)?.labelBn ||
    'অনুমোদিত অভিভাবক';

  const guardianNameBn = (guardian.nameBn || guardian.nameEn || '—').trim();
  const guardianNidBn = guardian.nid ? toBengaliDigitsPreserveLeadingZeros(guardian.nid) : '';

  const formatParentAltRegPart = (person: typeof father): string => {
    if (person.nidUnavailableReason === 'deceased') {
      return person.deathRegistrationNo
        ? ` (মৃত্যু নিবন্ধন নং: ${toBengaliDigitsPreserveLeadingZeros(person.deathRegistrationNo)})`
        : '';
    }
    return person.birthRegistrationNo
      ? ` (জন্ম নিবন্ধন নং: ${toBengaliDigitsPreserveLeadingZeros(person.birthRegistrationNo)})`
      : '';
  };

  const fatherAltRegPart = formatParentAltRegPart(father);
  const motherAltRegPart = formatParentAltRegPart(mother);

  let reasonAndRecommendationParagraphBn = '';

  if (special.bothUnavailable) {
    const bothDeceased =
      father.nidUnavailableReason === 'deceased' && mother.nidUnavailableReason === 'deceased';
    const causeSentence = bothDeceased
      ? `উক্ত শিক্ষার্থীর পিতা ${fatherNameBn}${fatherAltRegPart} ও মাতা ${motherNameBn}${motherAltRegPart} উভয়ই মৃত হওয়ায় তাঁদের জাতীয় পরিচয়পত্র (NID) নেই।`
      : `উক্ত শিক্ষার্থীর পিতা ${fatherNameBn} (${getConciseReasonPhraseBn(father.nidUnavailableReason)})${fatherAltRegPart} এবং মাতা ${motherNameBn} (${getConciseReasonPhraseBn(mother.nidUnavailableReason)})${motherAltRegPart}—উভয়েরই জাতীয় পরিচয়পত্র (NID) নেই।`;

    const guardianNidSegment = guardianNidBn ? ` (এনআইডি: ${guardianNidBn})` : '';
    reasonAndRecommendationParagraphBn = `${causeSentence} এমতাবস্থায় সমন্বিত উপবৃত্তি কর্মসূচি (HSP-MIS)-এর ‘${HSP_SPECIAL_ENTRY_CIRCULAR.menuNameBn}’ পদ্ধতিতে ${otherRelLabelBn} ${guardianNameBn}${guardianNidSegment}-কে অভিভাবক এবং শিক্ষার্থীর নিজ নামীয় স্কুল ব্যাংকিং হিসাবের মাধ্যমে এন্ট্রি করার সুপারিশ করা হলো।`;
  } else if (special.fatherUnavailable) {
    const fReason = getConciseReasonPhraseBn(father.nidUnavailableReason);
    const motherNidBn = mother.nid
      ? toBengaliDigitsPreserveLeadingZeros(mother.nid)
      : guardianNidBn;
    const motherNidSegment = motherNidBn ? ` (এনআইডি: ${motherNidBn})` : '';
    reasonAndRecommendationParagraphBn = `উক্ত শিক্ষার্থীর পিতা ${fatherNameBn} ${fReason} হওয়ায় তাঁর জাতীয় পরিচয়পত্র (NID) নেই${fatherAltRegPart}। এমতাবস্থায় সমন্বিত উপবৃত্তি কর্মসূচি (HSP-MIS)-এর ‘${HSP_SPECIAL_ENTRY_CIRCULAR.menuNameBn}’ পদ্ধতিতে বৈধ এনআইডিধারী মাতা ${motherNameBn}${motherNidSegment}-কে অভিভাবক হিসেবে এন্ট্রি করার সুপারিশ করা হলো।`;
  } else if (special.motherUnavailable) {
    const mReason = getConciseReasonPhraseBn(mother.nidUnavailableReason);
    const fatherNidBn = father.nid
      ? toBengaliDigitsPreserveLeadingZeros(father.nid)
      : guardianNidBn;
    const fatherNidSegment = fatherNidBn ? ` (এনআইডি: ${fatherNidBn})` : '';
    reasonAndRecommendationParagraphBn = `উক্ত শিক্ষার্থীর মাতা ${motherNameBn} ${mReason} হওয়ায় তাঁর জাতীয় পরিচয়পত্র (NID) নেই${motherAltRegPart}। এমতাবস্থায় সমন্বিত উপবৃত্তি কর্মসূচি (HSP-MIS)-এর ‘${HSP_SPECIAL_ENTRY_CIRCULAR.menuNameBn}’ পদ্ধতিতে বৈধ এনআইডিধারী পিতা ${fatherNameBn}${fatherNidSegment}-কে অভিভাবক হিসেবে এন্ট্রি করার সুপারিশ করা হলো।`;
  } else {
    reasonAndRecommendationParagraphBn =
      'অত্র প্রতিষ্ঠানের নথিপত্র অনুযায়ী উক্ত শিক্ষার্থীর পিতা ও মাতার তথ্য সঠিক রয়েছে।';
  }

  return {
    ruleCode: special.circularRuleCode,
    openingParagraphBn,
    reasonAndRecommendationParagraphBn,
    closingLineBn: 'আমি শিক্ষার্থীর উজ্জ্বল ভবিষ্যৎ কামনা করছি।',
  };
}

export interface HspParentNidCertificateDocumentProps {
  application: HspStipendApplication;
  institution: Institution | null | undefined;
  staff?: StaffMember[];
  memoNo?: string;
  issueDateIso?: string;
}

/**
 * Authentic Official Institutional Letterhead Pad Certificate (A4 Portrait: 794px × 1123px).
 * Designed cleanly like an official Bangladeshi school/college letterhead pad certificate:
 * crisp pad header, Memo/Date, bold underlined title, concise 2-paragraph formal text,
 * and generous bottom-right Head of Institution signature & seal clearance.
 */
export const HspParentNidCertificateDocument: React.FC<HspParentNidCertificateDocumentProps> = ({
  application,
  institution,
  staff = [],
  memoNo,
  issueDateIso,
}) => {
  const content = buildParentNidCertificateContent(application);
  const signatory = resolveHeadOfInstitutionForCertificate(institution, staff);

  const instNameBn = (institution?.nameBn || institution?.name || '').trim();
  const instNameEn = (institution?.name || '').trim();
  const instAddress = (institution?.addressBn || institution?.address || '').trim();
  const instLogo = institution?.logoUrl || institution?.logo || '';
  const eiinBn = institution?.eiin ? toBengaliDigitsPreserveLeadingZeros(institution.eiin) : '';
  const schoolCodeBn = institution?.schoolCode
    ? toBengaliDigitsPreserveLeadingZeros(institution.schoolCode)
    : '';
  const mpoCodeBn = institution?.mpoCode
    ? toBengaliDigitsPreserveLeadingZeros(institution.mpoCode)
    : '';
  const estYearBn =
    institution?.establishedYear || institution?.established
      ? toBengaliDigitsPreserveLeadingZeros(
          institution?.establishedYear || institution?.established || ''
        )
      : '';

  const effectiveMemoNo =
    (memoNo || '').trim() || buildDefaultCertificateMemoNo(institution, application);
  const effectiveDateBn = formatIsoDateToBnDisplay(
    issueDateIso || new Date().toISOString().slice(0, 10)
  );

  const instLocationLine = [
    institution?.upazilaBn || institution?.upazila || '',
    institution?.districtBn || institution?.district || '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      data-hsp-nid-certificate-page="1"
      style={{
        width: '794px',
        height: '1123px',
        padding: '48px 64px 56px 64px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#0f172a',
        fontFamily: "'Noto Serif Bengali', 'SolaimanLipi', 'Kalpurush', Georgia, serif",
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
      }}
    >
      {/* TOP: OFFICIAL INSTITUTIONAL PAD HEADER + BODY */}
      <div>
        {/* Institution Letterhead Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            paddingBottom: '12px',
          }}
        >
          {/* Left: Institution Logo (only renders logo image if uploaded; clean empty balance otherwise) */}
          <div
            style={{
              width: '78px',
              height: '78px',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {instLogo ? (
              <img
                src={instLogo}
                alt={instNameBn || 'লোগো'}
                crossOrigin="anonymous"
                style={{
                  width: '76px',
                  height: '76px',
                  objectFit: 'contain',
                }}
              />
            ) : null}
          </div>

          {/* Center: Institution Identity */}
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div
              style={{
                fontSize: '24px',
                fontWeight: 900,
                color: '#0f172a',
                lineHeight: 1.22,
              }}
            >
              {instNameBn}
            </div>

            {instNameEn && instNameEn !== instNameBn && (
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#334155',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginTop: '3px',
                  fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
                }}
              >
                {instNameEn}
              </div>
            )}

            {instAddress && (
              <div
                style={{
                  fontSize: '12.5px',
                  fontWeight: 500,
                  color: '#1e293b',
                  marginTop: '3px',
                }}
              >
                {instAddress}
              </div>
            )}

            {(eiinBn || schoolCodeBn || mpoCodeBn || estYearBn) && (
              <div
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: '#334155',
                  marginTop: '4px',
                  display: 'flex',
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                {eiinBn && <span>EIIN: {eiinBn}</span>}
                {schoolCodeBn && <span>কোড: {schoolCodeBn}</span>}
                {mpoCodeBn && <span>এমপিও: {mpoCodeBn}</span>}
                {estYearBn && <span>স্থাপিত: {estYearBn} খ্রি.</span>}
              </div>
            )}

            {(institution?.mobile || institution?.email) && (
              <div
                style={{
                  fontSize: '11px',
                  color: '#475569',
                  marginTop: '3px',
                  display: 'flex',
                  justifyContent: 'center',
                  flexWrap: 'wrap',
                  gap: '14px',
                }}
              >
                {institution?.mobile && (
                  <span>মোবাইল: {toBengaliDigitsPreserveLeadingZeros(institution.mobile)}</span>
                )}
                {institution?.email && <span>ইমেইল: {institution.email}</span>}
              </div>
            )}
          </div>

          {/* Right: Symmetric Spacer */}
          <div style={{ width: '78px', flexShrink: 0 }} />
        </div>

        {/* Classic Official Letterhead Double Rule */}
        <div style={{ borderBottom: '2.5px solid #0f172a', width: '100%' }} />
        <div style={{ borderBottom: '1px solid #475569', width: '100%', marginTop: '2px' }} />

        {/* Memo No & Date Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '13.5px',
            fontWeight: 600,
            color: '#0f172a',
            paddingTop: '14px',
          }}
        >
          <div>স্মারক নং: {effectiveMemoNo}</div>
          <div>তারিখ: {effectiveDateBn} খ্রি.</div>
        </div>

        {/* Centered Official Title */}
        <div style={{ textAlign: 'center', marginTop: '44px', marginBottom: '38px' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: '24px',
              fontWeight: 900,
              color: '#0f172a',
              borderBottom: '2px solid #0f172a',
              paddingBottom: '4px',
              paddingLeft: '28px',
              paddingRight: '28px',
              letterSpacing: '0.06em',
            }}
          >
            প্রত্যয়নপত্র
          </span>
        </div>

        {/* Concise Formal Bengali Body (2 Crisp Paragraphs + 1 Closing Line) */}
        <div
          style={{
            fontSize: '15.5px',
            lineHeight: 2.15,
            textAlign: 'justify',
            color: '#0f172a',
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
            paddingLeft: '6px',
            paddingRight: '6px',
          }}
        >
          <p style={{ margin: 0, textIndent: '38px' }}>{content.openingParagraphBn}</p>
          <p style={{ margin: 0, textIndent: '38px' }}>
            {content.reasonAndRecommendationParagraphBn}
          </p>
          <p style={{ margin: 0, textIndent: '38px' }}>{content.closingLineBn}</p>
        </div>
      </div>

      {/* BOTTOM: CLASSIC HEAD OF INSTITUTION SIGNATURE & SEAL BLOCK */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          paddingBottom: '26px',
          paddingRight: '10px',
        }}
      >
        <div style={{ width: '280px', textAlign: 'center' }}>
          <div
            style={{
              height: '86px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              paddingBottom: '6px',
            }}
          >
            {signatory.signaturePhoto && (
              <img
                src={signatory.signaturePhoto}
                alt="প্রতিষ্ঠান প্রধানের স্বাক্ষর"
                crossOrigin="anonymous"
                style={{
                  maxHeight: '66px',
                  maxWidth: '190px',
                  objectFit: 'contain',
                }}
              />
            )}
          </div>
          <div style={{ borderTop: '1.5px solid #0f172a', paddingTop: '6px' }}>
            {signatory.nameBn && (
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#0f172a' }}>
                {signatory.nameBn}
              </div>
            )}
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#1e293b' }}>
              {signatory.designationBn}
            </div>
            {instNameBn && (
              <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', marginTop: '2px' }}>
                {instNameBn}
              </div>
            )}
            {instLocationLine && (
              <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '1px' }}>
                {instLocationLine}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
