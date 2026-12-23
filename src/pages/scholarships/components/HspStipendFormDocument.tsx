import React from 'react';
import { Institution, Student } from '../../../types';
import {
  getHspFormDefinition,
  getMfsProviderLabelBn,
  getOptionLabelBn,
  getOtherGuardianRelationLabelBn,
  HspQuestionDefinition,
} from '../hsp/hspFormDefinition';
import { HspStipendApplication } from '../hsp/hspTypes';
import { toBengaliDigitsPreserveLeadingZeros } from '../hsp/hspValidation';
import { ScholarshipLogoRenderer } from './ScholarshipLogoRenderer';
import { useAppStore } from '../../../store/useAppStore';

export const A4_LOGICAL_WIDTH = 794;
export const A4_LOGICAL_HEIGHT = 1123;

export interface HspStipendFormDocumentProps {
  application: HspStipendApplication;
  student?: Student;
  institution?: Institution;
  isPrint?: boolean;
}

function TickBox({
  checked,
  label,
  testId,
}: {
  checked: boolean;
  label?: string;
  testId?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      {label && <span className="text-[#0F172A]">{label}</span>}
      <span
        data-testid={testId}
        data-checked={checked ? 'true' : 'false'}
        className={`inline-flex items-center justify-center w-[19px] h-[19px] border-[1.45px] shrink-0 transition-colors ${
          checked
            ? 'border-[#1E3A8A] bg-[#EEF2FF]'
            : 'border-[#0F172A] bg-white'
        }`}
      >
        {checked && (
          <svg
            viewBox="0 0 16 16"
            className="w-[14px] h-[14px] text-[#1E3A8A]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="3.2 8.5 6.8 12 13 4.5" />
          </svg>
        )}
      </span>
    </span>
  );
}

function InlineFieldBox({
  value,
  placeholder,
  mono = false,
  uppercase = false,
  className = '',
  heightClass = 'min-h-[35px]',
}: {
  value?: string;
  placeholder?: string;
  mono?: boolean;
  uppercase?: boolean;
  className?: string;
  heightClass?: string;
}) {
  const trimmed = value?.trim() || '';
  return (
    <div
      className={`border-[1.25px] border-[#0F172A] bg-white px-2.5 py-0.5 flex items-center overflow-hidden ${heightClass} ${className}`}
    >
      {trimmed ? (
        <span
          className={`text-[14.5px] leading-[1.2] font-bold text-[#0F172A] truncate ${
            mono ? 'font-mono tracking-tight tabular-nums' : ''
          } ${uppercase ? 'uppercase' : ''}`}
        >
          {trimmed}
        </span>
      ) : placeholder ? (
        <span className="text-[11.5px] text-[#94A3B8] w-full text-center">
          {placeholder}
        </span>
      ) : null}
    </div>
  );
}

function SurveyInlineOption({
  selected,
  label,
}: {
  selected: boolean;
  label: string;
}) {
  return (
    <span
      data-selected={selected ? 'true' : 'false'}
      className={`inline-flex items-center gap-0.5 px-1.5 py-[0.5px] rounded-[999px] transition-colors ${
        selected
          ? 'border-[1.45px] border-[#1E3A8A] bg-[#EEF2FF] text-[#1E3A8A] font-bold'
          : 'text-[#0F172A]'
      }`}
    >
      {selected && (
        <svg
          viewBox="0 0 14 14"
          className="w-[11.5px] h-[11.5px] shrink-0 text-[#1E3A8A]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="2.5 7.5 5.5 10.5 11.5 3.5" />
        </svg>
      )}
      <span>{label}</span>
    </span>
  );
}

function PageSignatureFooter({
  pageNumberBn,
  showSignatures = true,
  compact = false,
}: {
  pageNumberBn: string;
  showSignatures?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'mt-auto pt-1.5' : 'mt-auto pt-2'}>
      {showSignatures && (
        <div className="flex items-end justify-between gap-8 px-1 pb-1.5">
          <div className="w-[210px] flex flex-col items-start">
            <div className="h-[28px] w-[155px] border-b border-[#0F172A]/40 mb-1" />
            <div className="text-[12.5px] font-bold text-[#0F172A]">
              অভিভাবকের স্বাক্ষর/টিপসই
            </div>
          </div>

          <div className="w-[230px] flex flex-col items-end">
            <div className="h-[28px] w-[155px] border-b border-[#0F172A]/40 mb-1" />
            <div className="text-[12.5px] font-bold text-[#0F172A]">
              আবেদনকারী শিক্ষার্থীর স্বাক্ষর
            </div>
          </div>
        </div>
      )}

      <div className="text-center pt-1.5 border-t border-[#E2E8F0]">
        <div className="text-[12.5px] font-bold text-[#0F172A]">
          পৃষ্ঠা {pageNumberBn} (৫)
        </div>
      </div>
    </div>
  );
}

const SurveyQuestionRow: React.FC<{
  question: HspQuestionDefinition;
  familyAnswers: Record<string, any>;
}> = ({ question, familyAnswers }) => {
  const rawVal = familyAnswers[question.key];
  const answerLabel = getOptionLabelBn(question, rawVal);

  const isOptionSelected = (optValue: string): boolean => {
    if (Array.isArray(rawVal)) {
      return rawVal.includes(optValue);
    }
    return rawVal === optValue;
  };

  // Q17 out-of-range actual family members (e.g. 2 or 7+) — NEVER coerce into 3–6
  const actualMembers =
    question.number === 17 ? familyAnswers.q17_actualFamilyMembers : undefined;
  const isOutOfRangeQ17 =
    question.number === 17 &&
    typeof actualMembers === 'number' &&
    ![3, 4, 5, 6].includes(actualMembers);

  // Q19 ethnic minority group name inline dotted blank
  const ethnicName =
    question.number === 19 && rawVal === 'yes'
      ? String(familyAnswers.q19_ethnicGroupName || '').trim()
      : '';

  const hasParenthesizedOptions = question.number >= 6;
  const hasAnswer = Boolean(answerLabel) || isOutOfRangeQ17;

  return (
    <div data-question-no={question.number} className="flex gap-2">
      <span className="font-bold w-[24px] shrink-0">{question.numberBn}।</span>
      <div className="flex-1 min-w-0">
        <span>{question.questionBn} </span>
        <span
          data-testid={hasAnswer ? `pdf-q${question.number}-answer` : undefined}
          data-answer={
            answerLabel ||
            (isOutOfRangeQ17
              ? `প্রকৃত সংখ্যা: ${toBengaliDigitsPreserveLeadingZeros(actualMembers)} জন`
              : undefined)
          }
        >
          {hasParenthesizedOptions ? '(' : ''}
          {question.options.map((opt, idx) => (
            <React.Fragment key={opt.value}>
              {idx > 0 ? '/' : ''}
              <SurveyInlineOption
                selected={isOptionSelected(opt.value)}
                label={opt.labelBn}
              />
            </React.Fragment>
          ))}
          {hasParenthesizedOptions ? ')' : ''}
        </span>

        {/* Q17 out-of-range actual count shown cleanly without wrongly circling ৬ জন */}
        {isOutOfRangeQ17 && (
          <span className="inline-flex items-center ml-1.5 px-1.5 py-[0.5px] rounded-[999px] border-[1.45px] border-[#1E3A8A] bg-[#EEF2FF] text-[#1E3A8A] font-bold text-[11px]">
            প্রকৃত সংখ্যা: {toBengaliDigitsPreserveLeadingZeros(actualMembers)} জন
          </span>
        )}

        {/* Q19 inline dotted ethnic group name */}
        {question.number === 19 ? (
          <>
            {' '}
            <span>
              (হ্যাঁ হলে ক্ষুদ্র নৃ-গোষ্ঠীর নাম{' '}
              <span className="inline-block min-w-[78px] border-b border-dotted border-[#0F172A] px-1 font-bold text-[#1E3A8A]">
                {ethnicName}
              </span>
              )।
            </span>
          </>
        ) : question.helperNoteBn ? (
          <>
            {' '}
            <span>{question.helperNoteBn}</span>
          </>
        ) : (
          <span>।</span>
        )}
      </div>
    </div>
  );
};

/**
 * Official 5-Page PMEAT HSP Stipend Application Form Vector Renderer.
 * Matches exact official A4 geometry (794px x 1123px per page), boxed fields,
 * indigo-blue SVG TickBoxes, pill-circled inline survey answers (Q01–Q30),
 * blank inactive payment tables, blank pre-decision committee boxes, and Page 5 rules.
 * 100% bound to real relational database records with zero hardcoded data or external links.
 */
export const HspStipendFormDocument: React.FC<HspStipendFormDocumentProps> = ({
  application,
  student,
  isPrint = false,
}) => {
  // Immutable snapshot precedence for finalized historical records
  const snap = application.finalizedSnapshot;
  const templateVersion = snap?.templateVersion || application.templateVersion;
  const def = getHspFormDefinition(templateVersion);

  const sInfo = snap?.studentInfo || application.studentInfo;
  const father = snap?.father || application.father;
  const mother = snap?.mother || application.mother;
  const gSel = snap?.guardianSelection ?? application.guardianSelection;
  const otherRel = snap?.otherGuardianRelation ?? application.otherGuardianRelation;
  const guardian = snap?.selectedGuardian || application.selectedGuardian;
  const pay = snap?.payment || application.payment;
  const permAddr = snap?.permanentAddress || application.permanentAddress;
  const presAddr =
    (snap ? snap.presentAddressSameAsPermanent : application.presentAddressSameAsPermanent)
      ? permAddr
      : snap?.presentAddress || application.presentAddress;
  const instInfo = snap?.institutionInfo || application.institutionInfo;
  const answers = snap?.familyAnswers || application.familyAnswers;
  const committee = application.committeeReview;

  const photoSrc = sInfo.photoRef || student?.photo || student?.photoUrl;

  // Payment channel active flags (inactive tables MUST remain strictly blank)
  const isOnlineBank =
    pay.serviceType === 'general_banking' || pay.serviceType === 'school_banking';
  const isAgentBank = pay.serviceType === 'agent_banking';
  const isMobileBank = pay.serviceType === 'mobile_banking';

  // Page 2 owner ticks (preserves Student + Agent Banking tick policy)
  const tickFatherOwner = pay.accountOwner === 'father';
  const tickMotherOwner = pay.accountOwner === 'mother';
  const tickStudentSchoolOwner =
    pay.accountOwner === 'student' &&
    (pay.serviceType === 'school_banking' ||
      (pay.serviceType === 'agent_banking' &&
        pay.studentAgentOwnerTickPolicy === 'tick_student_box'));

  const page3Questions = def.questions.filter((q) => q.page === 3);
  const page4Questions = def.questions.filter((q) => q.page === 4);

  const sheetBaseClass = `hsp-form-page upobritti-a4-page bg-white text-[#0F172A] select-none flex flex-col box-border ${
    isPrint ? '' : 'border border-[#CBD5E1] shadow-md print:shadow-none print:border-none'
  }`;

  const basePageStyle = (pageNum: number): React.CSSProperties => ({
    width: `${A4_LOGICAL_WIDTH}px`,
    minHeight: `${A4_LOGICAL_HEIGHT}px`,
    padding: pageNum === 1 ? '28px 44px 22px 44px' : '32px 44px 22px 44px',
    boxSizing: 'border-box',
    backgroundColor: '#ffffff',
    color: '#0F172A',
    fontFamily: "'Noto Serif Bengali', 'Kalpurush', 'SolaimanLipi', 'Noto Sans Bengali', sans-serif",
    pageBreakAfter: pageNum === 5 ? 'auto' : 'always',
    breakAfter: pageNum === 5 ? 'auto' : 'page',
  });

  return (
    <div
      id={`hsp-stipend-5page-doc-${application.id}`}
      data-template-version={templateVersion}
      className="flex flex-col gap-6 print:gap-0 bg-slate-200/70 print:bg-white items-center"
    >
      {/* ===================== PAGE 1 (5) ===================== */}
      <section
        data-hsp-page="1"
        data-page-index={0}
        className={sheetBaseClass}
        style={basePageStyle(1)}
      >
        {/* Top Official Government Header */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="w-[74px] h-[74px] flex items-center justify-center shrink-0">
            <ScholarshipLogoRenderer type="govt" height={66} />
          </div>

          <div className="flex-1 text-center leading-[1.35]">
            <div className="text-[15.5px] font-semibold text-[#0F172A]">
              {def.header.govtTitleBn}
            </div>
            <div className="text-[15.5px] font-bold text-[#0F172A]">
              {def.header.trustTitleBn}
            </div>
            <div className="text-[14.5px] font-semibold text-[#0F172A]">
              {def.header.programTitleBn}
            </div>
            <div className="text-[13px] text-[#0F172A]">
              {def.header.addressBn}
            </div>
          </div>

          <div className="w-[74px] h-[74px] flex items-center justify-center shrink-0">
            <ScholarshipLogoRenderer type="pm_trust" height={66} />
          </div>
        </div>

        {/* True-Centered Title + Session + Personal Info Header with Right-Anchored Photo Box */}
        <div className="relative mt-1.5 min-h-[118px]">
          <div className="text-center">
            <h2 className="inline-block text-[18.5px] font-bold text-[#0F172A] border-b-[1.6px] border-[#0F172A] pb-0.5">
              {def.header.formTitleBn}
            </h2>
          </div>

          <div className="mt-3 pr-[112px] flex items-center gap-2 text-[13.5px]">
            <span className="font-semibold text-[#0F172A]">
              ভর্তির শিক্ষাবর্ষ/সেশন:
            </span>
            <span className="min-w-[168px] px-2.5 py-0.5 border-b border-dotted border-[#64748B] text-[15.5px] font-bold text-[#0F172A]">
              {toBengaliDigitsPreserveLeadingZeros(sInfo.admissionSession) || ''}
            </span>
          </div>

          <div className="text-center mt-3.5">
            <span className="inline-block text-[15.5px] font-bold text-[#0F172A] border-b-[1.4px] border-[#0F172A] pb-0.5">
              শিক্ষার্থীর ব্যক্তিগত তথ্য
            </span>
          </div>

          {/* Student Photo Box (Right-anchored so titles stay 100% center-aligned) */}
          <div className="absolute right-0 top-[2px] w-[100px] h-[116px] border-[1.25px] border-[#475569] bg-white flex items-center justify-center overflow-hidden">
            {photoSrc ? (
              <img
                src={photoSrc}
                alt="আবেদনকারী শিক্ষার্থীর ছবি"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center text-[11.5px] leading-[1.35] text-[#64748B] px-1">
                আবেদনকারী
                <br />
                শিক্ষার্থীর ছবি
              </div>
            )}
          </div>
        </div>

        {/* Personal Info Grid Matching Official Box Geometry */}
        <div className="mt-3 space-y-[8.5px] text-[13px]">
          {/* Row 1: Board Reg No */}
          <div className="flex items-center gap-2">
            <span className="w-[196px] shrink-0 font-medium text-[#0F172A]">
              শিক্ষার্থীর বোর্ড রেজিস্ট্রেশন নম্বর:
            </span>
            <InlineFieldBox
              value={toBengaliDigitsPreserveLeadingZeros(sInfo.boardRegistrationNo)}
              mono
              className="flex-1"
              heightClass="h-[34px]"
            />
          </div>

          {/* Row 2: Current Class */}
          <div className="flex items-center gap-2">
            <span className="w-[146px] shrink-0 font-medium text-[#0F172A]">
              শিক্ষার্থীর বর্তমান শ্রেণি:
            </span>
            <InlineFieldBox
              value={sInfo.currentClassNameBn}
              className="w-[192px]"
              heightClass="h-[34px]"
            />
          </div>

          {/* Row 3: Birth Cert + DOB */}
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-7 flex items-center gap-2">
              <span className="w-[104px] shrink-0 font-medium leading-[1.2]">
                শিক্ষার্থীর জন্ম সনদ নম্বর:
              </span>
              <InlineFieldBox
                value={toBengaliDigitsPreserveLeadingZeros(sInfo.birthRegistrationNo)}
                placeholder="(১৭ ডিজিট)"
                mono
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
            <div className="col-span-5 flex items-center gap-2">
              <span className="w-[78px] shrink-0 font-medium leading-[1.2]">
                শিক্ষার্থীর জন্ম তারিখ:
              </span>
              <InlineFieldBox
                value={toBengaliDigitsPreserveLeadingZeros(sInfo.dateOfBirth)}
                mono
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
          </div>

          {/* Row 4: Name (BN) + Name (EN) */}
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[86px] shrink-0 font-medium leading-[1.2]">
                শিক্ষার্থীর নাম (বাংলা):
              </span>
              <InlineFieldBox
                value={sInfo.nameBn}
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[86px] shrink-0 font-medium leading-[1.2]">
                শিক্ষার্থীর নাম (ইংরেজি):
              </span>
              <InlineFieldBox
                value={sInfo.nameEn}
                uppercase
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
          </div>

          {/* Row 5: Gender Checkboxes */}
          <div className="pt-0.5 space-y-1">
            <div className="font-semibold text-[#0F172A]">
              শিক্ষার্থীর জেন্ডার (টিক চিহ্ন দিন):
            </div>
            <div className="flex flex-wrap items-center gap-5 pl-1 text-[13.5px]">
              <TickBox label="ছেলে" checked={sInfo.gender === 'Male'} testId="pdf-gender-male" />
              <TickBox label="মেয়ে" checked={sInfo.gender === 'Female'} testId="pdf-gender-female" />
              <div className="inline-flex items-center gap-2">
                <TickBox label="তৃতীয় লিঙ্গ" checked={sInfo.gender === 'Other'} testId="pdf-gender-other" />
                <span className="text-[12px] text-[#334155]">
                  (তৃতীয় লিঙ্গ হলে প্রমাণপত্র সংযুক্ত করতে হবে)
                </span>
              </div>
            </div>
          </div>

          {/* Row 6: Birthplace + Nationality */}
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[110px] shrink-0 font-medium">
                শিক্ষার্থীর জন্মস্থান:
              </span>
              <InlineFieldBox
                value={sInfo.birthPlace}
                className="flex-1"
                heightClass="h-[35px]"
              />
            </div>
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[114px] shrink-0 font-medium">
                শিক্ষার্থীর জাতীয়তা:
              </span>
              <InlineFieldBox
                value={def.printedDefaults.nationalityBn}
                className="flex-1"
                heightClass="h-[35px]"
              />
            </div>
          </div>

          {/* Row 7: Religion + Occupation */}
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[92px] shrink-0 font-medium">
                শিক্ষার্থীর ধর্ম:
              </span>
              <InlineFieldBox
                value={sInfo.religion}
                className="flex-1"
                heightClass="h-[35px]"
              />
            </div>
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[54px] shrink-0 font-medium">পেশা:</span>
              <InlineFieldBox
                value={def.printedDefaults.occupationBn}
                className="flex-1"
                heightClass="h-[35px]"
              />
            </div>
          </div>
        </div>

        {/* Father Section */}
        <div className="mt-3.5 space-y-[8px] text-[13px]">
          <div className="font-bold text-[14px] text-[#0F172A]">পিতার তথ্য:</div>
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-7 flex items-center gap-2">
              <span className="w-[100px] shrink-0 font-medium">পিতার এনআইডি:</span>
              <InlineFieldBox
                value={toBengaliDigitsPreserveLeadingZeros(father.nid)}
                placeholder="(১০ অথবা ১৭ ডিজিট)"
                mono
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
            <div className="col-span-5 flex items-center gap-2">
              <span className="w-[72px] shrink-0 font-medium leading-[1.2]">
                পিতার জন্ম তারিখ:
              </span>
              <InlineFieldBox
                value={toBengaliDigitsPreserveLeadingZeros(father.dob)}
                mono
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[74px] shrink-0 font-medium leading-[1.2]">
                পিতার নাম (বাংলা):
              </span>
              <InlineFieldBox
                value={father.nameBn}
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[74px] shrink-0 font-medium leading-[1.2]">
                পিতার নাম (ইংরেজি):
              </span>
              <InlineFieldBox
                value={father.nameEn}
                uppercase
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
          </div>
        </div>

        {/* Mother Section */}
        <div className="mt-3.5 space-y-[8px] text-[13px]">
          <div className="font-bold text-[14px] text-[#0F172A]">মাতার তথ্য:</div>
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-7 flex items-center gap-2">
              <span className="w-[100px] shrink-0 font-medium">মাতার এনআইডি:</span>
              <InlineFieldBox
                value={toBengaliDigitsPreserveLeadingZeros(mother.nid)}
                placeholder="(১০ অথবা ১৭ ডিজিট)"
                mono
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
            <div className="col-span-5 flex items-center gap-2">
              <span className="w-[72px] shrink-0 font-medium leading-[1.2]">
                মাতার জন্ম তারিখ:
              </span>
              <InlineFieldBox
                value={toBengaliDigitsPreserveLeadingZeros(mother.dob)}
                mono
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-12 gap-2 items-center">
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[74px] shrink-0 font-medium leading-[1.2]">
                মাতার নাম (বাংলা):
              </span>
              <InlineFieldBox
                value={mother.nameBn}
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
            <div className="col-span-6 flex items-center gap-2">
              <span className="w-[74px] shrink-0 font-medium leading-[1.2]">
                মাতার নাম (ইংরেজি):
              </span>
              <InlineFieldBox
                value={mother.nameEn}
                uppercase
                className="flex-1"
                heightClass="h-[38px]"
              />
            </div>
          </div>
        </div>

        {/* Guardian Section */}
        <div className="mt-3.5 space-y-1.5 text-[13px]">
          <div>
            <span className="inline-block font-bold text-[14px] text-[#0F172A] border-b-[1.3px] border-[#0F172A]">
              অভিভাবকের তথ্য:
            </span>
          </div>
          <div className="font-medium text-[#0F172A]">
            শিক্ষার্থীর অভিভাবক কে (টিক চিহ্ন দিন):
          </div>
          <div className="flex flex-wrap items-center gap-8 pl-1 text-[13.5px]">
            <TickBox label="পিতা" checked={gSel === 'father'} testId="pdf-guardian-father" />
            <TickBox label="মাতা" checked={gSel === 'mother'} testId="pdf-guardian-mother" />
            <div className="inline-flex items-center gap-1.5">
              <TickBox label="অন্যান্য অভিভাবক" checked={gSel === 'other'} testId="pdf-guardian-other" />
              {gSel === 'other' && otherRel && (
                <span className="text-[12.5px] font-bold text-[#1E3A8A] underline">
                  ({getOtherGuardianRelationLabelBn(otherRel)})
                </span>
              )}
            </div>
          </div>
          <p className="text-[12.2px] leading-[1.48] text-[#1E293B]">
            {def.otherGuardianRuleNoteBn}
          </p>
        </div>

        <PageSignatureFooter pageNumberBn="১" compact />
      </section>

      {/* ===================== PAGE 2 (5) ===================== */}
      <section
        data-hsp-page="2"
        data-page-index={1}
        className={sheetBaseClass}
        style={basePageStyle(2)}
      >
        <p className="text-[13.5px] font-medium text-[#0F172A] mb-2">
          উপবৃত্তির অর্থ প্রাপ্তির জন্য অভিভাবক হিসাবে যাকে নির্বাচিত করা হয়েছে তার তথ্য নিম্নে প্রদান করুন
        </p>

        {/* Selected Guardian Table */}
        <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[13px]">
          <tbody>
            <tr>
              <td className="border border-[#0F172A] px-3 py-1.5 w-[26%] leading-[1.2] font-medium h-[42px]">
                অভিভাবকের এনআইডি:
                <br />
                <span className="text-[11.5px]">(১০ অথবা ১৭ ডিজিট)</span>
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 w-[35%] font-mono tabular-nums text-[15px] font-bold text-[#0F172A]">
                {toBengaliDigitsPreserveLeadingZeros(guardian.nid)}
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 w-[14%] leading-[1.2] font-medium">
                জন্ম তারিখ:
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 w-[25%] font-mono tabular-nums text-[15px] font-bold text-[#0F172A]">
                {toBengaliDigitsPreserveLeadingZeros(guardian.dob)}
              </td>
            </tr>
            <tr>
              <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                নাম (বাংলা):
              </td>
              <td
                colSpan={3}
                className="border border-[#0F172A] px-3 py-1.5 text-[15.5px] font-bold text-[#0F172A]"
              >
                {guardian.nameBn}
              </td>
            </tr>
            <tr>
              <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                নাম (ইংরেজি):
              </td>
              <td
                colSpan={3}
                className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold uppercase text-[#0F172A]"
              >
                {guardian.nameEn}
              </td>
            </tr>
            <tr>
              <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                মোবাইল নম্বর
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 font-mono tabular-nums text-[15px] font-bold text-[#0F172A]">
                {toBengaliDigitsPreserveLeadingZeros(guardian.mobile)}
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 font-medium">
                পেশা:
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold text-[#0F172A]">
                {guardian.occupation}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Payment Selection Checkboxes */}
        <div className="mt-3 space-y-2 text-[13px]">
          <div>
            <span className="inline-block font-bold text-[14.5px] border-b-[1.35px] border-[#0F172A]">
              পেমেন্ট সংক্রান্ত তথ্য:
            </span>
          </div>

          <div className="space-y-1">
            <div className="font-semibold text-[#0F172A]">
              শিক্ষার্থী নিম্নোক্ত কোন্ হিসাবধারীর নামে উপবৃত্তির অর্থ পেতে ইচ্ছুক (টিক চিহ্ন দিন):
            </div>
            <div className="flex flex-wrap items-center gap-6 pl-1 text-[13.5px]">
              <TickBox label="পিতার নামীয় হিসাব" checked={tickFatherOwner} testId="pdf-owner-father" />
              <TickBox label="মাতার নামীয় হিসাব" checked={tickMotherOwner} testId="pdf-owner-mother" />
              <TickBox
                label="নিজ নামীয় স্কুল ব্যাংকিং হিসাব"
                checked={tickStudentSchoolOwner}
                testId="pdf-owner-student"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-semibold text-[#0F172A]">
              শিক্ষার্থী নিম্নোক্ত কোন্ আর্থিক সেবার মাধ্যমে উপবৃত্তির অর্থ পেতে ইচ্ছুক (টিক চিহ্ন দিন):
            </div>
            <div className="flex flex-wrap items-center gap-5 pl-1 text-[13.5px]">
              <TickBox
                label="ব্যাংক একাউন্ট/স্কুল ব্যাংকিং একাউন্ট"
                checked={isOnlineBank}
                testId="pdf-service-online"
              />
              <TickBox
                label="এজেন্ট ব্যাংকিং একাউন্ট"
                checked={isAgentBank}
                testId="pdf-service-agent"
              />
              <TickBox
                label="মোবাইল ব্যাংকিং একাউন্ট"
                checked={isMobileBank}
                testId="pdf-service-mfs"
              />
            </div>
          </div>
        </div>

        {/* 1. Online Bank Table (strictly blank if inactive) */}
        <div className="mt-3" data-testid="pdf-table-online-bank">
          <div className="text-[13.5px] font-bold mb-1">
            অনলাইন ব্যাংক একাউন্ট (জেনারেল ব্যাংকিং/স্কুল ব্যাংকিং):
          </div>
          <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[13px]">
            <tbody>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 w-[45%] font-medium h-[36px]">
                  ব্যাংকের নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 w-[55%] text-[15px] font-bold">
                  {isOnlineBank ? pay.bankName : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  শাখার নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold">
                  {isOnlineBank ? pay.branchName : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  একাউন্টধারীর নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold uppercase">
                  {isOnlineBank ? pay.accountHolderName : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  ব্যাংক একাউন্ট নম্বর (১৩ থেকে ১৭ সংখ্যা):
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 font-mono tabular-nums text-[15px] font-bold">
                  {isOnlineBank ? toBengaliDigitsPreserveLeadingZeros(pay.accountNumber) : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 2. Agent Bank Table (strictly blank if inactive) */}
        <div className="mt-2.5" data-testid="pdf-table-agent-bank">
          <div className="text-[13.5px] font-bold leading-[1.3] mb-1">
            অথবা
            <br />
            এজেন্ট ব্যাংকিং একাউন্ট,
          </div>
          <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[13px]">
            <tbody>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 w-[45%] font-medium h-[36px]">
                  ব্যাংকের নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 w-[55%] text-[15px] font-bold">
                  {isAgentBank ? pay.agentBankName : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  শাখার নাম (স্ব স্ব ব্যাংকের এজেন্ট ব্যাংকিং):
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold">
                  {isAgentBank ? pay.agentBranchName : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  একাউন্টধারীর নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold uppercase">
                  {isAgentBank ? pay.agentAccountHolderName : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  এজেন্ট ব্যাংকিং একাউন্ট নম্বর (১৩ থেকে ১৭ সংখ্যা):
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 font-mono tabular-nums text-[15px] font-bold">
                  {isAgentBank ? toBengaliDigitsPreserveLeadingZeros(pay.agentAccountNumber) : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3. Mobile Bank Table (strictly blank if inactive) */}
        <div className="mt-2.5" data-testid="pdf-table-mobile-bank">
          <div className="text-[13.5px] font-bold leading-[1.3] mb-1">
            অথবা
            <br />
            মোবাইল ব্যাংকিং একাউন্ট,
          </div>
          <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[13px]">
            <tbody>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 w-[45%] font-medium h-[36px]">
                  মোবাইল ব্যাংকিং এর নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 w-[55%] text-[15px] font-bold">
                  {isMobileBank
                    ? getMfsProviderLabelBn(
                        pay.mfsProvider,
                        useAppStore.getState().masterBankPayments
                      )
                    : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 leading-[1.2] font-medium h-[42px]">
                  মোবাইল ব্যাংকিং একাউন্ট নম্বর (১১ সংখ্যা):
                  <br />
                  <span className="text-[11.5px]">
                    (অভিভাবকের এনআইডি দিয়ে একাউন্ট খুলতে হবে)
                  </span>
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 font-mono tabular-nums text-[15.5px] font-bold">
                  {isMobileBank ? toBengaliDigitsPreserveLeadingZeros(pay.mfsAccountNumber) : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[36px]">
                  একাউন্টধারীর নাম:
                </td>
                <td className="border border-[#0F172A] px-3 py-1.5 text-[15px] font-bold uppercase">
                  {isMobileBank ? pay.mfsAccountHolderName : ''}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PageSignatureFooter pageNumberBn="২" compact />
      </section>

      {/* ===================== PAGE 3 (5) ===================== */}
      <section
        data-hsp-page="3"
        data-page-index={2}
        className={sheetBaseClass}
        style={basePageStyle(3)}
      >
        {/* Permanent Address */}
        <div>
          <div className="text-[13.5px] font-bold mb-1.5">শিক্ষার্থীর স্থায়ী ঠিকানা:</div>
          <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[12.5px]">
            <tbody>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[18%] font-medium h-[40px]">বিভাগ</td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[29%] text-[14.5px] font-bold break-words">
                  {permAddr.divisionBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[23%] leading-[1.2] font-medium">
                  ইউনিয়ন/ পৌরসভা/ সিটি কর্পোরেশন
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[30%] text-[14.5px] font-bold break-words">
                  {permAddr.unionOrPourashavaBn}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium h-[36px]">জেলা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {permAddr.districtBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium">ওয়ার্ড নং</td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-mono tabular-nums text-[14.5px] font-bold">
                  {toBengaliDigitsPreserveLeadingZeros(permAddr.wardNo)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium h-[36px]">উপজেলা/থানা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {permAddr.upazilaBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium">গ্রাম/বাসার নম্বর</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {permAddr.villageOrHouseBn}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Present Address */}
        <div className="mt-3">
          <div className="text-[13.5px] font-bold mb-1.5">শিক্ষার্থীর বর্তমান ঠিকানা:</div>
          <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[12.5px]">
            <tbody>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[18%] font-medium h-[40px]">বিভাগ</td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[29%] text-[14.5px] font-bold break-words">
                  {presAddr.divisionBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[23%] leading-[1.2] font-medium">
                  ইউনিয়ন/ পৌরসভা/ সিটি কর্পোরেশন
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[30%] text-[14.5px] font-bold break-words">
                  {presAddr.unionOrPourashavaBn}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium h-[36px]">জেলা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {presAddr.districtBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium">ওয়ার্ড নং</td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-mono tabular-nums text-[14.5px] font-bold">
                  {toBengaliDigitsPreserveLeadingZeros(presAddr.wardNo)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium h-[36px]">উপজেলা/থানা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {presAddr.upazilaBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium">গ্রাম/বাসার নম্বর</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {presAddr.villageOrHouseBn}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Academic Info */}
        <div className="mt-3">
          <div className="text-[13.5px] font-bold mb-1.5">শিক্ষার্থীর বর্তমান শিক্ষাগত তথ্য:</div>
          <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[12.5px]">
            <tbody>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[18%] font-medium h-[36px]">বিভাগ</td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[29%] text-[14.5px] font-bold break-words">
                  {instInfo.divisionBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[23%] font-medium">গ্রুপ/বিভাগ</td>
                <td className="border border-[#0F172A] px-2.5 py-2 w-[30%] text-[14.5px] font-bold break-words">
                  {sInfo.currentGroupNameBn}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium h-[36px]">জেলা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {instInfo.districtBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium">শাখা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {sInfo.currentSectionNameBn}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium h-[36px]">উপজেলা/থানা</td>
                <td className="border border-[#0F172A] px-2.5 py-2 text-[14.5px] font-bold break-words">
                  {instInfo.upazilaBn}
                </td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-medium">শ্রেণি রোল</td>
                <td className="border border-[#0F172A] px-2.5 py-2 font-mono tabular-nums text-[14.5px] font-bold">
                  {toBengaliDigitsPreserveLeadingZeros(sInfo.currentRoll)}
                </td>
              </tr>
              <tr>
                <td className="border border-[#0F172A] px-2.5 py-2 leading-[1.2] font-medium h-[40px]">
                  বর্তমান শিক্ষা প্রতিষ্ঠানের নাম
                </td>
                <td colSpan={3} className="border border-[#0F172A] px-2.5 py-2 text-[15px] font-bold break-words">
                  {instInfo.nameBn}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Socioeconomic Section Header */}
        <div className="text-center mt-3.5 mb-2.5">
          <span className="inline-block text-[14.5px] font-bold border-b-[1.4px] border-[#0F172A]">
            “আবেদনকারীর পরিবারের আর্থিক অবস্থা সংক্রান্ত তথ্য”
          </span>
        </div>

        {/* Questions 01 - 10 Verbatim Layout with Inline Circled Answers */}
        <div className="space-y-1.5 text-[12.2px] leading-[1.44] text-[#0F172A]">
          {page3Questions.map((q) => (
            <SurveyQuestionRow key={q.key} question={q} familyAnswers={answers} />
          ))}
        </div>

        <PageSignatureFooter pageNumberBn="৩" compact />
      </section>

      {/* ===================== PAGE 4 (5) ===================== */}
      <section
        data-hsp-page="4"
        data-page-index={3}
        className={sheetBaseClass}
        style={basePageStyle(4)}
      >
        {/* Questions 11 - 30 (or 11 - 29 in V1) */}
        <div className="space-y-[3.5px] text-[11.4px] leading-[1.32] text-[#0F172A]">
          {page4Questions.map((q) => (
            <SurveyQuestionRow key={q.key} question={q} familyAnswers={answers} />
          ))}
        </div>

        {/* Signatures directly after Q30 — generous vertical space for physical signature / thumbprint */}
        <div className="flex items-end justify-between gap-8 px-1 mt-6 mb-3">
          <div className="w-[220px]">
            <div className="h-[46px] w-[170px] border-b border-[#0F172A]/60 mb-1" />
            <div className="text-[12.5px] font-bold">অভিভাবকের স্বাক্ষর/টিপসই</div>
          </div>
          <div className="w-[230px] flex flex-col items-end">
            <div className="h-[46px] w-[170px] border-b border-[#0F172A]/60 mb-1" />
            <div className="text-[12.5px] font-bold">আবেদনকারী শিক্ষার্থীর স্বাক্ষর</div>
          </div>
        </div>

        {/* Institution Table (100% bound to real institution record) */}
        <table className="w-full table-fixed border-collapse border-[1.25px] border-[#0F172A] text-[12.5px]">
          <tbody>
            <tr>
              <td className="border border-[#0F172A] px-3 py-1.5 w-[28%] font-medium h-[34px]">
                শিক্ষা প্রতিষ্ঠানের নাম:
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 w-[72%] text-[14px] font-bold break-words">
                {instInfo.nameBn}
              </td>
            </tr>
            <tr>
              <td className="border border-[#0F172A] px-3 py-1.5 font-medium h-[34px]">
                EIIN নম্বর:
              </td>
              <td className="border border-[#0F172A] px-3 py-1.5 font-mono tabular-nums text-[14px] font-bold">
                {toBengaliDigitsPreserveLeadingZeros(instInfo.eiin)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Committee Verification (BOTH boxes strictly blank while decision === 'pending') */}
        <div className="mt-3 space-y-1.5 text-[12.5px]">
          <div className="font-bold text-[#0F172A]">
            শিক্ষা প্রতিষ্ঠান পর্যায়ে আবেদনপত্র যাচাই বাছাই কমিটির সুপারিশ ও স্বাক্ষর:
          </div>

          <div className="space-y-1.5 pl-4">
            <div className="flex items-center gap-4">
              <span className="w-[285px]">ক) HSP-MIS এ এন্ট্রির জন্য সুপারিশ যোগ্য</span>
              <TickBox
                checked={committee.decision === 'recommended'}
                testId="pdf-committee-recommended"
              />
              <span className="text-[12px] text-[#334155]">টিক চিহ্ন দিন</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="w-[285px]">খ) HSP-MIS এ এন্ট্রির জন্য সুপারিশের অযোগ্য</span>
              <TickBox
                checked={committee.decision === 'not_recommended'}
                testId="pdf-committee-not-recommended"
              />
              <span className="text-[12px] text-[#334155]">টিক চিহ্ন দিন</span>
            </div>
          </div>
        </div>

        {/* 3-Column Verification Committee Signatures — ample vertical space for official seal & signature */}
        <div className="grid grid-cols-3 gap-5 text-center text-[12px] font-semibold text-[#0F172A] mt-auto pt-14 pb-1">
          <div>
            <div className="h-[26px]" />
            <div className="border-t border-[#0F172A]/70 pt-1.5">সভাপতি (শিক্ষা প্রতিষ্ঠান প্রধান)</div>
            <div className="text-[11px] font-normal">আবেদনপত্র যাচাই বাছাই কমিটি</div>
            {committee.presidentNameBn && (
              <div className="text-[10.5px] text-[#334155] mt-0.5">{committee.presidentNameBn}</div>
            )}
          </div>
          <div>
            <div className="h-[26px]" />
            <div className="border-t border-[#0F172A]/70 pt-1.5">সদস্য (অভিভাবক/ শিক্ষক প্রতিনিধি)</div>
            <div className="text-[11px] font-normal">আবেদনপত্র যাচাই বাছাই কমিটি</div>
            {committee.memberNameBn && (
              <div className="text-[10.5px] text-[#334155] mt-0.5">{committee.memberNameBn}</div>
            )}
          </div>
          <div>
            <div className="h-[26px]" />
            <div className="border-t border-[#0F172A]/70 pt-1.5">সদস্য সচিব (শ্রেণি শিক্ষক)</div>
            <div className="text-[11px] font-normal">আবেদনপত্র যাচাই বাছাই কমিটি</div>
            {committee.memberSecretaryNameBn && (
              <div className="text-[10.5px] text-[#334155] mt-0.5">{committee.memberSecretaryNameBn}</div>
            )}
          </div>
        </div>

        <PageSignatureFooter pageNumberBn="৪" showSignatures={false} compact />
      </section>

      {/* ===================== PAGE 5 (5) ===================== */}
      <section
        data-hsp-page="5"
        data-page-index={4}
        className={sheetBaseClass}
        style={basePageStyle(5)}
      >
        <div className="text-center mt-10 mb-10">
          <h2 className="inline-block text-[18px] font-bold text-[#0F172A] border-b-[1.6px] border-[#0F172A] pb-1">
            {def.page5.titleBn}
          </h2>
        </div>

        <ol className="space-y-9 text-[15.5px] leading-[1.95] text-[#0F172A] px-2">
          {def.page5.instructions.map((rule) => (
            <li key={rule.numberBn} className="flex gap-3.5 text-justify">
              <span className="font-bold shrink-0">{rule.numberBn}</span>
              <p>{rule.textBn}</p>
            </li>
          ))}
        </ol>

        <div
          data-testid="pdf-page5-declaration"
          className="mt-14 mx-auto max-w-[650px] border-[1.4px] border-[#0F172A] px-6 py-4 text-center text-[15.5px] leading-[1.55] font-bold text-[#0F172A]"
        >
          {def.page5.declarationBoxBn}
        </div>

        <PageSignatureFooter pageNumberBn="৫" showSignatures={false} />
      </section>
    </div>
  );
};
